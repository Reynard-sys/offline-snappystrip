import assert from "node:assert/strict";
import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { NextRequest } from "next/server";

import { POST as postUploadUrl } from "@/app/api/media/upload-url/route";
import { PUT as putUploadAsset } from "@/app/api/media/upload/[assetId]/route";
import { POST as postMultipartUpload } from "@/app/api/media/upload/route";
import { POST as postDownloadLinks } from "@/app/api/download-links/route";
import { GET as getDownloadMedia, HEAD as headDownloadMedia } from "@/app/d/[token]/media/route";
import { GET as getDownloadFile, HEAD as headDownloadFile } from "@/app/d/[token]/file/route";
import {
    consumeDownloadToken,
    getDownloadFilename,
    resolveDownloadToken,
} from "@/lib/backend/download-link";
import { createSignedMediaUploadToken, hashDownloadToken } from "@/lib/backend/tokens";
import {
    closeLocalDatabase,
    createDownloadLink,
    createLocalMediaResponse,
    createMediaAsset,
    detectLocalLanIpv4,
    getDownloadLinkByTokenHash,
    getLocalLanBaseUrl,
    getMediaAssetById,
    isPrivateLanIpv4,
    isUsableLanIpv4,
    isValidIpv4,
    NoLocalLanNetworkError,
    parseByteRangeHeader,
    readMediaFile,
    resolveLocalServerPort,
    statMediaFile,
    updateMediaAsset,
    waitForPendingEventBackups,
    writeMediaFile,
} from "@/lib/local";
import { createCombinedQrDownloadUrl, getEarliestQrExpiration } from "@/lib/qr-download-link";

const CLOUD_ENV_KEYS = [
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_TEMP",
    "R2_BUCKET_COLLECTION",
    "DOWNLOAD_TOKEN_SECRET",
    "STRIP_CONFIG_ENCRYPTION_SECRET",
    "EMAIL_HASH_SECRET",
    "SNAPPYSTRIP_LAN_IP",
    "LAN_IP",
    "PORT",
] as const;

async function withIsolatedOfflineEnv(
    fn: (ctx: { rootDir: string }) => Promise<void>,
): Promise<void> {
    const savedEnv: Record<string, string | undefined> = {};

    for (const key of [...CLOUD_ENV_KEYS, "SNAPPYSTRIP_DATA_DIR", "SNAPPYSTRIP_DB_PATH", "SNAPPYSTRIP_EVENT_BACKUP_DIR"]) {
        savedEnv[key] = process.env[key];
    }

    const rootDir = await fsp.mkdtemp(path.join(os.tmpdir(), "snappystrip-qr-test-"));

    try {
        for (const key of CLOUD_ENV_KEYS) {
            delete process.env[key];
        }
        delete process.env.SNAPPYSTRIP_DB_PATH;
        process.env.SNAPPYSTRIP_DATA_DIR = rootDir;
        process.env.SNAPPYSTRIP_EVENT_BACKUP_DIR = path.join(rootDir, "event-backup");
        process.env.SNAPPYSTRIP_LAN_IP = "192.168.50.25";
        closeLocalDatabase();

        await fn({ rootDir });
    } finally {
        await waitForPendingEventBackups();
        closeLocalDatabase();

        for (const [key, value] of Object.entries(savedEnv)) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }

        await fsp.rm(rootDir, { recursive: true, force: true });
    }
}

function makeFakeJpeg(label: string, size = 1024): Buffer {
    const header = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const footer = Buffer.from([0xff, 0xd9]);
    const payload = Buffer.alloc(Math.max(16, size - header.length - footer.length), 0x41);
    Buffer.from(label).copy(payload, 0);
    return Buffer.concat([header, payload, footer]);
}

function makeFakeMp4(size = 64 * 1024): Buffer {
    const buf = Buffer.alloc(size);
    // Minimal ftyp box signature at byte 0..19 so it looks like MP4 bytes.
    Buffer.from([
        0x00, 0x00, 0x00, 0x14,
        0x66, 0x74, 0x79, 0x70, // ftyp
        0x69, 0x73, 0x6f, 0x6d, // isom
        0x00, 0x00, 0x02, 0x00,
        0x69, 0x73, 0x6f, 0x6d,
    ]).copy(buf, 0);

    for (let i = 20; i < size; i += 1) {
        buf[i] = (i * 31 + 17) & 0xff;
    }

    return buf;
}

