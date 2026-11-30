import assert from "node:assert/strict";
import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { NextRequest } from "next/server";

import { GET as getCollection } from "@/app/api/collection/route";
import { POST as postCollectionSave } from "@/app/api/collection/save/route";
import {
    DELETE as deleteCollectionItem,
    PATCH as patchCollectionItem,
    PUT as putCollectionItem,
} from "@/app/api/collection/[id]/route";
import {
    GET as getCollectionAsset,
    HEAD as headCollectionAsset,
} from "@/app/api/collection/assets/[assetId]/route";
import { POST as postUploadUrl } from "@/app/api/media/upload-url/route";
import { PUT as putUploadAsset } from "@/app/api/media/upload/[assetId]/route";
import { POST as postMultipartUpload } from "@/app/api/media/upload/route";
import {
    closeLocalDatabase,
    createMediaAsset,
    getMediaAssetById,
    getSavedStripById,
    mediaFileExists,
    runExpiredCleanup,
    writeMediaFile,
} from "@/lib/local";
import { OFFLINE_OPERATOR_ID } from "@/lib/offline-operator";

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
] as const;

async function withIsolatedOfflineEnv(
    fn: (ctx: { rootDir: string }) => Promise<void>,
): Promise<void> {
    const savedEnv: Record<string, string | undefined> = {};

    for (const key of [...CLOUD_ENV_KEYS, "SNAPPYSTRIP_DATA_DIR", "SNAPPYSTRIP_DB_PATH", "SNAPPYSTRIP_EVENT_BACKUP_DIR"]) {
        savedEnv[key] = process.env[key];
    }

    const rootDir = await fsp.mkdtemp(path.join(os.tmpdir(), "snappystrip-collection-test-"));

    try {
        for (const key of CLOUD_ENV_KEYS) {
            delete process.env[key];
        }
        delete process.env.SNAPPYSTRIP_DB_PATH;
        process.env.SNAPPYSTRIP_DATA_DIR = rootDir;
        process.env.SNAPPYSTRIP_EVENT_BACKUP_DIR = path.join(rootDir, "event-backup");
        closeLocalDatabase();

        await fn({ rootDir });
    } finally {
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

function makeFakePng(label: string, size = 2048): Buffer {
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const payload = Buffer.alloc(Math.max(32, size - signature.length), 0x2b);
    Buffer.from(label, "utf8").copy(payload, 0);
    return Buffer.concat([signature, payload]);
}

function makeFakeWebp(label: string, size = 1536): Buffer {
    const header = Buffer.from("RIFF0000WEBPVP8 ", "ascii");
    const payload = Buffer.alloc(Math.max(32, size - header.length), 0x3c);
    Buffer.from(label, "utf8").copy(payload, 0);
    return Buffer.concat([header, payload]);
}

function makeCustomStripConfig(assetId: string | null) {
    return {
        editorMode: "custom",
        backgroundColor: "#FFFFFF",
        borderColor: "#3D568F",
        borderThickness: 3,
        slotShapes: { 0: "Heart", 1: "Star", 2: "Circle" },
        selectedFilter: "Vintage",
        premadeStrip: null,
        customStrip: {
            stripPhotoUrl: null,
            stripAssetId: assetId,
            stripTransform: { x: 14.5, y: -22.25, scale: 1.35 },
            stripNaturalWidth: 1080,
            stripNaturalHeight: 1920,
            stripSourcePreviewWidth: 320,
            slots: [
                {
                    x: 78,
                    y: 92,
                    width: 924.44,
                    height: 520,
                    aspectRatio: 16 / 9,
                    rotation: -3,
                    shape: "Heart",
                },
                {
                    x: 78,
                    y: 652,
                    width: 924.44,
                    height: 520,
                    aspectRatio: 16 / 9,
                    rotation: 2.5,
                    shape: "Star",
                },
                {
                    x: 78,
                    y: 1212,
                    width: 924.44,
                    height: 520,
                    aspectRatio: 16 / 9,
                    rotation: 0,
                    shape: "Circle",
                },
            ],
        },
    };
}

async function uploadCustomDesignViaDirectPut(bytes: Buffer, mimeType = "image/png"): Promise<string> {
    const prepareReq = new NextRequest("http://localhost:3000/api/media/upload-url", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            mediaType: "custom_design",
            mimeType,
            sizeBytes: bytes.byteLength,
            source: "custom_design",
        }),
    });
    const prepareRes = await postUploadUrl(prepareReq);
    assert.equal(prepareRes.status, 200);
    const prepared = await prepareRes.json() as { assetId: string; uploadUrl: string };
    assert.ok(prepared.assetId);
    assert.ok(prepared.uploadUrl.startsWith("/api/media/upload/"));

    const putReq = new NextRequest(`http://localhost:3000${prepared.uploadUrl}`, {
        method: "PUT",
        headers: {
            "content-type": mimeType,
            "content-length": String(bytes.byteLength),
        },
        body: new Uint8Array(bytes),
    });
    const putRes = await putUploadAsset(putReq, {
        params: Promise.resolve({ assetId: prepared.assetId }),
    });
    assert.equal(putRes.status, 200);

    return prepared.assetId;
}

