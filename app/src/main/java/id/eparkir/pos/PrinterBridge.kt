package id.eparkir.pos

import android.webkit.JavascriptInterface

class PrinterBridge(
    private val printerManager: PrinterManager
) {
    @JavascriptInterface
    fun getPrinterTargetsJson(): String {
        return printerManager.getPrinterTargetsJson()
    }

    @JavascriptInterface
    fun printUsbBase64(base64Data: String): Boolean {
        return printerManager.printUsbBase64(base64Data)
    }

    @JavascriptInterface
    fun printBluetoothBase64(deviceNameFilter: String?, base64Data: String): Boolean {
        return printerManager.printBluetoothBase64(deviceNameFilter, base64Data)
    }

    @JavascriptInterface
    fun printRawBtText(rawText: String): Boolean {
        return printerManager.printRawBtText(rawText)
    }
}