function extractCookieHeader(response: Response): string {
    const setCookies = response.headers.getSetCookie?.() ?? [];
    return setCookies
        .map((cookie) => cookie.split(";")[0]?.trim())
        .filter(Boolean)
        .join("; ");
}

test("LAN IPv4 detection prioritizes active macOS Wi-Fi (en0) and rejects loopback/VPN/link-local/.local", () => {
    assert.equal(isValidIpv4("192.168.1.42"), true);
    assert.equal(isValidIpv4("01.2.3.4"), false);
    assert.equal(isValidIpv4("macbook.local"), false);
    assert.equal(isPrivateLanIpv4("192.168.0.5"), true);
    assert.equal(isPrivateLanIpv4("10.0.1.9"), true);
    assert.equal(isPrivateLanIpv4("172.20.10.2"), true);
    assert.equal(isPrivateLanIpv4("172.32.0.1"), false);
    assert.equal(isUsableLanIpv4("127.0.0.1"), false);
    assert.equal(isUsableLanIpv4("169.254.12.34"), false);
    assert.equal(isUsableLanIpv4("192.168.254.115"), true);

    const mockInterfaces = {
        lo0: [{ address: "127.0.0.1", netmask: "255.0.0.0", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: true, cidr: "127.0.0.1/8" }],
        utun0: [{ address: "10.8.0.2", netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: false, cidr: "10.8.0.2/24" }],
        awdl0: [{ address: "169.254.10.20", netmask: "255.255.0.0", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: false, cidr: "169.254.10.20/16" }],
        bridge100: [{ address: "192.168.2.1", netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: false, cidr: "192.168.2.1/24" }],
        en1: [{ address: "10.0.0.20", netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: false, cidr: "10.0.0.20/24" }],
        en0: [{ address: "192.168.1.88", netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: false, cidr: "192.168.1.88/24" }],
    };

    assert.equal(
        detectLocalLanIpv4({ env: {}, interfaces: mockInterfaces }),
        "192.168.1.88",
    );

    // en0 on iPhone hotspot (172.20.10.x) still beats en1 (192.168.x.x) because all RFC1918 share the same tier.
    assert.equal(
        detectLocalLanIpv4({
            env: {},
            interfaces: {
                en1: [{ address: "192.168.1.50", netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: false, cidr: "192.168.1.50/24" }],
                en0: [{ address: "172.20.10.3", netmask: "255.255.255.240", family: "IPv4" as const, mac: "00:00:00:00:00:00", internal: false, cidr: "172.20.10.3/28" }],
            },
        }),
        "172.20.10.3",
    );

    // Request arriving on Ethernet IP prefers that active NIC.
    assert.equal(
        detectLocalLanIpv4({ env: {}, interfaces: mockInterfaces, preferredHost: "10.0.0.20:3000" }),
        "10.0.0.20",
    );

    // .local host header is NEVER used as hostname; resolves numeric IPv4 + port.
    const localHostnameReq = new NextRequest("http://macbook.local:4123/api/download-links", {
        headers: { host: "macbook.local:4123" },
    });
    assert.equal(
        getLocalLanBaseUrl(localHostnameReq, { env: { NEXT_PUBLIC_APP_URL: "https://www.snappystrip.app" }, interfaces: mockInterfaces }),
        "http://192.168.1.88:4123",
    );

    // Standard port 80 omits :80 cleanly.
    const port80Req = new NextRequest("http://localhost/api/download-links", {
        headers: { host: "localhost" },
    });
    assert.equal(resolveLocalServerPort(port80Req, {}), "80");
    assert.equal(
        getLocalLanBaseUrl(port80Req, { env: {}, interfaces: mockInterfaces }),
        "http://192.168.1.88",
    );

    // Explicit SNAPPYSTRIP_LAN_IP override works when valid IPv4, ignored if invalid/.local/loopback.
    assert.equal(
        detectLocalLanIpv4({ env: { SNAPPYSTRIP_LAN_IP: "172.20.10.5" }, interfaces: mockInterfaces }),
        "172.20.10.5",
    );
    assert.equal(
        detectLocalLanIpv4({ env: { SNAPPYSTRIP_LAN_IP: "127.0.0.1" }, interfaces: mockInterfaces }),
        "192.168.1.88",
    );

    // When no non-loopback LAN NIC is active, throws NoLocalLanNetworkError.
    assert.throws(
        () => getLocalLanBaseUrl(localHostnameReq, {
            env: {},
            interfaces: {
                lo0: mockInterfaces.lo0,
                utun0: mockInterfaces.utun0,
            },
        }),
        NoLocalLanNetworkError,
    );
});