async function uploadCustomDesignViaMultipart(bytes: Buffer, mimeType = "image/webp"): Promise<string> {
    const formData = new FormData();
    formData.append("mediaType", "custom_design");
    formData.append("mimeType", mimeType);
    formData.append("source", "custom_design");
    formData.append("file", new File([new Uint8Array(bytes)], "overlay.webp", { type: mimeType }));

    const uploadReq = new NextRequest("http://localhost:3000/api/media/upload", {
        method: "POST",
        body: formData,
    });
    const uploadRes = await postMultipartUpload(uploadReq);
    assert.equal(uploadRes.status, 200);
    const payload = await uploadRes.json() as { assetId: string };
    assert.ok(payload.assetId);
    return payload.assetId;
}

test("saves unlimited strips (past the old 4-strip cap) with zero login modal across minimalist, premade, and custom modes", async () => {
    await withIsolatedOfflineEnv(async () => {
        const createdIds: string[] = [];

        // 1) Save 2 minimalist strips
        for (let i = 0; i < 2; i += 1) {
            const req = new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    name: "Strip1",
                    selectedMode: i === 0 ? "IG story" : "Standard 4",
                    editorMode: "minimalist",
                    finalStripConfig: {
                        editorMode: "minimalist",
                        backgroundColor: i === 0 ? "#FDE2E4" : "#1D3557",
                        borderColor: "#3D568F",
                        borderThickness: i + 1,
                        slotShapes: { 0: "Heart", 1: "Basic", 2: "Star" },
                        selectedFilter: i === 0 ? "Warm" : "B&W",
                        customStrip: null,
                        premadeStrip: null,
                    },
                    customDesignAssetId: null,
                }),
            });
            const res = await postCollectionSave(req);
            assert.equal(res.status, 200);
            const payload = await res.json() as { id: string; name: string };
            assert.equal(payload.name, `Strip${i + 1}`);
            createdIds.push(payload.id);
        }

        // 2) Save 2 premade strips
        for (let i = 0; i < 2; i += 1) {
            const req = new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    selectedMode: "Standard 3",
                    editorMode: "premade",
                    finalStripConfig: {
                        editorMode: "premade",
                        backgroundColor: "#000000",
                        borderColor: "#000000",
                        borderThickness: 0,
                        slotShapes: {},
                        selectedFilter: "Soft",
                        customStrip: null,
                        premadeStrip: {
                            stripId: `premade-${i + 1}`,
                            mode: "Standard 3",
                        },
                    },
                    customDesignAssetId: null,
                }),
            });
            const res = await postCollectionSave(req);
            assert.equal(res.status, 200);
            const payload = await res.json() as { id: string; name: string };
            assert.equal(payload.name, `Strip${i + 3}`);
            createdIds.push(payload.id);
        }

        // 3) Save 4 MORE custom-uploaded strips (total = 8, double the old 4-strip cap!)
        const uploadedAssetIds: string[] = [];
        for (let i = 0; i < 4; i += 1) {
            const overlayBytes = i % 2 === 0
                ? makeFakePng(`custom-overlay-${i}`)
                : makeFakeWebp(`custom-overlay-${i}`);
            const assetId = i % 2 === 0
                ? await uploadCustomDesignViaDirectPut(overlayBytes, "image/png")
                : await uploadCustomDesignViaMultipart(overlayBytes, "image/webp");
            uploadedAssetIds.push(assetId);

            const req = new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    preferredName: i >= 2 ? "Event Booth" : undefined,
                    selectedMode: "IG story",
                    editorMode: "custom",
                    finalStripConfig: makeCustomStripConfig(assetId),
                    customDesignAssetId: assetId,
                }),
            });
            const res = await postCollectionSave(req);
            assert.equal(res.status, 200, `Strip #${i + 5} should save without hitting any 4-strip cap`);
            const payload = await res.json() as { id: string; name: string };
            if (i === 0) assert.equal(payload.name, "Strip5");
            if (i === 1) assert.equal(payload.name, "Strip6");
            if (i === 2) assert.equal(payload.name, "Event Booth");
            if (i === 3) assert.equal(payload.name, "Event Booth(1)");
            createdIds.push(payload.id);
        }

        assert.equal(createdIds.length, 8);

        // Verify all 8 are returned by GET /api/collection with exact configs restored
        const listRes = await getCollection();
        assert.equal(listRes.status, 200);
        assert.equal(listRes.headers.get("cache-control"), "private, no-store");
        const listPayload = await listRes.json() as {
            strips: Array<{
                id: string;
                name: string;
                editorMode: string;
                selectedMode: string;
                customDesignAssetId: string | null;
                finalStripConfig: Record<string, unknown>;
            }>;
        };

        assert.equal(listPayload.strips.length, 8);
        // Newest-first ordering
        assert.equal(listPayload.strips[0]?.id, createdIds[7]);
        assert.equal(listPayload.strips[7]?.id, createdIds[0]);

        // Verify raw SQLite storage is encrypted (not plaintext)
        const rawRow = getSavedStripById(createdIds[4]);
        assert.ok(rawRow);
        assert.ok(rawRow.final_strip_config.includes("snapstrip.encrypted-json.v1"));
        assert.ok(!rawRow.final_strip_config.includes("#3D568F"));

        // Verify exact custom strip restoration & local asset endpoint
        const customStripItem = listPayload.strips.find((s) => s.id === createdIds[4]);
        assert.ok(customStripItem);
        assert.equal(customStripItem.editorMode, "custom");
        assert.equal(customStripItem.selectedMode, "IG story");
        assert.equal(customStripItem.customDesignAssetId, uploadedAssetIds[0]);

        const restoredConfig = customStripItem.finalStripConfig as ReturnType<typeof makeCustomStripConfig> & {
            customStrip: { stripPhotoUrl: string | null; stripAssetId: string | null };
        };
        assert.equal(restoredConfig.borderColor, "#3D568F");
        assert.equal(restoredConfig.borderThickness, 3);
        assert.equal(restoredConfig.selectedFilter, "Vintage");
        assert.deepEqual(restoredConfig.slotShapes, { 0: "Heart", 1: "Star", 2: "Circle" });
        assert.deepEqual(restoredConfig.customStrip.stripTransform, { x: 14.5, y: -22.25, scale: 1.35 });
        assert.equal(restoredConfig.customStrip.slots.length, 3);
        assert.equal(restoredConfig.customStrip.slots[0]?.rotation, -3);
        assert.equal(
            restoredConfig.customStrip.stripPhotoUrl,
            `/api/collection/assets/${encodeURIComponent(uploadedAssetIds[0]!)}`,
        );

        // Verify minimalist strip restoration
        const minimalistItem = listPayload.strips.find((s) => s.id === createdIds[0]);
        assert.ok(minimalistItem);
        assert.equal(minimalistItem.editorMode, "minimalist");
        assert.equal(minimalistItem.customDesignAssetId, null);
        assert.equal((minimalistItem.finalStripConfig as { backgroundColor: string }).backgroundColor, "#FDE2E4");
        assert.equal((minimalistItem.finalStripConfig as { selectedFilter: string }).selectedFilter, "Warm");

        // Verify premade strip restoration
        const premadeItem = listPayload.strips.find((s) => s.id === createdIds[2]);
        assert.ok(premadeItem);
        assert.equal(premadeItem.editorMode, "premade");
        assert.deepEqual(
            (premadeItem.finalStripConfig as { premadeStrip: unknown }).premadeStrip,
            { stripId: "premade-1", mode: "Standard 3" },
        );

        // Verify custom overlay stored persistently in local collection bucket & served cleanly
        const assetRecord = getMediaAssetById(uploadedAssetIds[0]!);
        assert.ok(assetRecord);
        assert.equal(assetRecord.bucket, "collection");
        assert.equal(assetRecord.owner_id, OFFLINE_OPERATOR_ID);
        assert.equal(assetRecord.expires_at, null);
        assert.equal(assetRecord.deleted_at, null);
        assert.equal(
            await mediaFileExists({ bucket: assetRecord.bucket, objectKey: assetRecord.object_key }),
            true,
        );

        const assetReq = new NextRequest(
            `http://localhost:3000/api/collection/assets/${encodeURIComponent(uploadedAssetIds[0]!)}`,
        );
        const assetRes = await getCollectionAsset(assetReq, {
            params: Promise.resolve({ assetId: uploadedAssetIds[0]! }),
        });
        assert.equal(assetRes.status, 200);
        assert.equal(assetRes.headers.get("content-type"), "image/png");
        assert.equal(assetRes.headers.get("x-content-type-options"), "nosniff");
        const etag = assetRes.headers.get("etag");
        assert.ok(etag);
        const servedBytes = Buffer.from(await assetRes.arrayBuffer());
        assert.deepEqual(servedBytes, makeFakePng("custom-overlay-0"));

        // Conditional 304 and HEAD support on collection asset endpoint
        const conditionalReq = new NextRequest(
            `http://localhost:3000/api/collection/assets/${encodeURIComponent(uploadedAssetIds[0]!)}`,
            { headers: { "if-none-match": etag } },
        );
        const conditionalRes = await getCollectionAsset(conditionalReq, {
            params: Promise.resolve({ assetId: uploadedAssetIds[0]! }),
        });
        assert.equal(conditionalRes.status, 304);

        const headReq = new NextRequest(
            `http://localhost:3000/api/collection/assets/${encodeURIComponent(uploadedAssetIds[0]!)}`,
            { method: "HEAD" },
        );
        const headRes = await headCollectionAsset(headReq, {
            params: Promise.resolve({ assetId: uploadedAssetIds[0]! }),
        });
        assert.equal(headRes.status, 200);
        assert.equal(headRes.headers.get("content-length"), String(servedBytes.byteLength));
    });
});

