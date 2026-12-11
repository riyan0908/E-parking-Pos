package id.eparkir.pos

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity(), PosEventListener {

    private lateinit var webView: WebView
    private lateinit var printerManager: PrinterManager
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var backCallback: OnBackPressedCallback? = null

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

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        requestRuntimePermissions()

        printerManager = PrinterManager(
            activity = this,
            webViewProvider = { if (::webView.isInitialized) webView else null }
        ).also { it.register() }

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            webViewClient = WebViewClient()
            webChromeClient = PosWebChromeClient(
                activity = this@MainActivity,
                launcher = fileChooserLauncher,
                onCallbackAssigned = { cb -> filePathCallback = cb }
            )
            addJavascriptInterface(PrinterBridge(printerManager), "AndroidPrinter")
            addJavascriptInterface(PosListenerBridge(this@MainActivity), "AndroidPos")
            loadUrl("file:///android_asset/index.html")
        }
        setContentView(webView)

        setupBackNavigation()
    }

    private fun setupBackNavigation() {
        val cb = object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!::webView.isInitialized) {
                    finish()
                    return
                }
                webView.evaluateJavascript(
                    """
                    (function() {
                      var preview = document.getElementById('previewModal');
                      if (preview && !preview.classList.contains('hidden')) {
                        if (typeof window.closePreviewModal === 'function') window.closePreviewModal();
                        else preview.classList.add('hidden');
                        return 'MODAL_CLOSED';
                      }
                      var dialog = document.getElementById('posDialogModal');
                      if (dialog && !dialog.classList.contains('hidden')) {
                        if (typeof window.closePosDialog === 'function') window.closePosDialog();
                        else dialog.classList.add('hidden');
                        return 'DIALOG_CLOSED';
                      }
                      return 'NONE';
                    })();
                    """.trimIndent()
                ) { result ->
                    val handledInUi = result?.contains("MODAL_CLOSED") == true ||
                        result?.contains("DIALOG_CLOSED") == true
                    if (handledInUi) return@evaluateJavascript

                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        remove()
                        finish()
                    }
                }
            }
        }
        backCallback = cb
        onBackPressedDispatcher.addCallback(this, cb)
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

    override fun onAuthStateChanged(isLoggedIn: Boolean, roleOrLabel: String) {
        // Hook siap dipakai bila ingin menyesuaikan behavior native saat login/logout
    }

    override fun onViewChanged(viewName: String) {
        // Hook siap dipakai bila ingin memantau perpindahan tab (masuk/keluar/rekap/pengaturan)
    }

    override fun onPrinterStatusChanged(statusText: String) {
        // Hook siap dipakai bila ingin memantau perubahan status printer
    }

    override fun onDestroy() {
        backCallback?.remove()
        backCallback = null
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        if (::printerManager.isInitialized) {
            printerManager.unregister()
        }
        super.onDestroy()
    }
}
