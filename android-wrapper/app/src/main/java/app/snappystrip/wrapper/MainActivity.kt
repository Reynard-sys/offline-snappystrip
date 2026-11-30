package app.snappystrip.wrapper

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var usbPreviewContainer: FrameLayout
    private lateinit var usbCameraManager: UsbCameraManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestRuntimeCameraPermissions()

        val root = FrameLayout(this)
        
        webView = WebView(this)
        
        usbPreviewContainer = FrameLayout(this)
        usbPreviewContainer.visibility = View.GONE

        root.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            ),
        )
        root.addView(
            usbPreviewContainer,
            FrameLayout.LayoutParams(1, 1),
        )
        setContentView(root)

        usbCameraManager = UsbCameraManager(
            activity = this,
            previewContainer = usbPreviewContainer,
            onCameraListChanged = ::notifyUsbCameraListChanged,
        )
        usbCameraManager.requestPermissionsForConnectedCameras()

        configureWebView()
        webView.addJavascriptInterface(
            SnappyUsbBridge(this, usbCameraManager),
            "SnappyUSB",
        )
        webView.loadUrl("https://www.snappystrip.app/")
    }

    override fun onResume() {
        super.onResume()

        if (::usbCameraManager.isInitialized) {
            usbCameraManager.requestPermissionsForConnectedCameras()
            notifyUsbCameraListChanged()
        }
    }

    override fun onDestroy() {
        usbCameraManager.release()
        webView.destroy()
        super.onDestroy()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.webViewClient = WebViewClient()
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    request.grant(request.resources)
                }
            }
        }

        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
    }

    private fun requestRuntimeCameraPermissions() {
        val permissions = arrayOf(
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
        )
        val missingPermissions = permissions.filter {
            checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }

        if (missingPermissions.isNotEmpty()) {
            requestPermissions(missingPermissions.toTypedArray(), 1001)
        }
    }

    private fun notifyUsbCameraListChanged() {
        runOnUiThread {
            webView.evaluateJavascript(
                "window.dispatchEvent(new Event('snappyusbchange'))",
                null,
            )
        }
    }
}
