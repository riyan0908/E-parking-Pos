package id.eparkir.pos

import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface

interface PosEventListener {
    fun onAuthStateChanged(isLoggedIn: Boolean, roleOrLabel: String)
    fun onViewChanged(viewName: String)
    fun onPrinterStatusChanged(statusText: String)
}

class PosListenerBridge(
    private val listener: PosEventListener
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    private fun runOnMain(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            block()
        } else {
            mainHandler.post(block)
        }
    }

    @JavascriptInterface
    fun notifyAuthState(isLoggedIn: Boolean, roleOrLabel: String?) {
        val cleanRole = roleOrLabel.orEmpty()
        runOnMain {
            listener.onAuthStateChanged(isLoggedIn, cleanRole)
        }
    }

    @JavascriptInterface
    fun notifyViewChanged(viewName: String?) {
        val cleanView = viewName.orEmpty()
        runOnMain {
            listener.onViewChanged(cleanView)
        }
    }

    @JavascriptInterface
    fun notifyPrinterStatus(statusText: String?) {
        val cleanStatus = statusText.orEmpty()
        runOnMain {
            listener.onPrinterStatusChanged(cleanStatus)
        }
    }
}