test("HTTP byte-range parser covers RFC 9110 and iOS Safari video probes", () => {
    assert.deepEqual(parseByteRangeHeader(null, 1000), { kind: "none" });
    assert.deepEqual(parseByteRangeHeader("bytes=0-1", 1000), {
        kind: "range",
        range: { start: 0, end: 1 },
    });
    assert.deepEqual(parseByteRangeHeader("bytes=0-999999", 1000), {
        kind: "range",
        range: { start: 0, end: 999 },
    });
    assert.deepEqual(parseByteRangeHeader("bytes=500-", 1000), {
        kind: "range",
        range: { start: 500, end: 999 },
    });
    assert.deepEqual(parseByteRangeHeader("bytes=-128", 1000), {
        kind: "range",
        range: { start: 872, end: 999 },
    });
    assert.deepEqual(parseByteRangeHeader("bytes=-5000", 1000), {
        kind: "range",
        range: { start: 0, end: 999 },
    });
    assert.deepEqual(parseByteRangeHeader("bytes=1000-", 1000), { kind: "unsatisfiable" });
    assert.deepEqual(parseByteRangeHeader("bytes=500-200", 1000), { kind: "unsatisfiable" });
    assert.deepEqual(parseByteRangeHeader("bytes=-0", 1000), { kind: "unsatisfiable" });
    assert.deepEqual(parseByteRangeHeader("bytes=0-1", 0), { kind: "unsatisfiable" });
    assert.deepEqual(parseByteRangeHeader("bytes=0-1, 4-5", 1000), { kind: "ignore" });
    assert.deepEqual(parseByteRangeHeader("items=0-5", 1000), { kind: "ignore" });
});