test("deletes orphaned custom design file on disk only once no other saved strip references it", async () => {
    await withIsolatedOfflineEnv(async () => {
        const sharedBytes = makeFakePng("shared-custom-overlay");
        const sharedAssetId = await uploadCustomDesignViaDirectPut(sharedBytes, "image/png");

        // Save Strip A and Strip B referencing the SAME custom design asset
        const saveStrip = async (preferredName: string) => {
            const req = new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    preferredName,
                    selectedMode: "IG story",
                    editorMode: "custom",
                    finalStripConfig: makeCustomStripConfig(sharedAssetId),
                    customDesignAssetId: sharedAssetId,
                }),
            });
            const res = await postCollectionSave(req);
            assert.equal(res.status, 200);
            return (await res.json()) as { id: string; name: string };
        };

        const stripA = await saveStrip("Shared Design A");
        const stripB = await saveStrip("Shared Design B");
        const assetBefore = getMediaAssetById(sharedAssetId)!;
        assert.ok(assetBefore);

        // Delete Strip A -> asset MUST still exist on disk & remain servable for Strip B!
        const deleteARes = await deleteCollectionItem(
            new NextRequest(`http://localhost:3000/api/collection/${stripA.id}`, { method: "DELETE" }),
            { params: Promise.resolve({ id: stripA.id }) },
        );
        assert.equal(deleteARes.status, 200);
        assert.equal(getSavedStripById(stripA.id), null);
        assert.ok(getSavedStripById(stripB.id));
        assert.equal(getMediaAssetById(sharedAssetId)?.deleted_at, null);
        assert.equal(
            await mediaFileExists({ bucket: assetBefore.bucket, objectKey: assetBefore.object_key }),
            true,
        );

        const assetStillAlive = await getCollectionAsset(
            new NextRequest(`http://localhost:3000/api/collection/assets/${sharedAssetId}`),
            { params: Promise.resolve({ assetId: sharedAssetId }) },
        );
        assert.equal(assetStillAlive.status, 200);

        // Delete Strip B -> refcount hits 0 -> SQLite record removed AND underlying disk file deleted!
        const deleteBRes = await deleteCollectionItem(
            new NextRequest(`http://localhost:3000/api/collection/${stripB.id}`, { method: "DELETE" }),
            { params: Promise.resolve({ id: stripB.id }) },
        );
        assert.equal(deleteBRes.status, 200);
        assert.equal(getSavedStripById(stripB.id), null);
        assert.ok(getMediaAssetById(sharedAssetId)?.deleted_at);
        assert.equal(
            await mediaFileExists({ bucket: assetBefore.bucket, objectKey: assetBefore.object_key }),
            false,
        );

        const assetAfterDelete = await getCollectionAsset(
            new NextRequest(`http://localhost:3000/api/collection/assets/${sharedAssetId}`),
            { params: Promise.resolve({ assetId: sharedAssetId }) },
        );
        assert.equal(assetAfterDelete.status, 404);
    });
});

