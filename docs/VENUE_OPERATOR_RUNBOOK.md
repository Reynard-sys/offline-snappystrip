# SnappyStrip Venue Operator Runbook & Zero-Internet Field QA Checklist

> **Target Build:** SnappyStrip macOS Desktop (`SnappyStrip.app`, Apple Silicon `arm64`)  
> **Scope:** Zero-internet event operation, offline LAN guest delivery, Canon SELPHY CP1500 physical printing, Keychain SMTP outbox queueing, automatic event backup, and field QA sign-off.

---

## Table of Contents

1. [Overview & Hardware Requirements](#1-overview--hardware-requirements)
2. [Installation & First-Launch macOS Permissions](#2-installation--first-launch-macos-permissions)
3. [Offline Venue Networking Setup (Zero-Internet)](#3-offline-venue-networking-setup-zero-internet)
4. [Printable Wi-Fi Join QR Placard Workflow](#4-printable-wi-fi-join-qr-placard-workflow)
5. [Canon SELPHY CP1500 Physical Print Presets (`4R` & `Photo L`)](#5-canon-selphy-cp1500-physical-print-presets-4r--photo-l)
6. [Event Auto-Backup, Offline Email Outbox & Kiosk Mode Operations](#6-event-auto-backup-offline-email-outbox--kiosk-mode-operations)
7. [Rapid Troubleshooting Matrix](#7-rapid-troubleshooting-matrix)
8. [Zero-Internet Field QA Sign-Off Checklist](#8-zero-internet-field-qa-sign-off-checklist)

---

## 1. Overview & Hardware Requirements

SnappyStrip runs a self-contained Next.js standalone server (`0.0.0.0:3000` by default) inside a hardened Electron macOS wrapper with local SQLite (WAL mode) persistence and on-disk media storage under `~/Library/Application Support/SnappyStrip/`. No cloud backend or internet connection is required during an event.

| Component | Requirement / Recommendation | Notes |
| --- | --- | --- |
| **Host Mac** | Apple Silicon Mac (M1 / M2 / M3 / M4, `arm64`) running macOS | Connected to AC power; disable auto-sleep on AC power during events (**System Settings → Energy / Battery**). |
| **Camera** | Built-in FaceTime HD / Continuity Camera / UVC USB webcam | Accessed via macOS AVFoundation (`mediaDevices`). No separate driver required for standard UVC cameras. |
| **Photo Printer** | **Canon SELPHY CP1500** (USB-C/USB-A or Wi-Fi on the same offline LAN) | Uses `KP-108IN` / `RP-108` (4R) or `KL-36IP` (Photo L) cassettes & matching paper trays. |
| **Booth LAN Router (Primary)** | Pocket travel router (**GL.iNet** e.g. Beryl AX / Opal / Slate, or **TP-Link** TL-WR902AC / TL-WR802N) | Configured in standalone offline AP/Router mode with **No-Gateway DHCP** (Section 3.1). |
| **Fallback Network** | Dedicated Android phone (5 GHz or 2.4 GHz Wi-Fi Hotspot, Mobile Data OFF) | Use only if the travel router is unavailable (Section 3.2). |
| **Backup Storage (Optional)** | External USB-C SSD (APFS or exFAT) | SnappyStrip writes atomically to both APFS and exFAT/FAT32 drives (`~/Pictures/SnappyStrip/` by default). |
| **Placard Display** | 1× printed **Wi-Fi Join QR Placard** + acrylic tabletop stand | Generated directly inside SnappyStrip Booth Settings (`Cmd+,`). |

---

## 2. Installation & First-Launch macOS Permissions

### 2.1 Installing `SnappyStrip.app` from `.dmg`

1. Double-click the release `.dmg` file to mount the disk image.
2. Drag **`SnappyStrip.app`** into **`/Applications/`**.
3. Eject the mounted disk image before launching so macOS does not run the app from the read-only DMG volume.
4. Launch **`/Applications/SnappyStrip.app`**:
   - **Notarized / Developer ID release builds:** Double-click `SnappyStrip.app` normally.
   - **Ad-hoc / locally signed QA builds:** On first launch, macOS Gatekeeper may block double-click opening. **Right-click (or Control-click) `SnappyStrip.app` → Open → Open** (or approve via **System Settings → Privacy & Security → Security → Open Anyway**). Subsequent launches open normally.

### 2.2 Required macOS Privacy & Keychain Permissions

Grant all four permissions during pre-event setup while still at base/office (never wait until guests arrive):

| Permission | Info.plist / System Mechanism | How to Verify / Grant |
| --- | --- | --- |
| **Camera** | `NSCameraUsageDescription` | Enter `/photobooth` (or start a capture session). Click **Allow** on the macOS prompt. Verify under **System Settings → Privacy & Security → Camera → SnappyStrip = ON**. |
| **Microphone** | `NSMicrophoneUsageDescription` | Click **Allow** if prompted during media capture setup. Verify under **System Settings → Privacy & Security → Microphone → SnappyStrip = ON**. |
| **Local Network** | `NSLocalNetworkUsageDescription` | On macOS Sequoia (15+) and newer, click **Allow** when macOS asks to allow SnappyStrip to find/communicate with devices on local networks. Verify under **System Settings → Privacy & Security → Local Network → SnappyStrip = ON**. |
| **macOS Keychain** | Electron `safeStorage` | Used to encrypt saved **SMTP credentials** (`smtp-vault.json`) and **Wi-Fi Placard passwords** (`wifi-placard.json`) in `~/Library/Application Support/SnappyStrip/`. If macOS prompts for Keychain access when saving or starting up, choose **Always Allow**. |

### 2.3 macOS Firewall Allow-List (Critical for Guest QR Downloads)

Because SnappyStrip listens on `0.0.0.0:3000` for guest phones on the booth Wi-Fi, the macOS Application Firewall will silently block incoming phone requests unless `SnappyStrip.app` is explicitly allowed.

1. Open **System Settings → Network → Firewall**.
2. If the Firewall is **On**, click **Options…**.
3. Click **`+`**, select **`/Applications/SnappyStrip.app`**, and click **Add**.
4. Ensure the dropdown next to **SnappyStrip** is set to **Allow incoming connections** (and ensure *Block all incoming connections* is **OFF**).
5. Click **OK** to save.

### 2.4 Verifying Local & LAN Reachability (`Cmd+,`)

1. Press **`Cmd+,`** (or menu bar **SnappyStrip → Booth Settings…**) to open **Booth Settings**.
2. In the **LAN & Connectivity** tab (**Live LAN & Connectivity**):
   - Confirm **Active Booth Download URL** shows a valid private LAN address (e.g., `http://192.168.8.100:3000`) and **Active Interface** shows your Wi-Fi adapter (typically `en0 (wifi)`).
   - Click **Run Health Check** under **Quick Local Connectivity Check**.
3. Confirm **both** checks show **`Reachable`**:
   - **Loopback Health (`/api/health`)** → `http://127.0.0.1:3000/api/health · HTTP 200 · SQLite: wal`
   - **LAN Health (`/api/health`)** → `http://<LAN-IP>:3000/api/health · HTTP 200 · SQLite: wal`
4. If Loopback is `Reachable` but LAN fails (`Failed` / timeout), re-check Section 2.3 (macOS Firewall) and Section 3 (AP/Client Isolation).
5. **Final phone smoke test:** From a test phone connected to the booth Wi-Fi, open Safari/Chrome and browse to `http://<LAN-IP>:3000/api/health` — it must return JSON with `"ok":true`.

---

## 3. Offline Venue Networking Setup (Zero-Internet)

### 3.1 Primary Method — Pocket Travel Router with No-Gateway DHCP

#### Why Standard Offline Routers Fail on iPhone (and Android)
When a phone joins a normal Wi-Fi router whose WAN port has no internet:
1. The router's DHCP server still advertises **Option 3 (Default Gateway / Router IP)** and **Option 6 (DNS Server IP)**.
2. iOS immediately probes `captive.apple.com` (and Android probes `connectivitycheck.gstatic.com`) over that gateway.
3. Because the probe fails, iOS flags the network with **"No Internet Connection"** / pops up a blank Captive Network Assistant sheet, and after a few seconds **auto-drops the Wi-Fi connection back to 5G/LTE** — breaking the guest's QR download page mid-transfer.

#### The Fix: No-Gateway DHCP (Empty Option 3 & Option 6)
By leaving **DHCP Option 3 (Gateway)** and **DHCP Option 6 (DNS)** empty in the travel router's LAN DHCP configuration:
- Phones still receive a valid LAN IP (e.g., `192.168.8.105/24`) and reach `http://192.168.8.100:3000` directly over Layer-2 Wi-Fi.
- iOS recognizes the Wi-Fi as a **local-only network without a default route**, suppresses the captive-portal / "No Internet" drop behavior, and even allows iOS to keep cellular data active in the background without disconnecting from the booth Wi-Fi!

#### A. GL.iNet Travel Router Configuration (LuCI / Admin Panel)
1. **Disconnect WAN:** Leave the router's WAN Ethernet port unplugged and Repeater/Tethering disabled (standalone **Router** mode).
2. **Set Wi-Fi SSID & Security:**
   - Open GL.iNet Admin Panel (`http://192.168.8.1`) → **Wireless**.
   - Prefer **5 GHz** (`SnappyStrip-Booth-5G`, WPA2-PSK) for fast video/strip downloads; optionally keep 2.4 GHz enabled with the same or separate SSID for older devices.
   - Ensure **AP Isolation / Guest Network Isolation** is **OFF** (disabled) so phones can talk to the MacBook.
3. **Disable DHCP Gateway & DNS in LuCI:**
   - Go to **System → Advanced Settings** (or open LuCI directly at `http://192.168.8.1/cgi-bin/luci`).
   - Navigate to **Network → Interfaces → LAN → Edit → DHCP Server → Advanced Settings**.
   - In **DHCP-Options**, add two separate entries:
     - `3` *(empty gateway option — tells clients there is no default router)*
     - `6` *(empty DNS option — tells clients there is no DNS server)*
   - *(Equivalent `/etc/config/dhcp` entries under `config dhcp 'lan'`: `list dhcp_option '3'` and `list dhcp_option '6'`.)*
   - Click **Save & Apply**.
4. **Reserve a Static DHCP Lease for the MacBook (Recommended):**
   - Connect the booth MacBook to the router's Wi-Fi.
   - In LuCI, go to **Network → DHCP and DNS → Static Leases → Add**.
   - Select the MacBook's MAC address and pin a fixed LAN IP (e.g., `192.168.8.100`), then **Save & Apply**.
   - Disconnect and reconnect Wi-Fi on the MacBook so it picks up `192.168.8.100` and the gateway-free DHCP lease.

#### B. TP-Link Travel Router Configuration (e.g., TL-WR902AC / TL-WR802N)
1. Set the hardware mode switch (if present) to **Router** or **Access Point (AP)** mode with WAN unplugged.
2. Log in to the TP-Link web UI (typically `http://192.168.0.1` or `http://tplinkwifi.net`).
3. Under **Wireless → Wireless Settings / Security**, set a dedicated SSID and WPA2-PSK password. Under **Wireless Advanced**, ensure **AP Isolation** is **Unchecked / Disabled**.
4. Under **DHCP → DHCP Settings**:
   - **DHCP Server:** `Enable`
   - **Address Pool:** e.g., `192.168.0.100` – `192.168.0.199`
   - **Default Gateway:** **`0.0.0.0`** (or blank, depending on firmware — TP-Link stock firmware accepts `0.0.0.0` to omit/zero the default gateway)
   - **Primary DNS / Secondary DNS:** **`0.0.0.0`** (or blank)
5. Under **DHCP → Address Reservation**, bind the MacBook's Wi-Fi MAC address to a fixed IP (e.g., `192.168.0.100`), save, and reboot the router.

> [!NOTE]
> **Canon SELPHY CP1500 via Wi-Fi on the Same Router:** If connecting the SELPHY CP1500 wirelessly instead of via USB, join the printer to the same booth SSID, disable AP Isolation, and add a static DHCP reservation for the printer so macOS never loses the AirPrint/IPP queue mid-event. For maximum venue reliability, **USB connection to the MacBook is still preferred**.

---

### 3.2 Fallback Method — Offline Android Hotspot

Use this if a travel router is unavailable or fails on-site:

1. On a dedicated Android phone (ideally a spare phone without a SIM, or with Mobile Data switched **OFF** and **Airplane Mode ON → Wi-Fi & Hotspot ON**):
   - Open **Settings → Network & internet (or Connections) → Hotspot & tethering → Wi-Fi hotspot**.
   - Configure **Hotspot name (SSID)** and **WPA2/WPA3 Password**.
   - Set **AP Band** to **5 GHz** for faster video transfers (switch to **2.4 GHz** only if older guest phones cannot see the SSID).
   - If the phone has a **Client Isolation** / **One-time data limit** / **Turn off hotspot automatically** toggle, disable auto-shutoff and isolation.
2. Disable any **Private DNS** interference if testing from Android clients; clients only access raw IPv4 URLs (`http://<lanIp>:3000/d/...`), so no DNS resolution is needed.
3. Connect the booth MacBook to the Android Hotspot SSID.
4. Open **Booth Settings (`Cmd+,`) → LAN & Connectivity**:
   - Confirm **Active Interface** is `en0 (wifi)` (if multiple interfaces appear, select `en0` in **Preferred Network Interface**).
   - Click **Run Health Check** and verify both Loopback and LAN `/api/health` pass.
5. **IP Change Handling:** SnappyStrip's `LanNetworkMonitor` polls network interfaces every 3 seconds (and refreshes immediately on Mac wake/unlock), automatically updating the Active Booth Download URL and newly generated QR codes if the hotspot assigns a new IP.

---

## 4. Printable Wi-Fi Join QR Placard Workflow

Print and display a Wi-Fi Join QR placard next to the booth so guests connect to the offline booth Wi-Fi in one tap before scanning their photo strip QR code.

1. Open **Booth Settings** via **`Cmd+,`** (or **SnappyStrip → Booth Settings…** / **Booth → Booth Settings…**).
2. Select **Wi-Fi QR Placard** in the left sidebar.
3. Fill in the **Event Wi-Fi Credentials** form:
   - **Network Name (SSID):** Exact SSID of your travel router or Android hotspot (max 64 chars).
   - **Security:** Select **`WPA / WPA2 / WPA3`**, **`WEP`**, or **`Open (No Password)`**.
   - **Wi-Fi Password:** Enter the Wi-Fi password (stored encrypted in macOS Keychain via `safeStorage`). Use **Show** / **Hide** to verify characters.
   - **Hidden SSID:** Check only if the router SSID is hidden.
   - **Show password text on printed placard:** Keep checked (recommended) so guests with older phones can type credentials manually if needed.
   - **Placard Title & Guest Instructions Subtitle:** Customize for the event (defaults: `Join Booth Wi-Fi` and *"Scan this QR code with your phone camera to connect and download your SnappyStrip photos."*).
4. Click **Save & Preview** to verify the rendered QR code and `WIFI:T:...;S:...;` payload in the **Live QR Placard Preview** pane.
5. Click **Print Wi-Fi Placard…** to open the macOS System Print Dialog (prints on standard Letter/A4 office paper with `@page { margin: 12mm; }`, including the **Booth Download Portal** LAN URL banner when available).
6. Place the printed placard in an acrylic stand at eye level beside the booth.

---

## 5. Canon SELPHY CP1500 Physical Print Presets (`4R` & `Photo L`)

SnappyStrip renders calibrated 300 DPI PNG print sheets in `/print/[jobId]` (`src/lib/physical-print/layout.ts` & `print-css.ts`). Saving named macOS Print Presets prevents clipped borders, unwanted scaling, or margins during live events.

> [!IMPORTANT]
> When the **Print Strip** button on `/download` (or **Print 4R** in Options) is clicked, SnappyStrip opens a dedicated **`SnappyStrip — Print`** window (`/print/[jobId]`) and calls `window.print()` when you click **Print 4R** / **Print Photo L**.
> Note: `/download` currently defaults to **`4R`** (`100 × 148 mm`). Use matching paper & preset settings below.

### 5.1 Calibrated Layout & Margin Reference (from Codebase)

| Paper Preset | Physical Size & Canvas (300 DPI) | Canon SELPHY Cassette & Paper | CSS `@page` Margin Injected by SnappyStrip | Strip Copies Per Sheet |
| --- | --- | --- | --- | --- |
| **`4R` (Postcard)** | `100 × 148 mm` (`1181 × 1748 px`) | `KP-108IN` / `RP-108` + **P-size** (Postcard) paper tray | `margin: 0;` (`object-position: top left`) | **Standard 3:** 2× upright<br>**Standard 4:** 2× upright<br>**IG Story:** 3× rotated 90° |
| **`Photo L`** | `89 × 119 mm` (`1051 × 1406 px`) | `KL-36IP` + **L-size** paper tray | `margin: 0 0.14in;` (`Standard 4`: `0.14in` all sides; `object-position: center`) | **Standard 3:** 2× upright<br>**Standard 4:** 2× upright<br>**IG Story:** 2× rotated 90° |

### 5.2 Creating Saved macOS Print Presets (`SnappyStrip 4R` & `SnappyStrip Photo L`)

Perform this once during pre-event setup with the Canon SELPHY CP1500 powered on and added in **System Settings → Printers & Scanners**:

#### Preset A: `SnappyStrip 4R` (Postcard `100 × 148 mm`)
1. Trigger a test print from SnappyStrip to open the macOS System Print Dialog.
2. **Printer:** Select **Canon SELPHY CP1500**.
3. **Paper Size:** Choose **`Postcard (Borderless)`** / **`100 x 148 mm (Borderless)`** (4 × 6 in Postcard Borderless — *do not* choose bordered Postcard, or the SELPHY driver will shrink/clip the calibrated safe area).
4. **Orientation:** **Portrait**.
5. **Scale:** **`100%`** (Actual Size — never *Scale to Fit* / *Fit to Page*).
6. **Headers and Footers** (if shown in Safari/Chromium print options): **Unchecked / OFF**.
7. **Print Quality / Color Matching:** Standard / Default Canon SELPHY Photo profile (leave ColorSync / Canon Color Matching at default so skin tones match the screen).
8. Open the **Presets** dropdown at the top of the print dialog → **Save Current Settings as Preset…** → Name it **`SnappyStrip 4R`** → Select **Only this printer** → **OK**.

#### Preset B: `SnappyStrip Photo L` (`89 × 119 mm`)
1. Insert the **L-size paper cassette (`KL-36IP`)** into the SELPHY CP1500.
2. Open the macOS System Print Dialog for a Photo L sheet.
3. **Printer:** Select **Canon SELPHY CP1500**.
4. **Paper Size:** Choose **`L (Borderless)`** / **`89 x 119 mm (Borderless)`** (3.5 × 4.7 in Borderless).
5. **Orientation:** **Portrait**.
6. **Scale:** **`100%`** (Actual Size).
7. **Headers and Footers:** **Unchecked / OFF**.
8. Open **Presets → Save Current Settings as Preset…** → Name it **`SnappyStrip Photo L`** → Select **Only this printer** → **OK**.

> [!TIP]
> Before guests arrive, run **1 test print** for each strip mode you plan to offer (`Standard 3`, `Standard 4`, `IG story`) and inspect the cut lines against the SELPHY bleed margins.

---

## 6. Event Auto-Backup, Offline Email Outbox & Kiosk Mode Operations

### 6.1 Event Auto-Backup (`~/Pictures/SnappyStrip/<YYYY-MM-DD>/`)

SnappyStrip automatically archives every rendered final photo strip (`final_image`) and captured video (`video`) on download, QR generation, physical print, or email enqueue — deduplicated by SHA-256 content hash and session key so zero duplicate files are created.

- **Default Root Folder:** `~/Pictures/SnappyStrip/`
- **Dated Event Subfolder:** `~/Pictures/SnappyStrip/<YYYY-MM-DD>/` (e.g., `~/Pictures/SnappyStrip/2026-11-30/`)
- **Filename Format:** `snappystrip-<YYYY-MM-DD>_<HH-mm-ss>-<photo|video>-<8-char-hash>.<jpg|png|webp|mp4|webm>`

#### Switching to an External USB SSD
1. Connect and mount the external SSD (wait until it appears in Finder).
2. Open **Booth Settings (`Cmd+,`) → Event Auto-Backup**.
3. Ensure the toggle is **Enabled** (ON by default).
4. Click **Choose Folder…**, select a folder on the external SSD (e.g., `/Volumes/BoothSSD/SnappyStrip-Events`), and click **Open**.
5. To revert to the MacBook's internal folder after an event, click **Reset to Default**.
6. Click **Open Today's Folder in Finder** at any time to verify archived photos and videos on disk. Watch **Today Photos**, **Today Videos**, **Total Archived**, and the **Last Backup** / error banner if a drive is accidentally unplugged.

### 6.2 Offline Email Outbox & Keychain SMTP

During a zero-internet event, guests can still enter their email on `/download` (up to **2 emails per download session**; max **8 MB** image, **15 MB** video, **18 MB** combined attachments). Emails are stored safely on disk (`media/outbox/`) and in SQLite (`deleteAfter: null` while queued so hourly cleanup never deletes unsent guest emails).

#### Pre-Event Setup (While Internet Is Available)
1. Open **Booth Settings (`Cmd+,`) → Email Outbox & SMTP**.
2. Enter your SMTP provider details:
   - **SMTP Host** (e.g., `smtp.gmail.com`) and **Port** (`587` STARTTLS or `465` with **Use Implicit TLS (Port 465)** checked).
   - **Username**, **Password (Keychain)** (use an App Password for Gmail/Workspace), and **From Address** (e.g., `SnappyStrip Booth <booth@yourdomain.com>`).
   - Keep **Verify TLS Certificate (Recommended)** checked.
3. Click **Save to Keychain** (encrypts credentials via macOS Keychain / `safeStorage`).
4. Click **Test Connection** and confirm the success toast (`SMTP connection verified.`).

#### During & After the Event
- **During Event (Offline):** Guest emails remain in **Queued** (`0 failed` or deferred retry) until internet returns.
- **Post-Event (Internet Restored):**
  1. Connect the MacBook to venue/home Wi-Fi or mobile hotspot with internet.
  2. SnappyStrip automatically detects internet restoration (via `LanNetworkMonitor` connectivity events, macOS wake, and the 30-second outbox poll loop) and flushes queued jobs immediately, bypassing retry backoff.
  3. Open **Booth Settings (`Cmd+,`) → Email Outbox & SMTP** to verify **Queued = 0** and **Sent** matches the expected guest count. If any jobs remain queued or failed, click **Flush / Retry Now**.
  4. Once a job is marked `sent`, its temporary outbox attachment files are deleted immediately and the job record expires after 24 hours.

### 6.3 Unattended Booth & Kiosk Mode Operations

- **Enter / Exit Kiosk Mode:**
  - Press **`Ctrl+Cmd+K`** anytime, OR
  - Menu bar: **Booth → Fullscreen / Kiosk Mode**, OR
  - **Booth Settings (`Cmd+,`) → Display & Kiosk Mode → Enter Kiosk Mode / Exit Kiosk Mode**.
- **Accessing Operator Settings in Kiosk Mode:** Press **`Cmd+,`**. The Booth Settings window floats cleanly above the fullscreen kiosk window (`alwaysOnTop` floating layer).
- **Safe Shutdown (`Cmd+Q`):** Press **`Cmd+Q`** (or **SnappyStrip → Quit SnappyStrip**). Electron cleanly stops background timers, checkpoints the SQLite WAL database, and terminates the embedded Next.js child process with zero orphaned Node processes.

---

## 7. Rapid Troubleshooting Matrix

| Symptom | Most Likely Cause | Immediate Fix |
| --- | --- | --- |
| **Guest iPhone cannot open QR link or drops booth Wi-Fi back to 5G** | Router still advertises DHCP Gateway (Option 3) / DNS (Option 6), AP Isolation is ON, or macOS Firewall blocks SnappyStrip. | 1. Verify router DHCP Option `3` & `6` are empty / `0.0.0.0` (Section 3.1).<br>2. Disable **AP / Client Isolation** on router.<br>3. Check **System Settings → Network → Firewall → Options… → SnappyStrip = Allow incoming connections**.<br>4. Run **`Cmd+,` → LAN & Connectivity → Run Health Check** and confirm **LAN Health** is `Reachable`. |
| **QR code shows wrong IP or `No active LAN IP detected`** | MacBook switched interfaces (e.g., Ethernet + Wi-Fi) or disconnected from booth Wi-Fi. | Open **`Cmd+,` → LAN & Connectivity**, confirm MacBook is on the booth Wi-Fi, set **Preferred Network Interface** to **`en0`** (or **Auto**), and click **Refresh**. |
| **Camera shows black screen or permission denied** | macOS Camera permission was denied or another app holds the camera. | Check **System Settings → Privacy & Security → Camera → SnappyStrip = ON** (toggle OFF/ON and relaunch `SnappyStrip.app`). Close Zoom/FaceTime/Photo Booth. |
| **SELPHY CP1500 print is clipped, scaled down, or has white margins** | Wrong macOS Print Preset (`Scale to Fit` active or non-Borderless paper selected). | In the macOS Print Dialog, select **`SnappyStrip 4R`** (or **`SnappyStrip Photo L`**), verify **Paper Size** ends in **(Borderless)**, **Scale = 100%**, and **Headers & Footers = OFF**. |
| **Print Strip button fails or no print window opens** | Printer offline / paper cassette mismatch (`P` vs `L`) or previous print window still open. | Check SELPHY LCD for cassette/ink errors, close any leftover `SnappyStrip — Print` window, and click **Print Strip** again. |
| **Emails stay `Queued` or `Failed` after event** | MacBook is still on offline booth router, or SMTP Keychain password expired/unverified. | 1. Connect MacBook to a real internet connection.<br>2. Open **`Cmd+,` → Email Outbox & SMTP**.<br>3. Click **Test Connection** (re-enter password & **Save to Keychain** if auth fails).<br>4. Click **Flush / Retry Now**. |
| **Event Auto-Backup shows error banner** | External USB SSD was disconnected, full, or unmounted. | Reconnect the SSD (or click **Reset to Default** to fall back to `~/Pictures/SnappyStrip/`), then verify with **Open Today's Folder in Finder**. |
| **App asks to quit or behaves sluggishly after long session** | Memory/GPU buildup or stale camera stream. | Exit Kiosk (`Ctrl+Cmd+K`), press **`Cmd+Q`** to quit cleanly, wait 3 seconds, and relaunch `/Applications/SnappyStrip.app`. Saved strips and queued emails persist in SQLite. |

---

## 8. Zero-Internet Field QA Sign-Off Checklist

Run this complete checklist on the target **Apple Silicon Mac** with **`/Applications/SnappyStrip.app`** **disconnected from all internet** (Ethernet unplugged, mobile hotspot off, joined only to the offline travel router).

**Event / QA Build Info:**
- **Date:** `____-__-__` | **Operator:** `__________________` | **macOS Version:** `__________` | **App Version:** `________`
- **Router / Network Mode:** `[ ] Travel Router (No-Gateway DHCP)` `[ ] Offline Android Hotspot` | **Active LAN URL:** `http://______________:3000`

| # | Area | Verification Step | Expected Result | Pass / Fail | Notes |
| --- | --- | --- | --- | --- | --- |
| **1** | **Offline App Launch** | Disconnect MacBook from internet. Launch `/Applications/SnappyStrip.app`. | App opens cleanly without internet errors, hangs, or missing assets. | `[ ] Pass` `[ ] Fail` | |
| **2** | **Permissions & Firewall** | Open `Cmd+,` → **LAN & Connectivity** → **Run Health Check**. | Both **Loopback Health** and **LAN Health (`/api/health`)** show `Reachable` (`HTTP 200`, `SQLite: wal`). | `[ ] Pass` `[ ] Fail` | |
| **3** | **Visual Parity (All Routes)** | Navigate across Landing (`/`), `/options`, `/modes`, `/create`, `/photobooth`, `/edit-minimalist`, `/edit-premade`, `/custom`, `/collection`, `/download`, `/qr`. | Layouts, fonts, images, stickers, and overlays render offline with zero broken assets or external network stalls. | `[ ] Pass` `[ ] Fail` | |
| **4** | **Wi-Fi Join QR Placard** | `Cmd+,` → **Wi-Fi QR Placard** → enter offline SSID & password → **Save & Preview** → **Print Wi-Fi Placard…**. | QR preview renders (`WIFI:T:...`), macOS Print Dialog opens, and printed placard scans cleanly on phones. | `[ ] Pass` `[ ] Fail` | |
| **5** | **Standard 3 Capture + MP4** | Capture a **Standard 3** session via webcam, apply filter/frame, proceed to `/download`. | Countdown, capture, strip render, and MP4 video render all succeed offline. | `[ ] Pass` `[ ] Fail` | |
| **6** | **Standard 4 Capture + MP4** | Capture a **Standard 4** session via webcam, customize strip, proceed to `/download`. | 4-shot capture, strip render, and MP4 video render succeed offline. | `[ ] Pass` `[ ] Fail` | |
| **7** | **IG Story Capture + MP4** | Capture an **IG Story** session via webcam, customize strip, proceed to `/download`. | Vertical `1080×1920` strip and MP4 video render succeed offline. | `[ ] Pass` `[ ] Fail` | |
| **8** | **SELPHY Print — `4R`** | Load `KP-108IN` (`4R`). Print **Standard 3**, **Standard 4**, and **IG Story** using preset **`SnappyStrip 4R`** (Borderless, 100%). | Strips print cleanly on `100 × 148 mm` with calibrated safe margins and zero clipping/scaling distortion. | `[ ] Pass` `[ ] Fail` | |
| **9** | **SELPHY Print — `Photo L`** | Load `KL-36IP` (`Photo L`). Print test sheet using preset **`SnappyStrip Photo L`** (Borderless, 100%). | Sheet prints cleanly on `89 × 119 mm` centered without border clipping. | `[ ] Pass` `[ ] Fail` | |
| **10** | **iPhone Safari Offline QR & Download** | On an **iPhone** (Cellular/5G active or off), scan Wi-Fi QR Placard, then scan booth photo QR (`/d/<token>`). Download both **Picture** and **Video**. | iPhone stays on booth Wi-Fi without captive-portal drop; Safari opens `/d/<token>` and saves both JPEG & MP4. | `[ ] Pass` `[ ] Fail` | |
| **11** | **Android Chrome Offline QR & Download** | On an **Android phone**, scan Wi-Fi QR Placard, then scan booth photo QR (`/d/<token>`). Download both **Picture** and **Video**. | Android stays connected to booth Wi-Fi; Chrome opens `/d/<token>` and saves both JPEG & MP4. | `[ ] Pass` `[ ] Fail` | |
| **12** | **Saved Collection & Custom Overlays Persistence** | Create & save a strip with a **custom overlay** to `/collection` while offline. Quit (`Cmd+Q`) and relaunch `SnappyStrip.app`. | Saved strips and custom overlay images remain intact in `/collection` after restart; zero orphaned Node processes after quit. | `[ ] Pass` `[ ] Fail` | |
| **13** | **Event Auto-Backup Verification** | Open `Cmd+,` → **Event Auto-Backup** → **Open Today's Folder in Finder**. (Also test **Choose Folder…** with external USB SSD if used.) | `~/Pictures/SnappyStrip/<YYYY-MM-DD>/` (or SSD folder) contains deduplicated `photo` (`.jpg`/`.png`) and `video` (`.mp4`) files matching session count. | `[ ] Pass` `[ ] Fail` | |
| **14** | **Kiosk Mode Workflow** | Press `Ctrl+Cmd+K` to enter Kiosk Mode, press `Cmd+,` to open Booth Settings above Kiosk, then `Ctrl+Cmd+K` to exit. | Main window locks fullscreen; Booth Settings opens on top; exit returns cleanly to windowed mode. | `[ ] Pass` `[ ] Fail` | |
| **15** | **Offline Email Queue → Post-Event Flush** | While offline, submit guest email(s) on `/download`. Verify `Queued` in `Cmd+,` → **Email Outbox & SMTP**. Reconnect MacBook to internet (and click **Flush / Retry Now** if needed). | Emails queue offline without error, flush automatically upon internet return, and arrive in inbox with both **JPEG strip** (`snappystrip.jpg`) and **MP4 video** (`snappystrip-video.mp4`) attached. | `[ ] Pass` `[ ] Fail` | |

**QA Sign-Off:**  
- **Status:** `[ ] APPROVED FOR EVENT DEPLOYMENT`  `[ ] BLOCKED (See Notes)`  
- **Signed:** `__________________________`  **Timestamp:** `__________________`
