package app.snappystrip.wrapper

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbManager
import android.os.Build
import android.util.Base64
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.widget.FrameLayout
import android.widget.TextView
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.graphics.Bitmap
import android.graphics.SurfaceTexture
import com.serenegiant.usb.USBMonitor
import com.serenegiant.usb.UVCCamera
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

class UsbCameraManager(
    private val activity: Activity,
    private val previewContainer: FrameLayout,
    private val onCameraListChanged: () -> Unit,
) {
    private val usbManager = activity.getSystemService(Context.USB_SERVICE) as UsbManager
    private var activeCameraId: String? = null
    
    private val textureView = TextureView(activity)
    private val countdownTextView = TextView(activity).apply {
        setTextColor(Color.WHITE)
        textSize = 72f
        typeface = Typeface.DEFAULT_BOLD
        gravity = Gravity.CENTER
        setBackgroundColor(Color.parseColor("#66000000"))
        visibility = View.GONE
    }
    private var previewSurface: Surface? = null
    private var uvcCamera: UVCCamera? = null
    
    private val onDeviceConnectListener = object : USBMonitor.OnDeviceConnectListener {
        override fun onAttach(device: UsbDevice?) {}
        override fun onDettach(device: UsbDevice?) {}
        override fun onConnect(device: UsbDevice?, ctrlBlock: USBMonitor.UsbControlBlock?, createNew: Boolean) {
            if (device == null || ctrlBlock == null || device.stableCameraId() != activeCameraId) return

            try {
                val camera = UVCCamera()
                camera.open(ctrlBlock)
                
                try {
                    val supportedSizeJson = camera.supportedSize
                    if (supportedSizeJson != null) {
                        val json = JSONObject(supportedSizeJson)
                        val formats = json.optJSONArray("formats")
                        if (formats != null && formats.length() > 0) {
                            val format = formats.getJSONObject(0)
                            val formatType = format.optInt("type", UVCCamera.FRAME_FORMAT_MJPEG)
                            val sizeArray = format.optJSONArray("size")
                            if (sizeArray != null && sizeArray.length() > 0) {
                                var bestWidth = UVCCamera.DEFAULT_PREVIEW_WIDTH
                                var bestHeight = UVCCamera.DEFAULT_PREVIEW_HEIGHT
                                var minDiff = Int.MAX_VALUE
                                for (i in 0 until sizeArray.length()) {
                                    val sizeStr = sizeArray.getString(i)
                                    val parts = sizeStr.split("x")
                                    if (parts.size == 2) {
                                        val w = parts[0].toIntOrNull() ?: continue
                                        val h = parts[1].toIntOrNull() ?: continue
                                        val diff = Math.abs(w - 1280) + Math.abs(h - 720)
                                        if (diff < minDiff) {
                                            minDiff = diff
                                            bestWidth = w
                                            bestHeight = h
                                        }
                                    }
                                }
                                camera.setPreviewSize(bestWidth, bestHeight, formatType)
                            } else {
                                camera.setPreviewSize(UVCCamera.DEFAULT_PREVIEW_WIDTH, UVCCamera.DEFAULT_PREVIEW_HEIGHT, UVCCamera.FRAME_FORMAT_MJPEG)
                            }
                        } else {
                            camera.setPreviewSize(UVCCamera.DEFAULT_PREVIEW_WIDTH, UVCCamera.DEFAULT_PREVIEW_HEIGHT, UVCCamera.FRAME_FORMAT_MJPEG)
                        }
                    } else {
                        camera.setPreviewSize(UVCCamera.DEFAULT_PREVIEW_WIDTH, UVCCamera.DEFAULT_PREVIEW_HEIGHT, UVCCamera.FRAME_FORMAT_MJPEG)
                    }
                } catch (e: Exception) {
                    try {
                        camera.setPreviewSize(UVCCamera.DEFAULT_PREVIEW_WIDTH, UVCCamera.DEFAULT_PREVIEW_HEIGHT, UVCCamera.DEFAULT_PREVIEW_MODE)
                    } catch (e2: Exception) {
                        e2.printStackTrace()
                        activity.runOnUiThread {
                            android.widget.Toast.makeText(activity, "Resolution Error: ${e2.message}", android.widget.Toast.LENGTH_LONG).show()
                        }
                    }
                }
                
                if (previewSurface != null) {
                    camera.setPreviewDisplay(previewSurface)
                    camera.startPreview()
                }
                uvcCamera = camera
            } catch (e: Exception) {
                e.printStackTrace()
                activity.runOnUiThread {
                    android.widget.Toast.makeText(activity, "Open Error: ${e.message}", android.widget.Toast.LENGTH_LONG).show()
                }
            }
        }
        override fun onDisconnect(device: UsbDevice?, ctrlBlock: USBMonitor.UsbControlBlock?) {
            if (device?.stableCameraId() == activeCameraId) stopCamera()
        }
        override fun onCancel(device: UsbDevice?) {}
    }

    private val usbMonitor = USBMonitor(activity, onDeviceConnectListener)
    private val usbPermissionIntent = PendingIntent.getBroadcast(
        activity,
        0,
        Intent(ACTION_USB_PERMISSION).setPackage(activity.packageName),
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_MUTABLE
        } else {
            0
        },
    )

    private val usbReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (
                intent.action == UsbManager.ACTION_USB_DEVICE_ATTACHED ||
                intent.action == UsbManager.ACTION_USB_DEVICE_DETACHED ||
                intent.action == ACTION_USB_PERMISSION
            ) {
                if (intent.action == UsbManager.ACTION_USB_DEVICE_ATTACHED) {
                    getUvcDevices().forEach(::requestPermissionIfNeeded)
                }

                val selectedCameraStillConnected = getUvcDevices().any {
                    it.stableCameraId() == activeCameraId
                }

                if (!selectedCameraStillConnected) {
                    stopCamera()
                }

                onCameraListChanged()
            }
        }
    }

    init {
        textureView.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
                previewSurface = Surface(surface)
                try {
                    uvcCamera?.setPreviewDisplay(previewSurface)
                    uvcCamera?.startPreview()
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }
            override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {}
            override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
                try {
                    uvcCamera?.stopPreview()
                } catch (e: Exception) {
                    e.printStackTrace()
                }
                previewSurface?.release()
                previewSurface = null
                return true
            }
            override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
        }
        previewContainer.addView(textureView, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)
        previewContainer.addView(countdownTextView, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)

        try {
            val field = USBMonitor::class.java.getDeclaredField("mPermissionIntent")
            field.isAccessible = true
            field.set(usbMonitor, usbPermissionIntent)
        } catch (e: Exception) {
            e.printStackTrace()
        }

        val intentFilter = IntentFilter().apply {
            addAction(ACTION_USB_PERMISSION)
            addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED)
            addAction(UsbManager.ACTION_USB_DEVICE_DETACHED)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.registerReceiver(
                usbReceiver,
                intentFilter,
                Context.RECEIVER_NOT_EXPORTED,
            )
        } else {
            activity.registerReceiver(usbReceiver, intentFilter)
        }
    }

    fun getConnectedCamerasJson(): String {
        val cameras = JSONArray()

        getUvcDevices().forEachIndexed { index, device ->
            requestPermissionIfNeeded(device)
            
            val safeProductName = try {
                device.productName
            } catch (e: SecurityException) {
                null
            }

            cameras.put(
                JSONObject()
                    .put("id", device.stableCameraId())
                    .put("label", safeProductName ?: "USB Camera ${index + 1}")
                    .put("type", "usb")
                    .put("connected", true)
                    .put("permissionGranted", usbManager.hasPermission(device)),
            )
        }

        return cameras.toString()
    }

    fun requestPermissionsForConnectedCameras() {
        getUvcDevices().forEach(::requestPermissionIfNeeded)
    }

    fun startCamera(cameraId: String): Boolean {
        val device = getUvcDevices().firstOrNull { it.stableCameraId() == cameraId }
            ?: return false

        if (!usbManager.hasPermission(device)) {
            requestPermissionIfNeeded(device)
            return false
        }

        activeCameraId = cameraId
        previewContainer.visibility = View.VISIBLE

        try {
            usbMonitor.requestPermission(device)
        } catch (e: Exception) {
            e.printStackTrace()
            activity.runOnUiThread {
                android.widget.Toast.makeText(activity, "Camera Error: ${e.message}", android.widget.Toast.LENGTH_LONG).show()
            }
            return false
        }
        return true
    }

    fun capturePhotoDataUrl(): String? {
        val bitmap = textureView.bitmap ?: return null
        val outputStream = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, 90, outputStream)
        val base64 = Base64.encodeToString(outputStream.toByteArray(), Base64.NO_WRAP)
        return "data:image/jpeg;base64,$base64"
    }

    fun stopCamera() {
        activeCameraId = null
        previewContainer.visibility = View.GONE
        try {
            uvcCamera?.stopPreview()
            uvcCamera?.destroy()
        } catch (e: Exception) {
            e.printStackTrace()
        }
        uvcCamera = null
    }

    fun setPreviewBounds(boundsJson: String) {
        val bounds = JSONObject(boundsJson)
        val devicePixelRatio = bounds.optDouble(
            "devicePixelRatio",
            activity.resources.displayMetrics.density.toDouble(),
        )
        val params = previewContainer.layoutParams as FrameLayout.LayoutParams

        params.leftMargin = (bounds.getDouble("x") * devicePixelRatio).toInt()
        params.topMargin = (bounds.getDouble("y") * devicePixelRatio).toInt()
        params.width = (bounds.getDouble("width") * devicePixelRatio).toInt().coerceAtLeast(1)
        params.height = (bounds.getDouble("height") * devicePixelRatio).toInt().coerceAtLeast(1)
        previewContainer.layoutParams = params
    }

    fun setCountdown(countdown: Int) {
        if (countdown > 0) {
            countdownTextView.text = countdown.toString()
            countdownTextView.visibility = View.VISIBLE
        } else {
            countdownTextView.visibility = View.GONE
        }
    }

    fun release() {
        stopCamera()
        activity.unregisterReceiver(usbReceiver)
        // usbMonitor.unregister() skipped to prevent crash
        usbMonitor.destroy()
    }

    private fun getUvcDevices(): List<UsbDevice> =
        usbManager.deviceList.values.filter { device ->
            device.deviceClass == USB_VIDEO_CLASS ||
                (0 until device.interfaceCount).any { index ->
                    device.getInterface(index).interfaceClass == USB_VIDEO_CLASS
                }
        }

    private fun UsbDevice.stableCameraId() = "usb-${vendorId}-${productId}-${deviceId}"

    private fun requestPermissionIfNeeded(device: UsbDevice) {
        if (usbManager.hasPermission(device)) return

        usbManager.requestPermission(device, usbPermissionIntent)
    }

    private companion object {
        const val ACTION_USB_PERMISSION = "app.snappystrip.wrapper.USB_PERMISSION"
        const val USB_VIDEO_CLASS = 14
    }
}