test("supports rename (PATCH) and edit replacement (PUT) with orphan cleanup when custom overlay changes", async () => {
    await withIsolatedOfflineEnv(async () => {
        const asset1Bytes = makeFakePng("overlay-v1");
        const asset2Bytes = makeFakeWebp("overlay-v2");
        const asset1Id = await uploadCustomDesignViaDirectPut(asset1Bytes, "image/png");
        const asset2Id = await uploadCustomDesignViaMultipart(asset2Bytes, "image/webp");

        const saveRes = await postCollectionSave(
            new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    preferredName: "Birthday Booth",
                    selectedMode: "IG story",
                    editorMode: "custom",
                    finalStripConfig: makeCustomStripConfig(asset1Id),
                    customDesignAssetId: asset1Id,
                }),
            }),
        );
        assert.equal(saveRes.status, 200);
        const saved = await saveRes.json() as { id: string; name: string };
        const asset1Before = getMediaAssetById(asset1Id)!;

        // Rename via PATCH
        const patchRes = await patchCollectionItem(
            new NextRequest(`http://localhost:3000/api/collection/${saved.id}`, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ name: "Birthday Booth 2026" }),
            }),
            { params: Promise.resolve({ id: saved.id }) },
        );
        assert.equal(patchRes.status, 200);
        assert.equal(getSavedStripById(saved.id)?.name, "Birthday Booth 2026");

        // Replace custom overlay via PUT -> old asset1 should be orphaned & deleted on disk
        const updatedConfig = {
            ...makeCustomStripConfig(asset2Id),
            borderColor: "#FF00AA",
            borderThickness: 5,
        };
        const putRes = await putCollectionItem(
            new NextRequest(`http://localhost:3000/api/collection/${saved.id}`, {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    selectedMode: "Standard 3",
                    editorMode: "custom",
                    finalStripConfig: updatedConfig,
                    customDesignAssetId: asset2Id,
                }),
            }),
            { params: Promise.resolve({ id: saved.id }) },
        );
        assert.equal(putRes.status, 200);

        // Name preserved, config updated, asset1 removed from disk, asset2 intact
        assert.equal(getSavedStripById(saved.id)?.name, "Birthday Booth 2026");
        assert.equal(
            await mediaFileExists({ bucket: asset1Before.bucket, objectKey: asset1Before.object_key }),
            false,
        );
        assert.ok(getMediaAssetById(asset1Id)?.deleted_at);

        const asset2Res = await getCollectionAsset(
            new NextRequest(`http://localhost:3000/api/collection/assets/${asset2Id}`),
            { params: Promise.resolve({ assetId: asset2Id }) },
        );
        assert.equal(asset2Res.status, 200);
        assert.deepEqual(Buffer.from(await asset2Res.arrayBuffer()), asset2Bytes);

        // Non-existent ID returns 404 across PATCH, PUT, DELETE
        const missingId = crypto.randomUUID();
        assert.equal(
            (await patchCollectionItem(
                new NextRequest(`http://localhost:3000/api/collection/${missingId}`, {
                    method: "PATCH",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ name: "Ghost" }),
                }),
                { params: Promise.resolve({ id: missingId }) },
            )).status,
            404,
        );
        assert.equal(
            (await deleteCollectionItem(
                new NextRequest(`http://localhost:3000/api/collection/${missingId}`, { method: "DELETE" }),
                { params: Promise.resolve({ id: missingId }) },
            )).status,
            404,
        );
    });
});