test("Direct PUT upload, in-place replacement, and invalid PUT protection work offline", async () => {
    await withIsolatedOfflineEnv(async () => {
        const jpegV1 = makeFakeJpeg("PHOTO-V1", 4096);
        const jpegV2 = makeFakeJpeg("PHOTO-V2-EDITED", 5120);

        // 1. Prepare direct PUT upload
        const prepRes = await postUploadUrl(new NextRequest("http://localhost:3000/api/media/upload-url", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                mediaType: "final_image",
                mimeType: "image/jpeg",
                sizeBytes: jpegV1.length,
                source: "render",
            }),
        }));

        assert.equal(prepRes.status, 200);
        const prepData = await prepRes.json() as {
            assetId: string;
            assetSessionToken: string;
            uploadUrl: string;
            expiresAt: string;
        };
        assert.ok(prepData.assetId);
        assert.ok(prepData.assetSessionToken);
        assert.ok(prepData.uploadUrl.startsWith(`/api/media/upload/${prepData.assetId}?token=`));

        const cookieHeader = extractCookieHeader(prepRes);
        assert.ok(cookieHeader.includes("snapstrip_creator_session="), "creator session cookie must be set over HTTP");

        // Ensure cookie is NOT marked Secure for plain HTTP requests
        const rawSetCookie = prepRes.headers.getSetCookie?.().join(";") ?? "";
        assert.equal(/;\s*Secure\b/i.test(rawSetCookie), false);

        // 2. Reject PUT with invalid token
        const badPutRes = await putUploadAsset(
            new NextRequest(`http://localhost:3000/api/media/upload/${prepData.assetId}?token=bad-token`, {
                method: "PUT",
                headers: { "content-type": "image/jpeg" },
                body: new Uint8Array(jpegV1),
            }),
            { params: Promise.resolve({ assetId: prepData.assetId }) },
        );
        assert.equal(badPutRes.status, 401);

        // 3. Execute valid PUT upload
        const putRes = await putUploadAsset(
            new NextRequest(`http://localhost:3000${prepData.uploadUrl}`, {
                method: "PUT",
                headers: {
                    "content-type": "image/jpeg",
                    "content-length": String(jpegV1.length),
                },
                body: new Uint8Array(jpegV1),
            }),
            { params: Promise.resolve({ assetId: prepData.assetId }) },
        );
        assert.equal(putRes.status, 200);
        const putJson = await putRes.json() as { ok: boolean; sizeBytes: number };
        assert.equal(putJson.ok, true);
        assert.equal(putJson.sizeBytes, jpegV1.length);

        const assetRow = getMediaAssetById(prepData.assetId);
        assert.ok(assetRow);
        assert.equal(assetRow.bucket, "temp");
        assert.equal(assetRow.size_bytes, jpegV1.length);

        const storedV1 = await readMediaFile({ bucket: assetRow.bucket, objectKey: assetRow.object_key });
        assert.deepEqual(storedV1, jpegV1);

        // 4. Reject empty PUT without corrupting the existing valid file on disk
        const emptyPutToken = createSignedMediaUploadToken(prepData.assetId, 60);
        const emptyPutRes = await putUploadAsset(
            new NextRequest(`http://localhost:3000/api/media/upload/${prepData.assetId}?token=${emptyPutToken}`, {
                method: "PUT",
                headers: { "content-type": "image/jpeg" },
                body: new Uint8Array(0),
            }),
            { params: Promise.resolve({ assetId: prepData.assetId }) },
        );
        assert.equal(emptyPutRes.status, 400);
        const stillV1 = await readMediaFile({ bucket: assetRow.bucket, objectKey: assetRow.object_key });
        assert.deepEqual(stillV1, jpegV1);

        // 5. Reject replacement without matching creator session cookie
        const unauthorizedReplaceRes = await postUploadUrl(new NextRequest("http://localhost:3000/api/media/upload-url", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                mediaType: "final_image",
                mimeType: "image/jpeg",
                sizeBytes: jpegV2.length,
                source: "render",
                replaceAssetId: prepData.assetId,
            }),
        }));
        assert.equal(unauthorizedReplaceRes.status, 403);

        // 6. Replace asset in-place with matching creator session cookie (after edit/retake)
        const replacePrepRes = await postUploadUrl(new NextRequest("http://localhost:3000/api/media/upload-url", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                cookie: cookieHeader,
            },
            body: JSON.stringify({
                mediaType: "final_image",
                mimeType: "image/jpeg",
                sizeBytes: jpegV2.length,
                source: "render",
                replaceAssetId: prepData.assetId,
            }),
        }));
        assert.equal(replacePrepRes.status, 200);
        const replacePrepData = await replacePrepRes.json() as {
            assetId: string;
            uploadUrl: string;
            replaced: boolean;
        };
        assert.equal(replacePrepData.assetId, prepData.assetId);
        assert.equal(replacePrepData.replaced, true);

        const replacePutRes = await putUploadAsset(
            new NextRequest(`http://localhost:3000${replacePrepData.uploadUrl}`, {
                method: "PUT",
                headers: { "content-type": "image/jpeg" },
                body: new Uint8Array(jpegV2),
            }),
            { params: Promise.resolve({ assetId: prepData.assetId }) },
        );
        assert.equal(replacePutRes.status, 200);

        const updatedRow = getMediaAssetById(prepData.assetId)!;
        assert.equal(updatedRow.object_key, assetRow.object_key);
        assert.equal(updatedRow.size_bytes, jpegV2.length);
        const storedV2 = await readMediaFile({ bucket: updatedRow.bucket, objectKey: updatedRow.object_key });
        assert.deepEqual(storedV2, jpegV2);
    });
});

