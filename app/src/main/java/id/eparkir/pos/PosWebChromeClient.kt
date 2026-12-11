package id.eparkir.pos

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.result.ActivityResultLauncher

class PosWebChromeClient(
    private val activity: Activity,
    private val launcher: ActivityResultLauncher<Intent>,
    private val onCallbackAssigned: (ValueCallback<Array<Uri>>?) -> Unit
) : WebChromeClient() {

    override fun onShowFileChooser(
        view: WebView?,
        callback: ValueCallback<Array<Uri>>?,
        fileChooserParams: FileChooserParams?
    ): Boolean {
        onCallbackAssigned(null)
        onCallbackAssigned(callback)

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
            launcher.launch(Intent.createChooser(intent, "Pilih Logo Gedung"))
            true
        } catch (e: Exception) {
            onCallbackAssigned(null)
            Toast.makeText(
                activity,
                "Gagal membuka pemilih file: ${e.message}",
                Toast.LENGTH_SHORT
            ).show()
            false
        }
    }
}
