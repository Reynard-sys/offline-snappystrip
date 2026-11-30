# SnappyStrip Android USB Webcam Upgrade Plan

## 1. Scope

This upgrade adds support for a USB UVC webcam connected to an Android device through OTG while preserving SnappyStrip's existing access to the Android device's built-in cameras.

The camera choices available to SnappyStrip should remain:

- Front camera
- Rear camera
- Any other camera already exposed by Android/Chrome
- USB webcam connected through OTG

This upgrade must not change unrelated SnappyStrip features, flows, business logic, UI sections, storage behavior, printing logic, templates, session pricing, authentication, downloads, or photostrip generation.

---

## 2. Current Limitation

SnappyStrip currently relies on browser camera APIs such as:

```javascript
navigator.mediaDevices.getUserMedia()
navigator.mediaDevices.enumerateDevices()
```

On the target Android device:

- Built-in Android cameras are available to Chrome.
- The USB webcam works in a dedicated Android USB Camera application.
- The USB webcam does not appear in Chrome's WebRTC camera list.

Therefore, the USB webcam cannot be accessed directly through normal browser `getUserMedia()` APIs on this Android device.

The solution is to add a small native Android camera bridge that handles only the USB webcam.

---

## 3. Target Architecture

```text
Android Device
│
├── Built-in Front Camera
│       │
│       └── Existing browser getUserMedia()
│
├── Built-in Rear Camera
│       │
│       └── Existing browser getUserMedia()
│
└── USB Webcam
        │
        ├── USB-C / OTG
        │
        └── Native Android UVC camera layer
                    │
                    ▼
              Android Bridge
                    │
                    ▼
             SnappyStrip Web UI
```

SnappyStrip will have two camera backends:

### Browser Camera Backend

Used for cameras already exposed by Android/Chrome.

Examples:

- Front camera
- Rear camera
- Other browser-visible cameras

### Native USB Camera Backend

Used only for UVC USB webcams connected through Android OTG.

The two backends must coexist.

---

## 4. Main Requirement

SnappyStrip must present all usable cameras in one camera-selection interface.

Example:

```text
Camera

[ Front Camera          ]
[ Rear Camera           ]
[ USB Camera - C920     ]
```

The user should not need to know whether the selected camera is browser-based or native.

SnappyStrip internally decides which capture backend to use.

---

## 5. Android Wrapper

Create a lightweight Android application whose only responsibility is to host SnappyStrip and expose the USB webcam to the web application.

The Android app contains:

```text
SnappyStrip Android Wrapper

├── WebView
│   └── loads https://snappystrip.app
│
├── USB/UVC Camera Manager
│
└── JavaScript Bridge
    └── communication between SnappyStrip and Android
```

Do not rebuild SnappyStrip as a native Android application.

The existing SnappyStrip web application remains the primary UI and application logic.

---

## 6. WebView

The Android wrapper should load the production SnappyStrip site:

```text
https://snappystrip.app
```

The WebView must support the existing website normally.

Required WebView capabilities:

- JavaScript enabled
- DOM storage enabled
- camera/media permissions for built-in cameras
- file/blob handling required by the existing capture flow
- HTTPS access
- normal SnappyStrip navigation

The wrapper should not duplicate SnappyStrip pages or UI.

---

## 7. Preserve Existing Device Cameras

Existing browser camera behavior must remain intact.

Continue using:

```javascript
navigator.mediaDevices.enumerateDevices()
```

to detect cameras exposed by Chrome.

Continue using:

```javascript
navigator.mediaDevices.getUserMedia()
```

for built-in Android cameras.

Do not route built-in cameras through the native USB implementation unless required in the future.

This upgrade must not remove or replace the current camera system.

---

## 8. USB Camera Detection

The Android native layer should detect connected UVC-compatible USB cameras.

When a USB camera is connected:

```text
Android USB Manager
        ↓
Detect USB device
        ↓
Check supported UVC device
        ↓
Request USB permission
        ↓
Initialize USB camera
        ↓
Expose camera information to SnappyStrip
```

Example information returned to the web application:

```json
{
  "id": "usb-camera-1",
  "label": "USB Camera",
  "type": "usb",
  "connected": true
}
```

If the webcam provides a readable product name, it may be displayed instead:

```text
Logitech C920
```

---

## 9. Unified Camera Model

Normalize browser cameras and USB cameras into a common structure.

Example:

```typescript
type SnappyCamera = {
  id: string
  label: string
  source: "browser" | "usb"
}
```

Example camera list:

```javascript
[
  {
    id: "browser-front-id",
    label: "Front Camera",
    source: "browser"
  },
  {
    id: "browser-back-id",
    label: "Rear Camera",
    source: "browser"
  },
  {
    id: "usb-camera-1",
    label: "Logitech C920",
    source: "usb"
  }
]
```

The rest of the camera UI should consume this unified list.

---

## 10. Camera Selection

When a camera is selected, SnappyStrip determines its source.

### Browser Camera

```text
User selects camera
        ↓
source = browser
        ↓
getUserMedia(deviceId)
        ↓
existing video preview
```

### USB Camera

```text
User selects camera
        ↓
source = usb
        ↓
call Android JavaScript bridge
        ↓
native UVC preview/capture
```

Changing between browser and USB cameras must properly stop the previous camera before starting the new one.

---

## 11. JavaScript Bridge

Expose a small Android bridge to SnappyStrip.

Suggested interface:

```javascript
window.SnappyUSB
```

Only USB-camera-specific functionality should be placed here.

Suggested methods:

```javascript
window.SnappyUSB.isAvailable()

window.SnappyUSB.getCameras()

window.SnappyUSB.startCamera(cameraId)

window.SnappyUSB.capture()

window.SnappyUSB.stopCamera()
```

Optional connection status:

```javascript
window.SnappyUSB.getStatus()
```

Do not expose unrelated Android functionality.

---

## 12. Detecting Android Wrapper Mode

The website must gracefully detect whether the native bridge exists.

Example:

```javascript
const hasNativeUsbCamera =
  typeof window !== "undefined" &&
  window.SnappyUSB !== undefined;
```

If the bridge does not exist:

```text
Normal Chrome / Safari / Desktop
        ↓
Use existing browser camera system only
```

If the bridge exists:

```text
SnappyStrip Android Wrapper
        ↓
Browser cameras
+
USB cameras
```

This ensures the normal SnappyStrip website continues working everywhere else.

---

## 13. Camera Enumeration Flow

When SnappyStrip opens its camera screen:

```text
Load camera screen
        ↓
Get browser cameras
        │
        └── navigator.mediaDevices.enumerateDevices()
        ↓
Check for Android USB bridge
        ↓
If available:
        get native USB cameras
        ↓
Merge camera lists
        ↓
Display unified camera selector
```

Pseudo-code:

```javascript
async function getAvailableCameras() {
  const cameras = [];

  const browserDevices =
    await navigator.mediaDevices.enumerateDevices();

  for (const device of browserDevices) {
    if (device.kind === "videoinput") {
      cameras.push({
        id: device.deviceId,
        label: device.label || "Camera",
        source: "browser"
      });
    }
  }

  if (window.SnappyUSB) {
    const usbCameras =
      await window.SnappyUSB.getCameras();

    cameras.push(...usbCameras);
  }

  return cameras;
}
```

Actual bridge implementation may require asynchronous callbacks depending on the Android WebView interface used.

---

## 14. USB Camera Preview

The USB webcam must provide a live preview before capture.

There are two acceptable implementation approaches.

### Preferred Approach

Native USB camera frames are rendered into a native Android preview surface positioned within the camera preview area.

```text
SnappyStrip camera area
        ↓
Android native preview surface
        ↓
UVC webcam stream
```

This avoids continuously transferring video frames through JavaScript.

### Alternative Approach

The Android layer sends preview frames into the WebView.

This should only be used if performance is acceptable.

Continuous base64 image transfer should be avoided because it can cause:

- high CPU usage
- memory pressure
- preview latency
- frame drops

The native preview approach is preferred.

---

## 15. Photo Capture Flow

The existing SnappyStrip capture flow should remain unchanged from the user's perspective.

Example:

```text
User selects USB webcam
        ↓
USB preview starts
        ↓
SnappyStrip countdown
        ↓
3
2
1
        ↓
SnappyStrip requests capture
        ↓
Android UVC layer captures still image
        ↓
Image returned to SnappyStrip
        ↓
Existing SnappyStrip image processing continues
```

