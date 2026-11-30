package app.snappystrip.wrapper

import android.app.Activity
import android.webkit.JavascriptInterface
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class SnappyUsbBridge(
    private val activity: Activity,
    private val usbCameraManager: UsbCameraManager,
) {
    @JavascriptInterface
    fun isAvailable(): String = "true"

    @JavascriptInterface
    fun getCameras(): String = usbCameraManager.getConnectedCamerasJson()

    @JavascriptInterface
    fun startCamera(cameraId: String): String {
        var didStart = false
        val latch = CountDownLatch(1)

        activity.runOnUiThread {
            didStart = usbCameraManager.startCamera(cameraId)
            latch.countDown()
        }

        latch.await(3, TimeUnit.SECONDS)
        return didStart.toString()
    }

    @JavascriptInterface
    fun capture(): String {
        var result: String? = null
        val latch = CountDownLatch(1)

        activity.runOnUiThread {
            result = usbCameraManager.capturePhotoDataUrl()
            latch.countDown()
        }

        latch.await(5, TimeUnit.SECONDS)
        return result ?: JSONObject().put("error", "USB camera capture failed.").toString()
    }

    @JavascriptInterface
    fun stopCamera(): String {
        activity.runOnUiThread {
            usbCameraManager.stopCamera()
        }
        return "true"
    }

    @JavascriptInterface
    fun setPreviewBounds(boundsJson: String): String {
        activity.runOnUiThread {
            usbCameraManager.setPreviewBounds(boundsJson)
        }
        return "true"
    }

    @JavascriptInterface
    fun setCountdown(countdown: Int): String {
        activity.runOnUiThread {
            usbCameraManager.setCountdown(countdown)
        }
        return "true"
    }

    @JavascriptInterface
    fun print(dataUrl: String): String {
        activity.runOnUiThread {
            try {
                val base64Image = dataUrl.substringAfter("base64,")
                val decodedString = android.util.Base64.decode(base64Image, android.util.Base64.DEFAULT)
                val bitmap = android.graphics.BitmapFactory.decodeByteArray(decodedString, 0, decodedString.size)
                
                val photoPrinter = androidx.print.PrintHelper(activity)
                photoPrinter.scaleMode = androidx.print.PrintHelper.SCALE_MODE_FIT
                photoPrinter.printBitmap("SnappyStrip", bitmap)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
        return "true"
    }
}