test("Multipart upload endpoint persists MP4 video & supports in-place replacement locally", async () => {
    await withIsolatedOfflineEnv(async () => {
        const mp4V1 = makeFakeMp4(48 * 1024);
        const mp4V2 = makeFakeMp4(72 * 1024);

        const form1 = new FormData();
        form1.append("mediaType", "video");
        form1.append("mimeType", "video/mp4");
        form1.append("source", "video");
        form1.append("file", new File([new Uint8Array(mp4V1)], "snapstrip-video.mp4", { type: "video/mp4; codecs=avc1.42E01E" }));

        const res1 = await postMultipartUpload(new NextRequest("http://localhost:3000/api/media/upload", {
            method: "POST",
            body: form1,
        }));
        assert.equal(res1.status, 200);
        const data1 = await res1.json() as { assetId: string; assetSessionToken: string; expiresAt: string };
        assert.ok(data1.assetId);
        const cookieHeader = extractCookieHeader(res1);

        const row1 = getMediaAssetById(data1.assetId)!;
        assert.equal(row1.media_type, "video");
        assert.equal(row1.mime_type, "video/mp4");
        assert.equal(row1.size_bytes, mp4V1.length);
        assert.deepEqual(await readMediaFile({ bucket: row1.bucket, objectKey: row1.object_key }), mp4V1);

        // Replace MP4 in-place via multipart
        const form2 = new FormData();
        form2.append("mediaType", "video");
        form2.append("mimeType", "video/mp4");
        form2.append("source", "video");
        form2.append("replaceAssetId", data1.assetId);
        form2.append("file", new File([new Uint8Array(mp4V2)], "snapstrip-video.mp4", { type: "video/mp4" }));

        const res2 = await postMultipartUpload(new NextRequest("http://localhost:3000/api/media/upload", {
            method: "POST",
            headers: { cookie: cookieHeader },
            body: form2,
        }));
        assert.equal(res2.status, 200);
        const data2 = await res2.json() as { assetId: string; replaced: boolean };
        assert.equal(data2.assetId, data1.assetId);
        assert.equal(data2.replaced, true);

        const row2 = getMediaAssetById(data1.assetId)!;
        assert.equal(row2.size_bytes, mp4V2.length);
        assert.deepEqual(await readMediaFile({ bucket: row2.bucket, objectKey: row2.object_key }), mp4V2);
    });
});

