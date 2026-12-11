package id.eparkir.pos

import android.Manifest
import android.app.Activity
import android.app.PendingIntent
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbEndpoint
import android.hardware.usb.UsbManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import java.io.OutputStream
import java.util.UUID

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var usbManager: UsbManager
    private var pendingUsbBytes: ByteArray? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var isUsbReceiverRegistered = false
    private val actionUsbPermission = "id.eparkir.pos.USB_PERMISSION"
    private val sppUuid: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult

        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val clipData = result.data?.clipData
            val singleUri = result.data?.data
            val results: Array<Uri>? = when {
                clipData != null && clipData.itemCount > 0 -> {
                    Array(clipData.itemCount) { idx -> clipData.getItemAt(idx).uri }
                }
                singleUri != null -> arrayOf(singleUri)
                else -> null
            }
            callback.onReceiveValue(results)
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val usbReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (actionUsbPermission == intent.action) {
                synchronized(this) {
                    val device: UsbDevice? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        intent.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        intent.getParcelableExtra(UsbManager.EXTRA_DEVICE)
                    }
                    val granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)
                    val bytes = pendingUsbBytes
                    pendingUsbBytes = null
                    if (granted && device != null && bytes != null) {
                        sendBytesToUsb(device, bytes)
                    } else {
                        showToast("Izin USB OTG ditolak")
                    }
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        usbManager = getSystemService(Context.USB_SERVICE) as UsbManager

        requestRuntimePermissions()

        if (!isUsbReceiverRegistered) {
            val filter = IntentFilter(actionUsbPermission)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(usbReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                @Suppress("UnspecifiedRegisterReceiverFlag")
                registerReceiver(usbReceiver, filter)
            }
            isUsbReceiverRegistered = true
        }

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            webViewClient = WebViewClient()
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    view: WebView?,
                    callback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = callback

                    val acceptTypes = fileChooserParams?.acceptTypes
                        ?.filter { it.isNotBlank() }
                        ?.toTypedArray()

                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = if (!acceptTypes.isNullOrEmpty() && acceptTypes.size == 1) {
                            acceptTypes[0]
                        } else {
                            "image/*"
                        }
                        if (!acceptTypes.isNullOrEmpty() && acceptTypes.size > 1) {
                            putExtra(Intent.EXTRA_MIME_TYPES, acceptTypes)
                        }
                    }

                    return try {
                        fileChooserLauncher.launch(Intent.createChooser(intent, "Pilih Logo Gedung"))
                        true
                    } catch (e: Exception) {
                        filePathCallback = null
                        showToast("Gagal membuka pemilih file: ${e.message}")
                        false
                    }
                }
            }
            addJavascriptInterface(PrinterBridge(), "AndroidPrinter")
            loadUrl("file:///android_asset/index.html")
        }
        setContentView(webView)
    }

    private fun requestRuntimePermissions() {
        val perms = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED) {
                perms.add(Manifest.permission.READ_MEDIA_IMAGES)
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                perms.add(Manifest.permission.BLUETOOTH_CONNECT)
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_SCAN) != PackageManager.PERMISSION_GRANTED) {
                perms.add(Manifest.permission.BLUETOOTH_SCAN)
            }
        } else {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                perms.add(Manifest.permission.ACCESS_FINE_LOCATION)
            }
        }
        if (perms.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, perms.toTypedArray(), 101)
        }
    }

    private fun sendBytesToUsb(device: UsbDevice, data: ByteArray): Boolean {
        val connection = usbManager.openDevice(device) ?: run {
            showToast("Gagal membuka koneksi USB printer")
            return false
        }
        try {
            for (i in 0 until device.interfaceCount) {
                val intf = device.getInterface(i)
                for (j in 0 until intf.endpointCount) {
                    val ep: UsbEndpoint = intf.getEndpoint(j)
                    if (ep.type == UsbConstants.USB_ENDPOINT_XFER_BULK &&
                        ep.direction == UsbConstants.USB_DIR_OUT
                    ) {
                        connection.claimInterface(intf, true)
                        val sent = connection.bulkTransfer(ep, data, data.size, 3000)
                        connection.releaseInterface(intf)
                        connection.close()
                        if (sent >= 0) {
                            showToast("Berhasil cetak via USB OTG")
                            return true
                        }
                    }
                }
            }
            connection.close()
            showToast("Endpoint OUT printer USB tidak ditemukan")
            return false
        } catch (e: Exception) {
            connection.close()
            showToast("Error USB: ${e.message}")
            return false
        }
    }

    private fun sendBytesToBluetooth(deviceNameFilter: String?, data: ByteArray): Boolean {
        val btManager = getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
        val adapter: BluetoothAdapter? = btManager.adapter
        if (adapter == null || !adapter.isEnabled) {
            showToast("Bluetooth HP belum aktif")
            return false
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED
        ) {
            showToast("Izin Bluetooth belum diberikan")
            return false
        }

        val bonded: Set<BluetoothDevice> = adapter.bondedDevices
        val target: BluetoothDevice? = if (!deviceNameFilter.isNullOrBlank()) {
            bonded.firstOrNull { it.name?.contains(deviceNameFilter, ignoreCase = true) == true }
        } else {
            bonded.firstOrNull()
        }

        if (target == null) {
            showToast("Printer Bluetooth belum di-pair di pengaturan HP")
            return false
        }

        var socket: BluetoothSocket? = null
        var out: OutputStream? = null
        return try {
            socket = target.createRfcommSocketToServiceRecord(sppUuid)
            adapter.cancelDiscovery()
            socket.connect()
            out = socket.outputStream
            out.write(data)
            out.flush()
            Thread.sleep(250)
            showToast("Berhasil cetak ke ${target.name ?: "Bluetooth Printer"}")
            true
        } catch (e: Exception) {
            showToast("Gagal cetak Bluetooth: ${e.message}")
            false
        } finally {
            try { out?.close() } catch (_: Exception) {}
            try { socket?.close() } catch (_: Exception) {}
        }
    }

    private fun showToast(msg: String) {
        runOnUiThread {
            Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
        }
    }

    inner class PrinterBridge {
        @JavascriptInterface
        fun printUsbBase64(base64Data: String): Boolean {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            val device = usbManager.deviceList.values.firstOrNull()
            if (device == null) {
                showToast("Perangkat USB OTG tidak terdeteksi")
                return false
            }
            if (usbManager.hasPermission(device)) {
                return sendBytesToUsb(device, bytes)
            } else {
                pendingUsbBytes = bytes
                val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    PendingIntent.FLAG_MUTABLE
                } else {
                    0
                }
                val pi = PendingIntent.getBroadcast(this@MainActivity, 0, Intent(actionUsbPermission), flags)
                usbManager.requestPermission(device, pi)
                return false
            }
        }

        @JavascriptInterface
        fun printBluetoothBase64(deviceNameFilter: String?, base64Data: String): Boolean {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            Thread {
                sendBytesToBluetooth(deviceNameFilter, bytes)
            }.start()
            return true
        }

        @JavascriptInterface
        fun printRawBtText(rawText: String): Boolean {
            return try {
                val intent = Intent(Intent.ACTION_SEND).apply {
                    setPackage("ru.a402d.rawbtprinter")
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, rawText)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(intent)
                true
            } catch (e: Exception) {
                showToast("RawBT tidak terinstal")
                false
            }
        }
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        if (isUsbReceiverRegistered) {
            try {
                unregisterReceiver(usbReceiver)
            } catch (_: IllegalArgumentException) {}
            isUsbReceiverRegistered = false
        }
        super.onDestroy()
    }
}
