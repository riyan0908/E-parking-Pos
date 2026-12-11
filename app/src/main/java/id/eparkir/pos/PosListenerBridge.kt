package id.eparkir.pos

import android.webkit.JavascriptInterface

interface PosEventListener {
    fun onAuthStateChanged(isLoggedIn: Boolean, roleOrLabel: String)
    fun onViewChanged(viewName: String)
    fun onPrinterStatusChanged(statusText: String)
}

class PosListenerBridge(
    private val listener: PosEventListener
) {
    @JavascriptInterface
    fun notifyAuthState(isLoggedIn: Boolean, roleOrLabel: String = "") {
        listener.onAuthStateChanged(isLoggedIn, roleOrLabel.orEmpty())
    }

    @JavascriptInterface
    fun notifyViewChanged(viewName: String) {
        listener.onViewChanged(viewName.orEmpty())
    }

    @JavascriptInterface
    fun notifyPrinterStatus(statusText: String) {
        listener.onPrinterStatusChanged(statusText.orEmpty())
    }
}