test("Combined photo + video LAN QR link minting, 206 Range streaming (iOS Safari), and attachment download", async () => {
    await withIsolatedOfflineEnv(async () => {
        const jpegBytes = makeFakeJpeg("LAN-QR-PHOTO", 8192);
        const mp4Bytes = makeFakeMp4(128 * 1024);

        // Upload photo via direct PUT
        const imgPrepRes = await postUploadUrl(new NextRequest("http://127.0.0.1:3456/api/media/upload-url", {
            method: "POST",
            headers: { "content-type": "application/json", host: "127.0.0.1:3456" },
            body: JSON.stringify({
                mediaType: "final_image",
                mimeType: "image/jpeg",
                sizeBytes: jpegBytes.length,
                source: "render",
            }),
        }));
        const imgPrep = await imgPrepRes.json() as { assetId: string; uploadUrl: string };
        await putUploadAsset(
            new NextRequest(`http://127.0.0.1:3456${imgPrep.uploadUrl}`, {
                method: "PUT",
                headers: { "content-type": "image/jpeg" },
                body: new Uint8Array(jpegBytes),
            }),
            { params: Promise.resolve({ assetId: imgPrep.assetId }) },
        );

        // Upload MP4 via direct PUT
        const vidPrepRes = await postUploadUrl(new NextRequest("http://127.0.0.1:3456/api/media/upload-url", {
            method: "POST",
            headers: { "content-type": "application/json", host: "127.0.0.1:3456" },
            body: JSON.stringify({
                mediaType: "video",
                mimeType: "video/mp4",
                sizeBytes: mp4Bytes.length,
                source: "video",
            }),
        }));
        const vidPrep = await vidPrepRes.json() as { assetId: string; uploadUrl: string };
        await putUploadAsset(
            new NextRequest(`http://127.0.0.1:3456${vidPrep.uploadUrl}`, {
                method: "PUT",
                headers: { "content-type": "video/mp4" },
                body: new Uint8Array(mp4Bytes),
            }),
            { params: Promise.resolve({ assetId: vidPrep.assetId }) },
        );

        // Mint QR download links for photo & video
        const imgLinkRes = await postDownloadLinks(new NextRequest("http://127.0.0.1:3456/api/download-links", {
            method: "POST",
            headers: { "content-type": "application/json", host: "127.0.0.1:3456" },
            body: JSON.stringify({ assetId: imgPrep.assetId, purpose: "qr" }),
        }));
        assert.equal(imgLinkRes.status, 200);
        const imgLink = await imgLinkRes.json() as { url: string; expiresAt: string };

        const vidLinkRes = await postDownloadLinks(new NextRequest("http://127.0.0.1:3456/api/download-links", {
            method: "POST",
            headers: { "content-type": "application/json", host: "127.0.0.1:3456" },
            body: JSON.stringify({ assetId: vidPrep.assetId, purpose: "qr" }),
        }));
        assert.equal(vidLinkRes.status, 200);
        const vidLink = await vidLinkRes.json() as { url: string; expiresAt: string };

        // Verify explicit numeric LAN IPv4 URL with exact port (not localhost, not .local, not cloud)
        assert.match(imgLink.url, /^http:\/\/192\.168\.50\.25:3456\/d\/[A-Za-z0-9_-]+$/);
        assert.match(vidLink.url, /^http:\/\/192\.168\.50\.25:3456\/d\/[A-Za-z0-9_-]+$/);

        const combinedUrl = createCombinedQrDownloadUrl(imgLink.url, vidLink.url);
        const parsedCombined = new URL(combinedUrl);
        const imgToken = parsedCombined.pathname.split("/").at(-1)!;
        const vidToken = parsedCombined.searchParams.get("video")!;
        assert.equal(parsedCombined.origin, "http://192.168.50.25:3456");
        assert.ok(imgToken && vidToken && imgToken !== vidToken);
        assert.ok(getEarliestQrExpiration(imgLink.expiresAt, vidLink.expiresAt));

        // Verify token is stored hashed (never raw) in SQLite
        const storedLink = getDownloadLinkByTokenHash(hashDownloadToken(imgToken));
        assert.ok(storedLink);
        assert.notEqual(storedLink.token_hash, imgToken);

        // Verify iOS Safari probe: Range: bytes=0-1 on /d/[videoToken]/media
        const probeRes = await getDownloadMedia(
            new NextRequest(`http://192.168.50.25:3456/d/${vidToken}/media`, {
                headers: { range: "bytes=0-1" },
            }),
            { params: Promise.resolve({ token: vidToken }) },
        );
        assert.equal(probeRes.status, 206);
        assert.equal(probeRes.headers.get("accept-ranges"), "bytes");
        assert.equal(probeRes.headers.get("content-type"), "video/mp4");
        assert.equal(probeRes.headers.get("content-range"), `bytes 0-1/${mp4Bytes.length}`);
        assert.equal(probeRes.headers.get("content-length"), "2");
        const probeBody = Buffer.from(await probeRes.arrayBuffer());
        assert.deepEqual(probeBody, mp4Bytes.subarray(0, 2));

        // Verify mid-file Range streaming (seeking in iOS Safari / Android Chrome)
        const seekRes = await getDownloadMedia(
            new NextRequest(`http://192.168.50.25:3456/d/${vidToken}/media`, {
                headers: { range: "bytes=1024-5119" },
            }),
            { params: Promise.resolve({ token: vidToken }) },
        );
        assert.equal(seekRes.status, 206);
        assert.equal(seekRes.headers.get("content-range"), `bytes 1024-5119/${mp4Bytes.length}`);
        assert.equal(seekRes.headers.get("content-length"), "4096");
        assert.deepEqual(Buffer.from(await seekRes.arrayBuffer()), mp4Bytes.subarray(1024, 5120));

        // Verify suffix Range (e.g. moov atom lookup at EOF)
        const suffixRes = await getDownloadMedia(
            new NextRequest(`http://192.168.50.25:3456/d/${vidToken}/media`, {
                headers: { range: "bytes=-256" },
            }),
            { params: Promise.resolve({ token: vidToken }) },
        );
        assert.equal(suffixRes.status, 206);
        assert.equal(
            suffixRes.headers.get("content-range"),
            `bytes ${mp4Bytes.length - 256}-${mp4Bytes.length - 1}/${mp4Bytes.length}`,
        );
        assert.deepEqual(Buffer.from(await suffixRes.arrayBuffer()), mp4Bytes.subarray(mp4Bytes.length - 256));

        // Verify 416 Range Not Satisfiable
        const badRangeRes = await getDownloadMedia(
            new NextRequest(`http://192.168.50.25:3456/d/${vidToken}/media`, {
                headers: { range: `bytes=${mp4Bytes.length + 100}-` },
            }),
            { params: Promise.resolve({ token: vidToken }) },
        );
        assert.equal(badRangeRes.status, 416);
        assert.equal(badRangeRes.headers.get("content-range"), `bytes */${mp4Bytes.length}`);

        // Verify HEAD on /media
        const headMediaRes = await headDownloadMedia(
            new NextRequest(`http://192.168.50.25:3456/d/${vidToken}/media`, { method: "HEAD" }),
            { params: Promise.resolve({ token: vidToken }) },
        );
        assert.equal(headMediaRes.status, 200);
        assert.equal(headMediaRes.headers.get("accept-ranges"), "bytes");
        assert.equal(headMediaRes.headers.get("content-length"), String(mp4Bytes.length));
        assert.equal((await headMediaRes.arrayBuffer()).byteLength, 0);

        // Verify If-Range mismatch falls back to 200 OK full content
        const mismatchIfRangeRes = await getDownloadMedia(
            new NextRequest(`http://192.168.50.25:3456/d/${imgToken}/media`, {
                headers: { range: "bytes=0-10", "if-range": '"stale-etag"' },
            }),
            { params: Promise.resolve({ token: imgToken }) },
        );
        assert.equal(mismatchIfRangeRes.status, 200);
        assert.deepEqual(Buffer.from(await mismatchIfRangeRes.arrayBuffer()), jpegBytes);

        // Verify /d/[token]/file streams JPEG and MP4 with Content-Disposition: attachment
        const imgFileRes = await getDownloadFile(
            new NextRequest(`http://192.168.50.25:3456/d/${imgToken}/file`),
            { params: Promise.resolve({ token: imgToken }) },
        );
        assert.equal(imgFileRes.status, 200);
        assert.equal(imgFileRes.headers.get("content-type"), "image/jpeg");
        assert.match(imgFileRes.headers.get("content-disposition") ?? "", /^attachment; filename="snapstrip\.jpg"/);
        assert.equal(imgFileRes.headers.get("accept-ranges"), "bytes");
        assert.deepEqual(Buffer.from(await imgFileRes.arrayBuffer()), jpegBytes);

        const vidFileRes = await getDownloadFile(
            new NextRequest(`http://192.168.50.25:3456/d/${vidToken}/file`),
            { params: Promise.resolve({ token: vidToken }) },
        );
        assert.equal(vidFileRes.status, 200);
        assert.equal(vidFileRes.headers.get("content-type"), "video/mp4");
        assert.match(vidFileRes.headers.get("content-disposition") ?? "", /^attachment; filename="snapstrip-video\.mp4"/);
        assert.deepEqual(Buffer.from(await vidFileRes.arrayBuffer()), mp4Bytes);

        // Verify HEAD on /file
        const headFileRes = await headDownloadFile(
            new NextRequest(`http://192.168.50.25:3456/d/${vidToken}/file`, { method: "HEAD" }),
            { params: Promise.resolve({ token: vidToken }) },
        );
        assert.equal(headFileRes.status, 200);
        assert.match(headFileRes.headers.get("content-disposition") ?? "", /^attachment; filename="snapstrip-video\.mp4"/);
        assert.equal(headFileRes.headers.get("content-length"), String(mp4Bytes.length));
    });
});

