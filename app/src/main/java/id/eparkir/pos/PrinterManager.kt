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
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbEndpoint
import android.hardware.usb.UsbManager
import android.os.Build
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStream
import java.lang.ref.WeakReference
import java.util.UUID
import java.util.concurrent.Executors

class PrinterManager(
    activity: Activity,
    private val webViewProvider: () -> WebView?
) {
    private val activityRef = WeakReference(activity)
    private val appContext: Context = activity.applicationContext
    private val usbManager: UsbManager =
        appContext.getSystemService(Context.USB_SERVICE) as UsbManager
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var pendingUsbBytes: ByteArray? = null
    private var pendingUsbDeviceName: String? = null
    private var isUsbReceiverRegistered = false

    private val actionUsbPermission = "${appContext.packageName}.USB_PERMISSION"
    private val sppUuid: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    private val usbReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (actionUsbPermission != intent.action) return
            synchronized(this) {
                val device: UsbDevice? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(UsbManager.EXTRA_DEVICE)
                }
                val granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)
                val bytes = pendingUsbBytes
                val devName = pendingUsbDeviceName ?: device?.deviceName ?: "USB Printer"
                pendingUsbBytes = null
                pendingUsbDeviceName = null

                if (granted && device != null && bytes != null) {
                    ioExecutor.execute {
                        val outcome = sendBytesToUsb(device, bytes, devName)
                        publishOutcome(outcome)
                    }
                } else {
                    publishOutcome(
                        PrintOutcome.Failure(PrintChannel.USB, "Izin USB OTG ditolak")
                    )
                }
            }
        }
    }

    fun register() {
        if (isUsbReceiverRegistered) return
        val filter = IntentFilter(actionUsbPermission)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            appContext.registerReceiver(usbReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            appContext.registerReceiver(usbReceiver, filter)
        }
        isUsbReceiverRegistered = true
    }

    fun unregister() {
        pendingUsbBytes = null
        pendingUsbDeviceName = null
        if (isUsbReceiverRegistered) {
            try {
                appContext.unregisterReceiver(usbReceiver)
            } catch (_: IllegalArgumentException) {
            }
            isUsbReceiverRegistered = false
        }
        ioExecutor.shutdownNow()
    }

    @JavascriptInterface
    fun getPrinterTargetsJson(): String {
        val root = JSONObject()
        root.put("hasUsb", usbManager.deviceList.values.isNotEmpty())

        val btArray = JSONArray()
        val btManager = appContext.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        val adapter = btManager?.adapter
        val hasBtPerm = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
            ContextCompat.checkSelfPermission(
                appContext,
                Manifest.permission.BLUETOOTH_CONNECT
            ) == android.content.pm.PackageManager.PERMISSION_GRANTED

        if (adapter != null && hasBtPerm) {
            try {
                adapter.bondedDevices?.forEach { dev ->
                    val name = dev.name
                    if (!name.isNullOrBlank()) {
                        btArray.put(name)
                    }
                }
            } catch (_: SecurityException) {
            }
        }
        root.put("bluetoothDevices", btArray)
        return root.toString()
    }

    @JavascriptInterface
    fun printUsbBase64(base64Data: String): Boolean {
        val act = activityRef.get()
        return try {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            val device = usbManager.deviceList.values.firstOrNull()
            if (device == null) {
                publishOutcome(PrintOutcome.Failure(PrintChannel.USB, "Perangkat USB OTG tidak terdeteksi"))
                return false
            }

            if (usbManager.hasPermission(device)) {
                ioExecutor.execute {
                    val outcome = sendBytesToUsb(device, bytes, device.deviceName ?: "USB Printer")
                    publishOutcome(outcome)
                }
                true
            } else if (act != null && !act.isFinishing) {
                pendingUsbBytes = bytes
                pendingUsbDeviceName = device.deviceName ?: "USB Printer"
                val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    PendingIntent.FLAG_MUTABLE
                } else {
                    0
                }
                val pi = PendingIntent.getBroadcast(
                    act,
                    0,
                    Intent(actionUsbPermission).setPackage(appContext.packageName),
                    flags
                )
                usbManager.requestPermission(device, pi)
                publishOutcome(PrintOutcome.Pending(PrintChannel.USB, "Meminta izin USB OTG..."))
                true
            } else {
                publishOutcome(PrintOutcome.Failure(PrintChannel.USB, "Activity tidak aktif untuk izin USB"))
                false
            }
        } catch (e: Exception) {
            publishOutcome(PrintOutcome.Failure(PrintChannel.USB, "Error USB: ${e.message}", e))
            false
        }
    }

    @JavascriptInterface
    fun printBluetoothBase64(deviceNameFilter: String?, base64Data: String): Boolean {
        return try {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            ioExecutor.execute {
                val outcome = sendBytesToBluetooth(deviceNameFilter, bytes)
                publishOutcome(outcome)
            }
            true
        } catch (e: Exception) {
            publishOutcome(PrintOutcome.Failure(PrintChannel.BT, "Error Bluetooth: ${e.message}", e))
            false
        }
    }

    @JavascriptInterface
    fun printRawBtText(rawText: String): Boolean {
        val act = activityRef.get()
        return try {
            val intent = Intent(Intent.ACTION_SEND).apply {
                setPackage("ru.a402d.rawbtprinter")
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, rawText)
                if (act == null) {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            }
            if (act != null && !act.isFinishing) {
                act.startActivity(intent)
            } else {
                appContext.startActivity(intent)
            }
            publishOutcome(PrintOutcome.Success(PrintChannel.RAWBT, "Dikirim ke RawBT"))
            true
        } catch (e: Exception) {
            publishOutcome(PrintOutcome.Failure(PrintChannel.RAWBT, "RawBT tidak terinstal", e))
            false
        }
    }

    private fun sendBytesToUsb(device: UsbDevice, data: ByteArray, devName: String): PrintOutcome {
        val connection = usbManager.openDevice(device)
            ?: return PrintOutcome.Failure(PrintChannel.USB, "Gagal membuka koneksi USB printer")

        return try {
            for (i in 0 until device.interfaceCount) {
                val intf = device.getInterface(i)
                for (j in 0 until intf.endpointCount) {
                    val ep: UsbEndpoint = intf.getEndpoint(j)
                    if (ep.type == UsbConstants.USB_ENDPOINT_XFER_BULK &&
                        ep.direction == UsbConstants.USB_DIR_OUT
                    ) {
                        if (connection.claimInterface(intf, true)) {
                            val sent = connection.bulkTransfer(ep, data, data.size, 3000)
                            connection.releaseInterface(intf)
                            if (sent >= 0) {
                                return PrintOutcome.Success(PrintChannel.USB, "Terhubung & cetak via $devName")
                            }
                        }
                    }
                }
            }
            PrintOutcome.Failure(PrintChannel.USB, "Endpoint OUT printer USB tidak ditemukan")
        } catch (e: Exception) {
            PrintOutcome.Failure(PrintChannel.USB, "Error USB: ${e.message}", e)
        } finally {
            try {
                connection.close()
            } catch (_: Exception) {
            }
        }
    }

    private fun sendBytesToBluetooth(deviceNameFilter: String?, data: ByteArray): PrintOutcome {
        val btManager = appContext.getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
        val adapter: BluetoothAdapter? = btManager.adapter
        if (adapter == null || !adapter.isEnabled) {
            return PrintOutcome.Failure(PrintChannel.BT, "Bluetooth HP belum aktif")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            ContextCompat.checkSelfPermission(
                appContext,
                Manifest.permission.BLUETOOTH_CONNECT
            ) != android.content.pm.PackageManager.PERMISSION_GRANTED
        ) {
            return PrintOutcome.Failure(PrintChannel.BT, "Izin Bluetooth belum diberikan")
        }

        val bonded: Set<BluetoothDevice> = try {
            adapter.bondedDevices
        } catch (e: SecurityException) {
            return PrintOutcome.Failure(PrintChannel.BT, "Izin Bluetooth ditolak: ${e.message}", e)
        }

        val target: BluetoothDevice? = if (!deviceNameFilter.isNullOrBlank()) {
            bonded.firstOrNull { device ->
                try {
                    device.name?.contains(deviceNameFilter, ignoreCase = true) == true
                } catch (_: SecurityException) {
                    false
                }
            }
        } else {
            bonded.firstOrNull()
        }

        if (target == null) {
            return PrintOutcome.Failure(PrintChannel.BT, "Printer Bluetooth belum di-pair di pengaturan HP")
        }

        val targetName = try {
            target.name ?: "Bluetooth Printer"
        } catch (_: SecurityException) {
            "Bluetooth Printer"
        }

        var socket: BluetoothSocket? = null
        var out: OutputStream? = null
        return try {
            socket = target.createRfcommSocketToServiceRecord(sppUuid)
            try {
                adapter.cancelDiscovery()
            } catch (_: SecurityException) {
            }
            socket.connect()
            out = socket.outputStream
            out.write(data)
            out.flush()
            Thread.sleep(250)
            PrintOutcome.Success(PrintChannel.BT, "Terhubung & cetak ke $targetName")
        } catch (e: Exception) {
            PrintOutcome.Failure(PrintChannel.BT, "Gagal cetak Bluetooth: ${e.message}", e)
        } finally {
            try { out?.close() } catch (_: Exception) {}
            try { socket?.close() } catch (_: Exception) {}
        }
    }

    private fun publishOutcome(outcome: PrintOutcome) {
        val (ok, msg) = when (outcome) {
            is PrintOutcome.Success -> true to outcome.message
            is PrintOutcome.Pending -> true to outcome.message
            is PrintOutcome.Failure -> false to outcome.message
        }

        val act = activityRef.get()
        if (act != null && !act.isFinishing) {
            act.runOnUiThread {
                Toast.makeText(act, msg, Toast.LENGTH_SHORT).show()
                val wv = webViewProvider()
                if (wv != null) {
                    val escaped = msg.replace("\\", "\\\\").replace("'", "\\'")
                    wv.evaluateJavascript(
                        "if(typeof window.onNativePrinterResult==='function'){window.onNativePrinterResult($ok,'$escaped');}",
                        null
                    )
                }
            }
        }
    }
    
}
