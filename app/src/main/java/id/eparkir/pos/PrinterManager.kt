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
import android.os.Build
import android.util.Base64
import android.webkit.WebView
import android.widget.Toast
import androidx.core.content.ContextCompat
import java.io.OutputStream
import java.util.UUID

class PrinterManager(
    private val activity: Activity,
    private val webViewProvider: () -> WebView?
) {
    private val usbManager: UsbManager =
        activity.getSystemService(Context.USB_SERVICE) as UsbManager

    private var pendingUsbBytes: ByteArray? = null
    private var isUsbReceiverRegistered = false
    private val actionUsbPermission = "${activity.packageName}.USB_PERMISSION"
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
                pendingUsbBytes = null

                if (granted && device != null && bytes != null) {
                    val ok = sendBytesToUsb(device, bytes)
                    notifyPrintStatus(ok, if (ok) "Berhasil cetak via USB OTG" else "Gagal cetak via USB OTG")
                } else {
                    showToast("Izin USB OTG ditolak")
                    notifyPrintStatus(false, "Izin USB OTG ditolak")
                }
            }
        }
    }

    fun register() {
        if (isUsbReceiverRegistered) return
        val filter = IntentFilter(actionUsbPermission)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.registerReceiver(usbReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            activity.registerReceiver(usbReceiver, filter)
        }
        isUsbReceiverRegistered = true
    }

    fun unregister() {
        pendingUsbBytes = null
        if (!isUsbReceiverRegistered) return
        try {
            activity.unregisterReceiver(usbReceiver)
        } catch (_: IllegalArgumentException) {
        }
        isUsbReceiverRegistered = false
    }

    fun printUsbBase64(base64Data: String): Boolean {
        return try {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            val device = usbManager.deviceList.values.firstOrNull()
            if (device == null) {
                showToast("Perangkat USB OTG tidak terdeteksi")
                notifyPrintStatus(false, "Perangkat USB OTG tidak terdeteksi")
                return false
            }

            if (usbManager.hasPermission(device)) {
                val ok = sendBytesToUsb(device, bytes)
                notifyPrintStatus(ok, if (ok) "Berhasil cetak via USB OTG" else "Gagal cetak via USB OTG")
                ok
            } else {
                pendingUsbBytes = bytes
                val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    PendingIntent.FLAG_MUTABLE
                } else {
                    0
                }
                val pi = PendingIntent.getBroadcast(
                    activity,
                    0,
                    Intent(actionUsbPermission).setPackage(activity.packageName),
                    flags
                )
                usbManager.requestPermission(device, pi)
                true
            }
        } catch (e: Exception) {
            showToast("Error USB: ${e.message}")
            notifyPrintStatus(false, "Error USB: ${e.message}")
            false
        }
    }

    fun printBluetoothBase64(deviceNameFilter: String?, base64Data: String): Boolean {
        return try {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            Thread {
                val ok = sendBytesToBluetooth(deviceNameFilter, bytes)
                notifyPrintStatus(
                    ok,
                    if (ok) "Berhasil cetak Bluetooth" else "Gagal cetak Bluetooth"
                )
            }.start()
            true
        } catch (e: Exception) {
            showToast("Error Bluetooth: ${e.message}")
            notifyPrintStatus(false, "Error Bluetooth: ${e.message}")
            false
        }
    }

    fun printRawBtText(rawText: String): Boolean {
        return try {
            val intent = Intent(Intent.ACTION_SEND).apply {
                setPackage("ru.a402d.rawbtprinter")
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, rawText)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(intent)
            notifyPrintStatus(true, "Dikirim ke RawBT")
            true
        } catch (e: Exception) {
            showToast("RawBT tidak terinstal")
            notifyPrintStatus(false, "RawBT tidak terinstal")
            false
        }
    }

    private fun sendBytesToUsb(device: UsbDevice, data: ByteArray): Boolean {
        val connection = usbManager.openDevice(device) ?: run {
            showToast("Gagal membuka koneksi USB printer")
            return false
        }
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
                                showToast("Berhasil cetak via USB OTG")
                                return true
                            }
                        }
                    }
                }
            }
            showToast("Endpoint OUT printer USB tidak ditemukan")
            false
        } catch (e: Exception) {
            showToast("Error USB: ${e.message}")
            false
        } finally {
            try {
                connection.close()
            } catch (_: Exception) {
            }
        }
    }

    private fun sendBytesToBluetooth(deviceNameFilter: String?, data: ByteArray): Boolean {
        val btManager = activity.getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
        val adapter: BluetoothAdapter? = btManager.adapter
        if (adapter == null || !adapter.isEnabled) {
            showToast("Bluetooth HP belum aktif")
            return false
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED
        ) {
            showToast("Izin Bluetooth belum diberikan")
            return false
        }

        val bonded: Set<BluetoothDevice> = try {
            adapter.bondedDevices
        } catch (e: SecurityException) {
            showToast("Izin Bluetooth ditolak: ${e.message}")
            return false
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
            showToast("Printer Bluetooth belum di-pair di pengaturan HP")
            return false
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
            val targetName = try {
                target.name ?: "Bluetooth Printer"
            } catch (_: SecurityException) {
                "Bluetooth Printer"
            }
            showToast("Berhasil cetak ke $targetName")
            true
        } catch (e: Exception) {
            showToast("Gagal cetak Bluetooth: ${e.message}")
            false
        } finally {
            try { out?.close() } catch (_: Exception) {}
            try { socket?.close() } catch (_: Exception) {}
        }
    }

    private fun notifyPrintStatus(success: Boolean, message: String) {
        val wv = webViewProvider() ?: return
        val escaped = message.replace("\\", "\\\\").replace("'", "\\'")
        activity.runOnUiThread {
            wv.evaluateJavascript(
                "if(typeof window.onNativePrinterResult==='function'){window.onNativePrinterResult($success,'$escaped');}",
                null
            )
        }
    }

    private fun showToast(msg: String) {
        activity.runOnUiThread {
            Toast.makeText(activity, msg, Toast.LENGTH_SHORT).show()
        }
    }
}
