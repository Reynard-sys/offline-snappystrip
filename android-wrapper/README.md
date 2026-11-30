# SnappyStrip Android USB Wrapper

This wrapper hosts `https://snappystrip.app` in a WebView and exposes only the USB webcam bridge consumed by the web app:

- `window.SnappyUSB.isAvailable()`
- `window.SnappyUSB.getCameras()`
- `window.SnappyUSB.startCamera(cameraId)`
- `window.SnappyUSB.capture()`
- `window.SnappyUSB.stopCamera()`
- `window.SnappyUSB.setPreviewBounds(boundsJson)`

The wrapper keeps built-in cameras on the existing browser `getUserMedia()` path. USB/UVC work is isolated behind `UsbCameraManager`, which is the only place that should depend on a concrete Android UVC library.

The native preview should be rendered into `usbPreviewContainer`; the web app continuously reports the camera-frame bounds through `setPreviewBounds()` so the Android layer can align that native surface over the existing SnappyStrip camera frame.

Current scaffold status:

- WebView shell and media permission forwarding are implemented.
- JavaScript bridge contract is implemented.
- USB attach/detach detection and UVC-device filtering are implemented.
- The UVC preview/capture backend is isolated but still needs a device-tested library adapter before APK validation.

Recommended native adapter target:

- `jiangdongguo/AndroidUSBCamera` (`AUSBC`) is a candidate because it supports UVC preview, still JPG capture, hot-plug callbacks, and 720p/1080p-style preview requests. Keep that dependency inside `UsbCameraManager` or a small adapter class only.