The downstream photostrip logic must not care whether the photo came from:

```text
Front camera
Rear camera
USB webcam
```

All sources should ultimately produce the same type of image input for the existing processing pipeline.

---

## 16. Capture Result Format

Prefer returning the captured USB image as a Blob-compatible result.

Recommended formats:

```text
JPEG
```

or

```text
PNG
```

JPEG is recommended for normal webcam photography because of smaller file size.

Avoid keeping full-resolution images as large base64 strings longer than necessary.

Possible bridge flow:

```text
Native capture
      ↓
Temporary local image
      ↓
Bridge returns image reference/data
      ↓
Convert to Blob/File
      ↓
Existing SnappyStrip processing
```

The final integration should provide the existing capture pipeline with the same equivalent input it receives from canvas/browser capture today.

---

## 17. Existing Capture Processing

Do not duplicate the current processing pipeline.

After obtaining an image from the USB camera, hand it into the same existing function used after a normal camera capture.

Conceptually:

```javascript
async function handleCapturedImage(imageBlob) {
  // Existing SnappyStrip logic
}
```

Browser camera:

```javascript
const blob = captureBrowserCamera();

handleCapturedImage(blob);
```

USB camera:

```javascript
const blob = await captureUsbCamera();

handleCapturedImage(blob);
```

This keeps the upgrade isolated.

---

## 18. Camera Switching

Camera switching must support:

```text
Front → Rear

Rear → USB

USB → Front

USB → Rear

Front → USB
```

Before switching:

```text
Stop current camera
        ↓
release resources
        ↓
start selected camera
```

For browser cameras:

```javascript
stream.getTracks().forEach(track => track.stop());
```

For USB:

```javascript
window.SnappyUSB.stopCamera();
```

Only one camera should actively stream unless the current implementation specifically requires otherwise.

---

## 19. USB Permission Handling

Android must request permission for the connected USB webcam.

Expected flow:

```text
USB webcam connected
        ↓
Android detects device
        ↓
Android asks:
"Allow SnappyStrip to access this USB device?"
        ↓
User allows
        ↓
USB camera becomes available
```

The Android app should remember permission where Android allows it.

If permission is rejected, SnappyStrip should continue working with the built-in cameras.

USB permission failure must never break the normal camera experience.

---

## 20. USB Disconnect Handling

If the webcam is unplugged while selected:

```text
USB disconnected
        ↓
native layer detects disconnect
        ↓
stop USB preview
        ↓
notify SnappyStrip
        ↓
remove USB camera from camera list
```

Display a simple message such as:

```text
USB camera disconnected.
Select another camera.
```

Do not crash or restart the SnappyStrip session.

Built-in cameras should remain selectable.

---

## 21. USB Reconnect Handling

If the webcam is reconnected:

```text
USB connected
        ↓
native layer detects device
        ↓
request/reuse permission
        ↓
initialize camera
        ↓
notify SnappyStrip
        ↓
add USB camera back to camera list
```

The user may manually select it again.

Automatic switching is not required for this upgrade.

---

## 22. Camera Preference

If SnappyStrip already remembers the selected camera, extend that behavior to USB cameras.

Example:

```text
snappystrip-camera-id
snappystrip-camera-source
```

Example:

```json
{
  "id": "usb-camera-1",
  "source": "usb"
}
```

On reload:

1. Enumerate cameras.
2. Check whether the saved camera still exists.
3. Use it if available.
4. Otherwise fall back to the normal existing camera-selection behavior.

Do not make USB the forced default.

---

## 23. Camera UI

Keep the existing camera UI wherever possible.

Only extend the camera selector to show USB cameras.

Example:

```text
Camera

┌──────────────────────────┐
│ Logitech C920          ▼ │
└──────────────────────────┘
```

Possible options:

```text
Front Camera
Rear Camera
Logitech C920
```

No separate USB camera page is required.

No additional booth-management interface is required.

---

## 24. Optional USB Indicator

A small source indicator may be shown if useful.

Example:

```text
Logitech C920 · USB
```

or:

```text
USB Camera
```

This is optional.

Do not redesign the camera interface.

---

## 25. Resolution

The Android UVC implementation should request a reasonable supported resolution.

Initial target:

```text
1920 × 1080
```

If unsupported, fall back to:

```text
1280 × 720
```

Resolution negotiation should happen in the native USB camera layer.

Do not add a user-facing resolution settings system unless one already exists.

This upgrade is about camera support, not a new camera-settings feature.

---

## 26. Orientation

USB camera images must enter the existing SnappyStrip processing pipeline in the correct orientation.

The native layer should account for:

- Android screen orientation
- webcam frame orientation
- EXIF orientation if present

Do not alter the existing strip layout logic.

---

## 27. Mirroring

Preserve existing SnappyStrip mirroring behavior.

If SnappyStrip currently mirrors selfie previews:

```text
Front camera → existing behavior
Rear camera → existing behavior
USB camera → follow selected/current SnappyStrip behavior
```

Preview mirroring and final image mirroring should not be unintentionally coupled.

The USB implementation must not permanently mirror captured images unless the existing SnappyStrip capture pipeline expects that.

---

## 28. Android UVC Library

Use a maintained Android UVC-compatible implementation capable of:

- USB device enumeration
- USB permission handling
- UVC webcam initialization
- preview
- still capture
- disconnect/reconnect handling

The selected library should be isolated behind a small native camera manager.

Example abstraction:

```text
UsbCameraManager

- getConnectedCameras()
- open(cameraId)
- startPreview()
- capturePhoto()
- stopPreview()
- close()
```

SnappyStrip's web code should not depend directly on the chosen UVC library.

---

## 29. Web-Side Camera Service

Keep browser/native branching in one camera service instead of spreading it throughout SnappyStrip.

Example:

```text
cameraService

├── getAvailableCameras()
├── startCamera(camera)
├── capturePhoto()
└── stopCamera()
```

Internally:

```text
camera.source === "browser"
        ↓
BrowserCameraProvider

camera.source === "usb"
        ↓
UsbCameraProvider
```

This minimizes modifications to the existing capture UI.

---

## 30. Suggested File Responsibility

Exact filenames should follow the current project structure.

Conceptually:

```text
SnappyStrip Web App

camera/
├── cameraService.ts
├── browserCameraProvider.ts
└── usbCameraProvider.ts
```

Android:

```text
android-wrapper/

├── MainActivity
├── SnappyUsbBridge
└── UsbCameraManager
```

Do not restructure unrelated project files.

---

## 31. Compatibility Behavior

### Normal Android Chrome

```text
SnappyStrip website
        ↓
Front/rear cameras only
```

No behavioral regression.

### Desktop Browser

```text
SnappyStrip website
        ↓
Normal browser-visible webcams
```

No behavioral regression.

### iPhone / iPad

```text
SnappyStrip website
        ↓
Existing iOS camera behavior
```

No behavioral regression.

### SnappyStrip Android Wrapper Without USB

```text
Built-in Android cameras available
```

USB camera simply does not appear.

### SnappyStrip Android Wrapper With USB

```text
Built-in Android cameras
+
USB camera
```

---

## 32. Failure Handling

### USB camera unavailable

Fall back to existing built-in cameras.

### USB permission rejected

Continue with existing built-in cameras.

### Unsupported webcam

Ignore the unsupported USB device and keep built-in cameras available.

### Webcam disconnected

Remove USB camera and allow user to select a built-in camera.

### Native bridge unavailable

Use existing browser camera implementation.

### Native camera initialization failure

Display a small camera error and preserve the ability to choose another camera.

---

## 33. Implementation Phases

### Phase 1 — Android Wrapper

Implement:

- Android application shell
- WebView loading SnappyStrip
- required WebView permissions
- JavaScript bridge skeleton

Validation:

- SnappyStrip loads normally.
- Existing site functionality remains unchanged.
- Built-in browser cameras still work.

---

### Phase 2 — USB Device Detection

Implement:

- USB device enumeration
- UVC-compatible camera detection
- USB permission handling
- connection/disconnection callbacks

Validation:

- USB webcam is detected.
- Permission can be granted.
- Webcam reconnects correctly.

---

### Phase 3 — Native USB Preview

Implement:

- open USB camera
- resolution negotiation
- live camera preview
- stop/release camera

Validation:

- USB webcam displays reliably.
- Repeated open/close does not crash.
- Disconnecting the camera does not crash the wrapper.