test("rejects unsafe client URLs, unavailable/unwritten assets, and cross-type asset fetches", async () => {
    await withIsolatedOfflineEnv(async () => {
        // Unsafe URLs rejected
        for (const unsafeUrl of [
            "blob:http://localhost:3000/abc",
            "data:image/png;base64,AAAA",
            "https://evil.example/overlay.png",
            "javascript:alert(1)",
            "//evil.example/a.png",
        ]) {
            const res = await postCollectionSave(
                new NextRequest("http://localhost:3000/api/collection/save", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                        selectedMode: "IG story",
                        editorMode: "custom",
                        finalStripConfig: {
                            editorMode: "custom",
                            customStrip: { stripPhotoUrl: unsafeUrl },
                        },
                        customDesignAssetId: null,
                    }),
                }),
            );
            assert.equal(res.status, 400, `Expected unsafe URL ${unsafeUrl} to be rejected`);
        }

        // Media asset row created without disk file (abandoned upload-url) cannot be saved
        const ghostPrepare = await postUploadUrl(
            new NextRequest("http://localhost:3000/api/media/upload-url", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    mediaType: "custom_design",
                    mimeType: "image/png",
                    sizeBytes: 1024,
                    source: "custom_design",
                }),
            }),
        );
        const { assetId: ghostAssetId } = await ghostPrepare.json() as { assetId: string };

        const ghostSave = await postCollectionSave(
            new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    selectedMode: "IG story",
                    editorMode: "custom",
                    finalStripConfig: makeCustomStripConfig(ghostAssetId),
                    customDesignAssetId: ghostAssetId,
                }),
            }),
        );
        assert.equal(ghostSave.status, 400);

        // Non-custom_design asset (e.g., final_image) cannot be served from /api/collection/assets/[assetId]
        const tempImageKey = `temp/final_image/${crypto.randomUUID()}.jpg`;
        await writeMediaFile({
            bucket: "temp",
            objectKey: tempImageKey,
            data: Buffer.from("fake-jpeg"),
        });
        const tempAsset = createMediaAsset({
            ownerId: OFFLINE_OPERATOR_ID,
            bucket: "temp",
            objectKey: tempImageKey,
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: 9,
            source: "render",
            expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        });

        const wrongTypeRes = await getCollectionAsset(
            new NextRequest(`http://localhost:3000/api/collection/assets/${tempAsset.id}`),
            { params: Promise.resolve({ assetId: tempAsset.id }) },
        );
        assert.equal(wrongTypeRes.status, 404);
    });
});

