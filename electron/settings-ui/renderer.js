(() => {
    "use strict";

    const bridge = window.snappystripSettings;
    if (!bridge) {
        return;
    }

    const SECTION_META = {
        lan: {
            title: "Live LAN & Connectivity",
            subtitle: "Monitor guest download network address, interface routing, and server health.",
        },
        wifi: {
            title: "Wi-Fi Join QR Placard",
            subtitle: "Generate and print a scannable booth Wi-Fi card for guests.",
        },
        email: {
            title: "Email Outbox & SMTP",
            subtitle: "Inspect queued offline emails and configure SMTP credentials in macOS Keychain.",
        },
        backup: {
            title: "Event Auto-Backup",
            subtitle: "Configure automatic local or external-drive archival for captured photos and videos.",
        },
        kiosk: {
            title: "Display & Kiosk Mode",
            subtitle: "Toggle fullscreen kiosk mode for guest booth operation.",
        },
    };

    const navButtons = Array.from(document.querySelectorAll(".nav-item"));
    const sectionPanels = {
        lan: document.getElementById("section-lan"),
        wifi: document.getElementById("section-wifi"),
        email: document.getElementById("section-email"),
        backup: document.getElementById("section-backup"),
        kiosk: document.getElementById("section-kiosk"),
    };

    const el = {
        appVersionLabel: document.getElementById("app-version-label"),
        activeSectionTitle: document.getElementById("active-section-title"),
        activeSectionSubtitle: document.getElementById("active-section-subtitle"),
        toastBanner: document.getElementById("toast-banner"),

        headerOnlinePill: document.getElementById("header-online-pill"),
        headerKioskPill: document.getElementById("header-kiosk-pill"),
        headerLanUrl: document.getElementById("header-lan-url"),

        navLanMeta: document.getElementById("nav-lan-meta"),
        navWifiMeta: document.getElementById("nav-wifi-meta"),
        navEmailMeta: document.getElementById("nav-email-meta"),
        navBackupMeta: document.getElementById("nav-backup-meta"),
        navKioskMeta: document.getElementById("nav-kiosk-meta"),

        lanActiveUrl: document.getElementById("lan-active-url"),
        lanCopyBtn: document.getElementById("lan-copy-btn"),
        lanRefreshBtn: document.getElementById("lan-refresh-btn"),
        lanActiveIface: document.getElementById("lan-active-iface"),
        lanServerPort: document.getElementById("lan-server-port"),
        lanOnlineState: document.getElementById("lan-online-state"),
        lanInterfaceSelect: document.getElementById("lan-interface-select"),
        lanInterfacesList: document.getElementById("lan-interfaces-list"),
        connectivityCheckBtn: document.getElementById("connectivity-check-btn"),
        connectivityResults: document.getElementById("connectivity-results"),

        wifiForm: document.getElementById("wifi-form"),
        wifiSsid: document.getElementById("wifi-ssid"),
        wifiSecurity: document.getElementById("wifi-security"),
        wifiPassword: document.getElementById("wifi-password"),
        wifiTogglePassBtn: document.getElementById("wifi-toggle-pass-btn"),
        wifiHidden: document.getElementById("wifi-hidden"),
        wifiShowPassword: document.getElementById("wifi-show-password"),
        wifiTitle: document.getElementById("wifi-title"),
        wifiSubtitle: document.getElementById("wifi-subtitle"),
        wifiSaveBtn: document.getElementById("wifi-save-btn"),
        wifiPrintBtn: document.getElementById("wifi-print-btn"),
        wifiQrImage: document.getElementById("wifi-qr-image"),
        wifiQrPlaceholder: document.getElementById("wifi-qr-placeholder"),
        wifiPayloadPreview: document.getElementById("wifi-payload-preview"),

        outboxRefreshBtn: document.getElementById("outbox-refresh-btn"),
        outboxFlushBtn: document.getElementById("outbox-flush-btn"),
        outboxQueuedCount: document.getElementById("outbox-queued-count"),
        outboxSentCount: document.getElementById("outbox-sent-count"),
        outboxFailedCount: document.getElementById("outbox-failed-count"),
        outboxTotalCount: document.getElementById("outbox-total-count"),
        outboxJobsList: document.getElementById("outbox-jobs-list"),

        smtpStatusSubtitle: document.getElementById("smtp-status-subtitle"),
        smtpSourcePill: document.getElementById("smtp-source-pill"),
        smtpForm: document.getElementById("smtp-form"),
        smtpHost: document.getElementById("smtp-host"),
        smtpPort: document.getElementById("smtp-port"),
        smtpUser: document.getElementById("smtp-user"),
        smtpPass: document.getElementById("smtp-pass"),
        smtpFrom: document.getElementById("smtp-from"),
        smtpSecure: document.getElementById("smtp-secure"),
        smtpRejectUnauth: document.getElementById("smtp-reject-unauth"),
        smtpSaveBtn: document.getElementById("smtp-save-btn"),
        smtpTestBtn: document.getElementById("smtp-test-btn"),
        smtpClearBtn: document.getElementById("smtp-clear-btn"),

        backupEnabledToggle: document.getElementById("backup-enabled-toggle"),
        backupEnabledText: document.getElementById("backup-enabled-text"),
        backupFolderPath: document.getElementById("backup-folder-path"),
        backupPickBtn: document.getElementById("backup-pick-btn"),
        backupResetBtn: document.getElementById("backup-reset-btn"),
        backupOpenTodayBtn: document.getElementById("backup-open-today-btn"),
        backupTodayPhotos: document.getElementById("backup-today-photos"),
        backupTodayVideos: document.getElementById("backup-today-videos"),
        backupTotalFiles: document.getElementById("backup-total-files"),
        backupLastAt: document.getElementById("backup-last-at"),
        backupLastError: document.getElementById("backup-last-error"),

        kioskStatusBadge: document.getElementById("kiosk-status-badge"),
        kioskToggleBtn: document.getElementById("kiosk-toggle-btn"),
    };

    let toastTimer = null;
    let currentNetwork = null;

    function showToast(message, kind = "info") {
        if (!el.toastBanner) return;
        el.toastBanner.textContent = message;
        el.toastBanner.className = "toast";
        if (kind === "error") {
            el.toastBanner.classList.add("toast-error");
        } else if (kind === "success") {
            el.toastBanner.classList.add("toast-success");
        }
        el.toastBanner.classList.remove("hidden");
        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        toastTimer = setTimeout(() => {
            el.toastBanner.classList.add("hidden");
        }, 3800);
    }

    function formatShortTime(iso) {
        if (!iso) return "Never";
        const parsed = new Date(iso);
        if (Number.isNaN(parsed.getTime())) return iso;
        return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }

    function switchSection(sectionKey) {
        for (const btn of navButtons) {
            btn.classList.toggle("active", btn.dataset.section === sectionKey);
        }
        for (const [key, panel] of Object.entries(sectionPanels)) {
            if (panel) {
                panel.classList.toggle("active", key === sectionKey);
            }
        }
        const meta = SECTION_META[sectionKey];
        if (meta) {
            el.activeSectionTitle.textContent = meta.title;
            el.activeSectionSubtitle.textContent = meta.subtitle;
        }
    }

    for (const btn of navButtons) {
        btn.addEventListener("click", () => {
            if (btn.dataset.section) {
                switchSection(btn.dataset.section);
            }
        });
    }

    function makeListRow(title, subtitle, badgeText, badgeKind = "neutral") {
        const row = document.createElement("div");
        row.className = "list-row";

        const main = document.createElement("div");
        main.className = "list-row-main";

        const titleEl = document.createElement("span");
        titleEl.className = "list-row-title";
        titleEl.textContent = title;

        const subEl = document.createElement("span");
        subEl.className = "list-row-sub";
        subEl.textContent = subtitle;

        main.appendChild(titleEl);
        main.appendChild(subEl);
        row.appendChild(main);

        if (badgeText) {
            const pill = document.createElement("span");
            pill.className = `pill pill-${badgeKind}`;
            pill.textContent = badgeText;
            row.appendChild(pill);
        }

        return row;
    }

    function renderNetworkState(state) {
        currentNetwork = state;
        const lanUrl = state.lanBaseUrl || `http://127.0.0.1:${state.port}`;
        el.lanActiveUrl.textContent = state.lanBaseUrl || "No active LAN IP detected";
        el.lanCopyBtn.disabled = !state.lanBaseUrl;
        el.lanActiveIface.textContent = state.interfaceName
            ? `${state.interfaceName} (${state.kind || "other"})`
            : "None";
        el.lanServerPort.textContent = String(state.port);
        el.lanOnlineState.textContent = state.online ? "Online" : "Offline";

        el.headerLanUrl.textContent = lanUrl;
        el.headerOnlinePill.textContent = state.online ? "Online" : "Offline";
        el.headerOnlinePill.className = `pill ${state.online ? "pill-success" : "pill-warn"}`;
        el.navLanMeta.textContent = state.lanIp ? `${state.lanIp}:${state.port}` : "Loopback only";

        // Rebuild interface select options safely via DOM nodes.
        const options = [];
        const autoOpt = document.createElement("option");
        autoOpt.value = "auto";
        autoOpt.textContent = "Auto (Recommended)";
        options.push(autoOpt);

        for (const iface of state.interfaces || []) {
            const opt = document.createElement("option");
            opt.value = iface.interfaceName;
            opt.textContent = `${iface.interfaceName} — ${iface.address} (${iface.kind})`;
            options.push(opt);
        }
        el.lanInterfaceSelect.replaceChildren(...options);
        el.lanInterfaceSelect.value = state.preferredInterface || "auto";

        if (!state.interfaces || state.interfaces.length === 0) {
            const emptyMsg = document.createElement("p");
            emptyMsg.className = "muted-small";
            emptyMsg.textContent = "No active IPv4 LAN interfaces found.";
            el.lanInterfacesList.replaceChildren(emptyMsg);
        } else {
            const rows = state.interfaces.map((iface) =>
                makeListRow(
                    `${iface.interfaceName} (${iface.address})`,
                    `Type: ${iface.kind} · Score: ${iface.score}`,
                    iface.interfaceName === state.interfaceName ? "Active" : iface.kind,
                    iface.interfaceName === state.interfaceName ? "success" : "neutral",
                ),
            );
            el.lanInterfacesList.replaceChildren(...rows);
        }
    }

    function renderConnectivityCheck(result) {
        const nodes = [];

        const makeEndpointRow = (label, item) => {
            if (!item) {
                return makeListRow(label, "No LAN IPv4 address currently available", "Skipped", "warn");
            }
            const subtitle = item.ok
                ? `${item.url} · HTTP ${item.status} · ${item.latencyMs}ms · SQLite: ${item.journalMode || "unknown"}`
                : `${item.url} · ${item.error || `HTTP ${item.status ?? "error"}`}`;
            return makeListRow(
                label,
                subtitle,
                item.ok ? "Reachable" : "Failed",
                item.ok ? "success" : "danger",
            );
        };

        nodes.push(makeEndpointRow("Loopback Health (/api/health)", result.loopback));
        nodes.push(makeEndpointRow("LAN Health (/api/health)", result.lan));

        if (result.firewallHint) {
            const hint = document.createElement("div");
            hint.className = "warn-box";
            hint.textContent = result.firewallHint;
            nodes.push(hint);
        }

        el.connectivityResults.replaceChildren(...nodes);
    }

    function syncWifiSecurityInputs() {
        const isOpen = el.wifiSecurity.value === "nopass";
        el.wifiPassword.disabled = isOpen;
        el.wifiTogglePassBtn.disabled = isOpen;
        el.wifiShowPassword.disabled = isOpen;
        if (isOpen) {
            el.wifiPassword.value = "";
        }
    }

    function renderWifiPlacard(data) {
        if (!data) {
            el.navWifiMeta.textContent = "Not configured";
            el.wifiQrImage.classList.add("hidden");
            el.wifiQrPlaceholder.classList.remove("hidden");
            el.wifiPayloadPreview.textContent = "Not generated yet";
            return;
        }

        el.wifiSsid.value = data.ssid || "";
        el.wifiSecurity.value = data.security || "WPA";
        el.wifiPassword.value = data.password || "";
        el.wifiHidden.checked = Boolean(data.hidden);
        el.wifiShowPassword.checked = data.showPassword !== false;
        el.wifiTitle.value = data.title || "Join Booth Wi-Fi";
        el.wifiSubtitle.value = data.subtitle || "";
        syncWifiSecurityInputs();

        el.navWifiMeta.textContent = data.ssid || "Configured";
        if (data.qrDataUrl) {
            el.wifiQrImage.src = data.qrDataUrl;
            el.wifiQrImage.classList.remove("hidden");
            el.wifiQrPlaceholder.classList.add("hidden");
        }
        el.wifiPayloadPreview.textContent = data.payload || "";
    }

    function renderSmtpSummary(smtp, options = {}) {
        if (!smtp) return;
        const hydrateForm = options.hydrateForm !== false;

        el.smtpSourcePill.textContent = smtp.configured
            ? `Source: ${smtp.source}`
            : "Not Configured";
        el.smtpSourcePill.className = `pill ${smtp.configured ? "pill-success" : "pill-warn"}`;

        if (!smtp.keychainAvailable) {
            el.smtpStatusSubtitle.textContent =
                "macOS Keychain (safeStorage) is currently unavailable. Saving credentials is disabled.";
        } else if (smtp.configured && smtp.source === "keychain") {
            el.smtpStatusSubtitle.textContent =
                `Password stored encrypted in macOS Keychain${smtp.updatedAt ? ` (updated ${formatShortTime(smtp.updatedAt)})` : ""}.`;
        } else {
            el.smtpStatusSubtitle.textContent =
                "Passwords are encrypted using Electron safeStorage / macOS Keychain.";
        }

        if (hydrateForm) {
            if (smtp.host) el.smtpHost.value = smtp.host;
            if (smtp.port) el.smtpPort.value = String(smtp.port);
            if (smtp.user) el.smtpUser.value = smtp.user;
            if (smtp.from) el.smtpFrom.value = smtp.from;
            el.smtpSecure.checked = Boolean(smtp.secure);
            el.smtpRejectUnauth.checked = smtp.rejectUnauthorized !== false;
            el.smtpPass.value = "";
        }

        el.smtpPass.placeholder = smtp.hasCredentials
            ? "Stored in Keychain (leave blank to keep)"
            : "Enter SMTP app password";
    }

    function renderOutboxStatus(outbox, options = {}) {
        if (!outbox) return;
        const summary = outbox.summary || { queued: 0, sending: 0, sent: 0, failed: 0, total: 0 };
        const activeQueued = (Number(summary.queued) || 0) + (Number(summary.sending) || 0);
        el.outboxQueuedCount.textContent = String(activeQueued);
        el.outboxSentCount.textContent = String(summary.sent);
        el.outboxFailedCount.textContent = String(summary.failed);
        el.outboxTotalCount.textContent = String(summary.total);
        el.navEmailMeta.textContent = `${activeQueued} queued · ${summary.failed} failed`;

        renderSmtpSummary(outbox.smtp, { hydrateForm: Boolean(options.hydrateForm) });

        const jobs = outbox.jobs || [];
        if (jobs.length === 0) {
            const empty = document.createElement("p");
            empty.className = "muted-small";
            empty.textContent = "No recent email jobs in outbox.";
            el.outboxJobsList.replaceChildren(empty);
            return;
        }

        const rows = jobs.slice(0, 12).map((job) => {
            const badgeKind = job.status === "sent"
                ? "success"
                : job.status === "failed"
                    ? "danger"
                    : "warn";
            const details = [
                `Attempts: ${job.attemptCount}`,
                job.errorMessage ? `Error: ${job.errorMessage}` : null,
                job.sentAt ? `Sent: ${formatShortTime(job.sentAt)}` : null,
            ].filter(Boolean).join(" · ");
            return makeListRow(job.recipientEmail, details, job.status, badgeKind);
        });
        el.outboxJobsList.replaceChildren(...rows);
    }

    function renderBackupStatus(backup) {
        if (!backup) return;
        const enabled = Boolean(backup.settings?.enabled);
        el.backupEnabledToggle.checked = enabled;
        el.backupEnabledText.textContent = enabled ? "Enabled" : "Paused";
        el.backupFolderPath.textContent = backup.settings?.destinationDir || "—";
        el.backupTodayPhotos.textContent = String(backup.today?.photos ?? 0);
        el.backupTodayVideos.textContent = String(backup.today?.videos ?? 0);
        el.backupTotalFiles.textContent = String(backup.total?.totalFiles ?? 0);
        el.backupLastAt.textContent = formatShortTime(backup.lastBackupAt);
        el.navBackupMeta.textContent = enabled
            ? `${backup.today?.totalFiles ?? 0} today`
            : "Paused";

        if (backup.lastError?.message) {
            el.backupLastError.textContent =
                `Last backup error (${formatShortTime(backup.lastError.occurredAt)}): ${backup.lastError.message}`;
            el.backupLastError.classList.remove("hidden");
        } else {
            el.backupLastError.classList.add("hidden");
        }
    }

    function renderKioskState(kiosk) {
        if (!kiosk) return;
        const active = Boolean(kiosk.kioskMode);
        el.kioskStatusBadge.textContent = active ? "Kiosk Active" : "Windowed";
        el.kioskStatusBadge.className = `pill ${active ? "pill-success" : "pill-neutral"}`;
        el.kioskToggleBtn.textContent = active ? "Exit Kiosk Mode" : "Enter Kiosk Mode";

        el.headerKioskPill.textContent = active ? "Kiosk" : "Windowed";
        el.headerKioskPill.className = `pill ${active ? "pill-success" : "pill-neutral"}`;
        el.navKioskMeta.textContent = active ? "Kiosk active" : "Windowed";
    }

    function collectWifiInput() {
        return {
            ssid: el.wifiSsid.value,
            password: el.wifiPassword.value,
            security: el.wifiSecurity.value,
            hidden: el.wifiHidden.checked,
            showPassword: el.wifiShowPassword.checked,
            title: el.wifiTitle.value,
            subtitle: el.wifiSubtitle.value,
        };
    }

    function collectSmtpInput() {
        return {
            host: el.smtpHost.value.trim(),
            port: Number(el.smtpPort.value) || 587,
            secure: el.smtpSecure.checked,
            user: el.smtpUser.value.trim(),
            pass: el.smtpPass.value,
            from: el.smtpFrom.value.trim(),
            rejectUnauthorized: el.smtpRejectUnauth.checked,
        };
    }

    async function loadInitialState() {
        const res = await bridge.getState();
        if (!res.ok) {
            showToast(res.error || "Failed to load Booth Settings.", "error");
            return;
        }
        const state = res.data;
        if (state.runtime) {
            el.appVersionLabel.textContent =
                `SnappyStrip v${state.runtime.appVersion} (${state.runtime.platform})`;
        }
        if (state.network) renderNetworkState(state.network);
        renderWifiPlacard(state.wifi);
        renderOutboxStatus(state.outbox, { hydrateForm: true });
        renderBackupStatus(state.backup);
        renderKioskState(state.kiosk);
    }

    // Event bindings
    el.lanRefreshBtn.addEventListener("click", async () => {
        el.lanRefreshBtn.disabled = true;
        try {
            const res = await bridge.refreshNetwork();
            if (res.ok) {
                renderNetworkState(res.data);
                showToast("Network state refreshed.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.lanRefreshBtn.disabled = false;
        }
    });

    el.lanCopyBtn.addEventListener("click", async () => {
        const url = currentNetwork?.lanBaseUrl;
        if (!url) return;
        const res = await bridge.copyText(url);
        if (res.ok) {
            showToast("Copied LAN URL to clipboard.", "success");
        } else {
            showToast(res.error || "Could not copy URL to clipboard.", "error");
        }
    });

    el.lanInterfaceSelect.addEventListener("change", async () => {
        const value = el.lanInterfaceSelect.value === "auto" ? null : el.lanInterfaceSelect.value;
        el.lanInterfaceSelect.disabled = true;
        try {
            const res = await bridge.setPreferredLanInterface(value);
            if (res.ok) {
                renderNetworkState(res.data);
                showToast("Preferred network interface updated.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.lanInterfaceSelect.disabled = false;
        }
    });

    el.connectivityCheckBtn.addEventListener("click", async () => {
        el.connectivityCheckBtn.disabled = true;
        try {
            const res = await bridge.checkConnectivity();
            if (res.ok) {
                renderConnectivityCheck(res.data);
                showToast("Connectivity check finished.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.connectivityCheckBtn.disabled = false;
        }
    });

    el.wifiSecurity.addEventListener("change", syncWifiSecurityInputs);

    el.wifiTogglePassBtn.addEventListener("click", () => {
        const show = el.wifiPassword.type === "password";
        el.wifiPassword.type = show ? "text" : "password";
        el.wifiTogglePassBtn.textContent = show ? "Hide" : "Show";
    });

    el.wifiForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        el.wifiSaveBtn.disabled = true;
        try {
            const res = await bridge.saveWifiPlacard(collectWifiInput());
            if (res.ok) {
                renderWifiPlacard(res.data);
                showToast("Wi-Fi placard saved and preview updated.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.wifiSaveBtn.disabled = false;
        }
    });

    el.wifiPrintBtn.addEventListener("click", async () => {
        el.wifiPrintBtn.disabled = true;
        try {
            const res = await bridge.printWifiPlacard(collectWifiInput());
            if (res.ok) {
                if (res.data.placard) {
                    renderWifiPlacard(res.data.placard);
                }
                showToast(
                    res.data.printed ? "Wi-Fi placard sent to printer." : "Print dialog closed.",
                    "success",
                );
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.wifiPrintBtn.disabled = false;
        }
    });

    el.outboxRefreshBtn.addEventListener("click", async () => {
        el.outboxRefreshBtn.disabled = true;
        try {
            const res = await bridge.getOutboxStatus();
            if (res.ok) {
                renderOutboxStatus(res.data, { hydrateForm: false });
                showToast("Outbox refreshed.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.outboxRefreshBtn.disabled = false;
        }
    });

    el.outboxFlushBtn.addEventListener("click", async () => {
        el.outboxFlushBtn.disabled = true;
        try {
            const res = await bridge.flushOutbox(true);
            if (res.ok) {
                showToast("Outbox flush triggered.", "success");
                const refreshed = await bridge.getOutboxStatus();
                if (refreshed.ok) {
                    renderOutboxStatus(refreshed.data, { hydrateForm: false });
                }
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.outboxFlushBtn.disabled = false;
        }
    });

    el.smtpForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        el.smtpSaveBtn.disabled = true;
        try {
            const res = await bridge.saveSmtpConfig(collectSmtpInput());
            if (res.ok) {
                renderSmtpSummary(res.data, { hydrateForm: true });
                showToast("SMTP credentials saved to macOS Keychain.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.smtpSaveBtn.disabled = false;
        }
    });

    el.smtpTestBtn.addEventListener("click", async () => {
        el.smtpTestBtn.disabled = true;
        try {
            const res = await bridge.testSmtpConfig(collectSmtpInput());
            if (res.ok) {
                showToast(res.data.message || "SMTP connection verified.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.smtpTestBtn.disabled = false;
        }
    });

    el.smtpClearBtn.addEventListener("click", async () => {
        el.smtpClearBtn.disabled = true;
        try {
            const res = await bridge.clearSmtpConfig();
            if (res.ok) {
                el.smtpHost.value = "";
                el.smtpPort.value = "587";
                el.smtpUser.value = "";
                el.smtpPass.value = "";
                el.smtpFrom.value = "";
                el.smtpSecure.checked = false;
                el.smtpRejectUnauth.checked = true;
                renderSmtpSummary(res.data, { hydrateForm: true });
                showToast("SMTP credentials cleared.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.smtpClearBtn.disabled = false;
        }
    });

    el.backupEnabledToggle.addEventListener("change", async () => {
        el.backupEnabledToggle.disabled = true;
        try {
            const res = await bridge.setBackupEnabled(el.backupEnabledToggle.checked);
            if (res.ok) {
                renderBackupStatus(res.data);
                showToast(
                    res.data.settings.enabled ? "Auto-backup enabled." : "Auto-backup paused.",
                    "success",
                );
            } else {
                el.backupEnabledToggle.checked = !el.backupEnabledToggle.checked;
                showToast(res.error, "error");
            }
        } finally {
            el.backupEnabledToggle.disabled = false;
        }
    });

    el.backupPickBtn.addEventListener("click", async () => {
        el.backupPickBtn.disabled = true;
        try {
            const res = await bridge.pickBackupFolder();
            if (res.ok) {
                renderBackupStatus(res.data.status);
                if (!res.data.canceled) {
                    showToast("Backup folder updated.", "success");
                }
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.backupPickBtn.disabled = false;
        }
    });

    el.backupResetBtn.addEventListener("click", async () => {
        el.backupResetBtn.disabled = true;
        try {
            const res = await bridge.resetBackupFolder();
            if (res.ok) {
                renderBackupStatus(res.data);
                showToast("Backup folder reset to default.", "success");
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.backupResetBtn.disabled = false;
        }
    });

    el.backupOpenTodayBtn.addEventListener("click", async () => {
        el.backupOpenTodayBtn.disabled = true;
        try {
            const res = await bridge.openTodayBackupFolder();
            if (!res.ok) {
                showToast(res.error, "error");
            }
        } finally {
            el.backupOpenTodayBtn.disabled = false;
        }
    });

    el.kioskToggleBtn.addEventListener("click", async () => {
        el.kioskToggleBtn.disabled = true;
        try {
            const res = await bridge.toggleKioskMode();
            if (res.ok) {
                renderKioskState(res.data);
                showToast(
                    res.data.kioskMode ? "Entered Kiosk Mode." : "Exited Kiosk Mode.",
                    "success",
                );
            } else {
                showToast(res.error, "error");
            }
        } finally {
            el.kioskToggleBtn.disabled = false;
        }
    });

    bridge.onNetworkChanged((state) => {
        renderNetworkState(state);
    });

    bridge.onKioskChanged((state) => {
        renderKioskState(state);
    });

    void loadInitialState();
})();