---

### Phase 4 — Native USB Capture

Implement:

- still image capture
- JPEG result
- bridge result back to SnappyStrip

Validation:

- captured file has correct orientation
- image has expected quality
- repeated captures work

---

### Phase 5 — Web Camera Provider

Add:

```text
UsbCameraProvider
```

Responsibilities:

- detect native bridge
- retrieve USB camera list
- start USB camera
- capture USB photo
- stop USB camera

Do not modify unrelated SnappyStrip services.

---

### Phase 6 — Unified Camera Enumeration

Merge:

```text
browser cameras
+
native USB cameras
```

Validation:

Camera selector displays:

```text
Front Camera
Rear Camera
USB Camera
```

when all are available.

---

### Phase 7 — Existing Capture Integration

Route USB capture results into the existing SnappyStrip image-processing function.

Validation:

```text
USB webcam
→ countdown
→ capture
→ existing processing
→ existing strip flow
```

No USB-specific duplicate strip-generation logic should exist.

---

### Phase 8 — Camera Switching

Validate switching:

```text
Front → USB
USB → Rear
Rear → USB
USB → Front
```

Check:

- no frozen previews
- no camera resource leaks
- no duplicate streams
- no app restart required

---

### Phase 9 — Disconnect/Reconnect

Validate:

```text
USB selected
→ unplug webcam
→ USB removed
→ built-in camera remains available
```

Then:

```text
reconnect webcam
→ USB camera returns to camera list
```

---

## 34. Acceptance Criteria

The upgrade is complete only when all of the following pass.

### Built-In Camera Preservation

- Front camera still works.
- Rear camera still works.
- Browser-visible cameras still use `getUserMedia()`.
- Existing browser capture flow still works.

### USB Webcam

- Android detects the OTG webcam.
- SnappyStrip detects the native USB bridge.
- USB camera appears in the same camera list as device cameras.
- USB preview works.
- USB capture works.
- USB image enters the existing SnappyStrip processing pipeline.

### Switching

- Device camera → USB works.
- USB → device camera works.
- Multiple switches work without restarting the app.

### Failure Cases

- SnappyStrip works without a USB camera.
- SnappyStrip works when USB permission is rejected.
- USB disconnect does not crash the app.
- Built-in cameras remain available after USB failure.

### Existing Platforms

- Normal web SnappyStrip behavior remains unchanged.
- Desktop behavior remains unchanged.
- Mobile browser behavior remains unchanged outside the Android wrapper.

---

## 35. Explicit Non-Goals

The following are intentionally outside this upgrade:

- printer integration
- payment changes
- session pricing changes
- authentication changes
- Supabase changes unrelated to camera selection
- Cloudflare R2 changes
- photostrip template changes
- image editor changes
- kiosk mode
- auto-launch on Android boot
- Android device management
- new admin dashboard
- webcam exposure controls
- webcam brightness controls
- webcam zoom controls
- advanced resolution settings UI
- remote camera control
- DSLR support
- capture-card support
- Windows native application
- iOS native application
- redesigning SnappyStrip
- replacing the existing browser camera implementation
- rewriting SnappyStrip as a native Android application

These features should not be included while implementing this upgrade.

---

## 36. Final Intended Behavior

### Without Android Wrapper

```text
snappystrip.app
      ↓
Browser camera APIs
      ↓
Device/browser cameras
```

Exactly the existing behavior.

### With Android Wrapper and No Webcam

```text
SnappyStrip Android App
      ↓
snappystrip.app
      ↓
Built-in Android cameras
```

Again, existing behavior.

### With Android Wrapper and USB Webcam

```text
SnappyStrip Android App
        ↓
snappystrip.app
        ↓
Camera Selector
        │
        ├── Front Camera
        ├── Rear Camera
        └── USB Webcam
                ↓
          Native UVC layer
```

The USB webcam is added as another camera option rather than replacing the Android device cameras.

---

## 37. Core Rule

> USB webcam support must be additive.

The implementation must preserve the existing SnappyStrip camera system.

The upgrade should only introduce:

```text
Native USB webcam detection
+
Native USB webcam preview/capture
+
Bridge to existing SnappyStrip camera flow
```

Everything after image capture should continue using the existing SnappyStrip implementation.