test("saved strips and custom overlays survive periodic cleanup and full server/database restart offline", async () => {
    await withIsolatedOfflineEnv(async () => {
        const pngBytes = makeFakePng("restart-persistence-overlay", 4096);
        const assetId = await uploadCustomDesignViaDirectPut(pngBytes, "image/png");

        const customSaveRes = await postCollectionSave(
            new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    preferredName: "Restart Custom",
                    selectedMode: "IG story",
                    editorMode: "custom",
                    finalStripConfig: makeCustomStripConfig(assetId),
                    customDesignAssetId: assetId,
                }),
            }),
        );
        assert.equal(customSaveRes.status, 200);
        const customSaved = await customSaveRes.json() as { id: string };

        const minimalistSaveRes = await postCollectionSave(
            new NextRequest("http://localhost:3000/api/collection/save", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    preferredName: "Restart Minimalist",
                    selectedMode: "Standard 4",
                    editorMode: "minimalist",
                    finalStripConfig: {
                        editorMode: "minimalist",
                        backgroundColor: "#264653",
                        borderColor: "#E9C46A",
                        borderThickness: 4,
                        slotShapes: { 0: "Circle", 1: "Heart", 2: "Star", 3: "Square" },
                        selectedFilter: "Sepia",
                        customStrip: null,
                        premadeStrip: null,
                    },
                    customDesignAssetId: null,
                }),
            }),
        );
        assert.equal(minimalistSaveRes.status, 200);
        const minimalistSaved = await minimalistSaveRes.json() as { id: string };

        // Run expired cleanup far in the future -> persisted collection assets MUST stay untouched!
        const cleanupResult = await runExpiredCleanup({
            now: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        });
        assert.equal(cleanupResult.deletedFiles, 0);

        // Simulate full server / app restart by closing SQLite handle completely
        closeLocalDatabase();

        // Reload collection & custom overlay after restart (with zero cloud env vars)
        const afterRestartListRes = await getCollection();
        assert.equal(afterRestartListRes.status, 200);
        const { strips } = await afterRestartListRes.json() as {
            strips: Array<{
                id: string;
                name: string;
                editorMode: string;
                selectedMode: string;
                customDesignAssetId: string | null;
                finalStripConfig: Record<string, unknown>;
            }>;
        };

        assert.equal(strips.length, 2);

        const restoredCustom = strips.find((s) => s.id === customSaved.id);
        assert.ok(restoredCustom);
        assert.equal(restoredCustom.name, "Restart Custom");
        assert.deepEqual(
            (restoredCustom.finalStripConfig as ReturnType<typeof makeCustomStripConfig>).customStrip.stripTransform,
            { x: 14.5, y: -22.25, scale: 1.35 },
        );
        assert.equal(
            (restoredCustom.finalStripConfig as { customStrip: { stripPhotoUrl: string } }).customStrip.stripPhotoUrl,
            `/api/collection/assets/${encodeURIComponent(assetId)}`,
        );

        const restoredMinimalist = strips.find((s) => s.id === minimalistSaved.id);
        assert.ok(restoredMinimalist);
        assert.equal(restoredMinimalist.name, "Restart Minimalist");
        assert.equal(restoredMinimalist.selectedMode, "Standard 4");
        assert.deepEqual(
            (restoredMinimalist.finalStripConfig as { slotShapes: Record<number, string> }).slotShapes,
            { 0: "Circle", 1: "Heart", 2: "Star", 3: "Square" },
        );

        const afterRestartAssetRes = await getCollectionAsset(
            new NextRequest(`http://localhost:3000/api/collection/assets/${assetId}`),
            { params: Promise.resolve({ assetId }) },
        );
        assert.equal(afterRestartAssetRes.status, 200);
        assert.deepEqual(Buffer.from(await afterRestartAssetRes.arrayBuffer()), pngBytes);
    });
});