test("Expired tokens, missing disk files, and non-QR max_uses links are enforced safely", async () => {
    await withIsolatedOfflineEnv(async () => {
        const jpegBytes = makeFakeJpeg("EXPIRY-TEST", 2048);
        const asset = createMediaAsset({
            bucket: "temp",
            objectKey: `temp/final_image/anonymous/${crypto.randomUUID()}/strip.jpg`,
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: jpegBytes.length,
            source: "render",
            expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        });

        // Link creation fails with 404 before the file exists on local disk
        const missingFileLinkRes = await postDownloadLinks(new NextRequest("http://127.0.0.1:3000/api/download-links", {
            method: "POST",
            headers: { "content-type": "application/json", host: "127.0.0.1:3000" },
            body: JSON.stringify({ assetId: asset.id, purpose: "qr" }),
        }));
        assert.equal(missingFileLinkRes.status, 404);

        await writeMediaFile({
            bucket: asset.bucket,
            objectKey: asset.object_key,
            data: jpegBytes,
        });

        // Expired token redirects to relative /d/<token>/expired without leaking localhost
        const expiredRaw = "expired-token-sample";
        createDownloadLink({
            assetId: asset.id,
            tokenHash: hashDownloadToken(expiredRaw),
            purpose: "qr",
            expiresAt: new Date(Date.now() - 5_000).toISOString(),
        });

        assert.equal(await resolveDownloadToken(expiredRaw), null);

        const expiredFileRes = await getDownloadFile(
            new NextRequest(`http://192.168.50.25:3000/d/${expiredRaw}/file`),
            { params: Promise.resolve({ token: expiredRaw }) },
        );
        assert.equal(expiredFileRes.status, 307);
        assert.equal(expiredFileRes.headers.get("location"), `/d/${expiredRaw}/expired`);

        const expiredMediaRes = await getDownloadMedia(
            new NextRequest(`http://192.168.50.25:3000/d/${expiredRaw}/media`),
            { params: Promise.resolve({ token: expiredRaw }) },
        );
        assert.equal(expiredMediaRes.status, 404);

        // Non-QR link respects max_uses=1 (HEAD does not consume; 1st GET succeeds; 2nd GET redirects)
        const emailRaw = "single-use-email-token";
        createDownloadLink({
            assetId: asset.id,
            tokenHash: hashDownloadToken(emailRaw),
            purpose: "email",
            expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            maxUses: 1,
        });

        const headEmail = await headDownloadFile(
            new NextRequest(`http://192.168.50.25:3000/d/${emailRaw}/file`, { method: "HEAD" }),
            { params: Promise.resolve({ token: emailRaw }) },
        );
        assert.equal(headEmail.status, 200);

        // Next.js <Link> RSC probe returns 204 without consuming single-use download quota
        const rscProbeEmail = await getDownloadFile(
            new NextRequest(`http://192.168.50.25:3000/d/${emailRaw}/file`, {
                headers: { rsc: "1" },
            }),
            { params: Promise.resolve({ token: emailRaw }) },
        );
        assert.equal(rscProbeEmail.status, 204);

        const firstGet = await getDownloadFile(
            new NextRequest(`http://192.168.50.25:3000/d/${emailRaw}/file`),
            { params: Promise.resolve({ token: emailRaw }) },
        );
        assert.equal(firstGet.status, 200);
        assert.deepEqual(Buffer.from(await firstGet.arrayBuffer()), jpegBytes);

        const secondGet = await getDownloadFile(
            new NextRequest(`http://192.168.50.25:3000/d/${emailRaw}/file`),
            { params: Promise.resolve({ token: emailRaw }) },
        );
        assert.equal(secondGet.status, 307);
        assert.equal(secondGet.headers.get("location"), `/d/${emailRaw}/expired`);
        assert.equal(await consumeDownloadToken(emailRaw), null);

        // Filename helper covers all supported MIME types
        assert.equal(getDownloadFilename({ mime_type: "image/jpeg" }), "snapstrip.jpg");
        assert.equal(getDownloadFilename({ mime_type: "image/png" }), "snapstrip.png");
        assert.equal(getDownloadFilename({ mime_type: "image/webp" }), "snapstrip.webp");
        assert.equal(getDownloadFilename({ mime_type: "video/mp4" }), "snapstrip-video.mp4");
        assert.equal(getDownloadFilename({ mime_type: "video/webm" }), "snapstrip-video.webm");

        // Abort signal cleanup on createLocalMediaResponse does not hang or throw
        const fileStat = (await statMediaFile({ bucket: asset.bucket, objectKey: asset.object_key }))!;
        const abortController = new AbortController();
        const streamRes = await createLocalMediaResponse({
            request: { headers: new Headers(), signal: abortController.signal },
            bucket: asset.bucket,
            objectKey: asset.object_key,
            mimeType: "image/jpeg",
            fileStat,
            disposition: "inline",
        });
        abortController.abort();
        await streamRes.body?.cancel();

        // Extending expired asset expiry for QR links keeps asset active
        updateMediaAsset(asset.id, {
            expiresAt: new Date(Date.now() - 10_000).toISOString(),
        });
        const extendedQrRes = await postDownloadLinks(new NextRequest("http://127.0.0.1:3000/api/download-links", {
            method: "POST",
            headers: { "content-type": "application/json", host: "127.0.0.1:3000" },
            body: JSON.stringify({ assetId: asset.id, purpose: "qr" }),
        }));
        assert.equal(extendedQrRes.status, 200);
        const refreshedAsset = getMediaAssetById(asset.id)!;
        assert.ok(new Date(refreshedAsset.expires_at!).getTime() > Date.now());
    });
});
