import crypto from "node:crypto";
import { getLocalDatabase } from "./db";
import type { LocalEnv, LocalMediaBucket } from "./paths";

export type MediaAssetType = "final_image" | "video" | "custom_design";
export type MediaAssetSource = "render" | "video" | "custom_design";
export type DownloadLinkPurpose = "qr" | "email" | "direct";
export type EmailOutboxDeliveryMode =
    | "image_attachment"
    | "video_attachment"
    | "image_and_video_attachment"
    | "video_link"
    | "image_attachment_video_link";
export type EmailOutboxStatus = "queued" | "sending" | "sent" | "failed";
export type RateLimitDimension =
    | "ip"
    | "recipient"
    | "asset"
    | "creator_session"
    | "download_session";

export type MediaAssetRecord = {
    id: string;
    owner_id: string | null;
    bucket: LocalMediaBucket;
    object_key: string;
    media_type: MediaAssetType;
    mime_type: string;
    size_bytes: number;
    source: MediaAssetSource;
    creator_session_hash: string | null;
    expires_at: string | null;
    deleted_at: string | null;
    created_at: string;
    updated_at: string;
};

export type DownloadLinkRecord = {
    id: string;
    asset_id: string;
    secondary_asset_id: string | null;
    owner_id: string | null;
    token_hash: string;
    purpose: DownloadLinkPurpose;
    expires_at: string;
    used_count: number;
    max_uses: number | null;
    signed_session_hash: string | null;
    requester_ip_hash: string | null;
    recipient_email_hash: string | null;
    created_at: string;
};

export type SavedStripRecord = {
    id: string;
    owner_id: string;
    name: string;
    editor_mode: string;
    selected_mode: string;
    final_strip_config: string;
    custom_design_asset_id: string | null;
    created_at: string;
    updated_at: string;
};

export type EmailOutboxRecord = {
    id: string;
    download_link_id: string | null;
    asset_id: string | null;
    download_session_id: string;
    recipient_email: string;
    recipient_email_hash: string;
    subject: string;
    delivery_mode: EmailOutboxDeliveryMode;
    strip_mode: string | null;
    image_attachment_key: string | null;
    image_mime_type: string | null;
    image_filename: string | null;
    video_attachment_key: string | null;
    video_mime_type: string | null;
    video_filename: string | null;
    status: EmailOutboxStatus;
    attempt_count: number;
    last_attempt_at: string | null;
    next_attempt_at: string | null;
    provider_message_id: string | null;
    error_message: string | null;
    delete_after: string | null;
    created_at: string;
    updated_at: string;
    sent_at: string | null;
};

export type EmailOutboxSummary = {
    queued: number;
    sending: number;
    sent: number;
    failed: number;
    total: number;
};

export type AppSettingRecord = {
    key: string;
    value: string;
    updated_at: string;
};

export type EventBackupMediaType = "final_image" | "video";

export type EventBackupRecord = {
    id: string;
    asset_id: string | null;
    media_type: EventBackupMediaType;
    mime_type: string;
    content_hash: string;
    dedupe_key: string | null;
    source_updated_at: string | null;
    destination_dir: string;
    event_date: string;
    filename: string;
    backup_path: string;
    size_bytes: number;
    created_at: string;
    updated_at: string;
};

export type EventBackupCountSummary = {
    total: number;
    images: number;
    videos: number;
    totalBytes: number;
};

function nowIso(now: Date = new Date()): string {
    return now.toISOString();
}

// ============================================================================
// Media Assets
// ============================================================================

export type CreateMediaAssetInput = {
    id?: string;
    ownerId?: string | null;
    bucket: LocalMediaBucket;
    objectKey: string;
    mediaType: MediaAssetType;
    mimeType: string;
    sizeBytes?: number;
    source: MediaAssetSource;
    creatorSessionHash?: string | null;
    expiresAt?: string | null;
    createdAt?: string;
};

export function createMediaAsset(
    input: CreateMediaAssetInput,
    env: LocalEnv = process.env,
): MediaAssetRecord {
    const db = getLocalDatabase(env);
    const id = input.id ?? crypto.randomUUID();
    const timestamp = input.createdAt ?? nowIso();

    db.prepare(`
        INSERT INTO media_assets (
            id, owner_id, bucket, object_key, media_type, mime_type,
            size_bytes, source, creator_session_hash, expires_at,
            deleted_at, created_at, updated_at
        )
        VALUES (
            @id, @owner_id, @bucket, @object_key, @media_type, @mime_type,
            @size_bytes, @source, @creator_session_hash, @expires_at,
            NULL, @created_at, @updated_at
        )
    `).run({
        id,
        owner_id: input.ownerId ?? null,
        bucket: input.bucket,
        object_key: input.objectKey,
        media_type: input.mediaType,
        mime_type: input.mimeType,
        size_bytes: input.sizeBytes ?? 0,
        source: input.source,
        creator_session_hash: input.creatorSessionHash ?? null,
        expires_at: input.expiresAt ?? null,
        created_at: timestamp,
        updated_at: timestamp,
    });

    return getMediaAssetById(id, env)!;
}

export function getMediaAssetById(
    id: string,
    env: LocalEnv = process.env,
): MediaAssetRecord | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare("SELECT * FROM media_assets WHERE id = ?")
        .get(id) as MediaAssetRecord | undefined;

    return row ?? null;
}

const SQLITE_IN_CHUNK_SIZE = 500;

export function listMediaAssetsByIds(
    ids: readonly string[],
    env: LocalEnv = process.env,
): MediaAssetRecord[] {
    const uniqueIds = Array.from(new Set(ids.filter((id) => typeof id === "string" && id.length > 0)));
    if (uniqueIds.length === 0) {
        return [];
    }

    const db = getLocalDatabase(env);
    const results: MediaAssetRecord[] = [];

    for (let offset = 0; offset < uniqueIds.length; offset += SQLITE_IN_CHUNK_SIZE) {
        const chunk = uniqueIds.slice(offset, offset + SQLITE_IN_CHUNK_SIZE);
        const placeholders = chunk.map(() => "?").join(", ");
        const rows = db
            .prepare(`SELECT * FROM media_assets WHERE id IN (${placeholders})`)
            .all(...chunk) as MediaAssetRecord[];

        results.push(...rows);
    }

    return results;
}

export type UpdateMediaAssetInput = {
    bucket?: LocalMediaBucket;
    objectKey?: string;
    mimeType?: string;
    sizeBytes?: number;
    source?: MediaAssetSource;
    expiresAt?: string | null;
    deletedAt?: string | null;
    ownerId?: string | null;
};

export function updateMediaAsset(
    id: string,
    updates: UpdateMediaAssetInput,
    env: LocalEnv = process.env,
): MediaAssetRecord | null {
    const db = getLocalDatabase(env);
    const clauses: string[] = [];
    const params: Record<string, unknown> = { id, updated_at: nowIso() };

    if (updates.bucket !== undefined) {
        clauses.push("bucket = @bucket");
        params.bucket = updates.bucket;
    }
    if (updates.objectKey !== undefined) {
        clauses.push("object_key = @object_key");
        params.object_key = updates.objectKey;
    }
    if (updates.mimeType !== undefined) {
        clauses.push("mime_type = @mime_type");
        params.mime_type = updates.mimeType;
    }
    if (updates.sizeBytes !== undefined) {
        clauses.push("size_bytes = @size_bytes");
        params.size_bytes = updates.sizeBytes;
    }
    if (updates.source !== undefined) {
        clauses.push("source = @source");
        params.source = updates.source;
    }
    if (updates.expiresAt !== undefined) {
        clauses.push("expires_at = @expires_at");
        params.expires_at = updates.expiresAt;
    }
    if (updates.deletedAt !== undefined) {
        clauses.push("deleted_at = @deleted_at");
        params.deleted_at = updates.deletedAt;
    }
    if (updates.ownerId !== undefined) {
        clauses.push("owner_id = @owner_id");
        params.owner_id = updates.ownerId;
    }

    if (clauses.length === 0) {
        return getMediaAssetById(id, env);
    }

    clauses.push("updated_at = @updated_at");

    const result = db
        .prepare(`UPDATE media_assets SET ${clauses.join(", ")} WHERE id = @id`)
        .run(params);

    if (result.changes === 0) {
        return null;
    }

    return getMediaAssetById(id, env);
}

export function extendMediaAssetExpiryIfActive(
    id: string,
    expiresAt: string,
    env: LocalEnv = process.env,
): boolean {
    const db = getLocalDatabase(env);
    const result = db
        .prepare(`
            UPDATE media_assets
            SET expires_at = ?, updated_at = ?
            WHERE id = ? AND deleted_at IS NULL
        `)
        .run(expiresAt, nowIso(), id);

    return result.changes > 0;
}

export function markMediaAssetDeleted(
    id: string,
    deletedAt: string = nowIso(),
    env: LocalEnv = process.env,
): boolean {
    const db = getLocalDatabase(env);
    const result = db
        .prepare("UPDATE media_assets SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL")
        .run(deletedAt, deletedAt, id);

    return result.changes > 0;
}

export function deleteMediaAssetRecord(
    id: string,
    env: LocalEnv = process.env,
): boolean {
    const db = getLocalDatabase(env);
    const result = db.prepare("DELETE FROM media_assets WHERE id = ?").run(id);
    return result.changes > 0;
}

export function listExpiredMediaAssets(
    now: string = nowIso(),
    limit = 200,
    env: LocalEnv = process.env,
): MediaAssetRecord[] {
    const db = getLocalDatabase(env);
    return db
        .prepare(`
            SELECT * FROM media_assets
            WHERE expires_at IS NOT NULL
              AND expires_at <= ?
              AND deleted_at IS NULL
            ORDER BY expires_at ASC
            LIMIT ?
        `)
        .all(now, limit) as MediaAssetRecord[];
}

export function purgeSoftDeletedMediaAssets(
    deletedBeforeIso: string,
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);
    const result = db
        .prepare("DELETE FROM media_assets WHERE deleted_at IS NOT NULL AND deleted_at <= ?")
        .run(deletedBeforeIso);
    return result.changes;
}

export function countSavedStripReferencesToAsset(
    assetId: string,
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);
    const row = db
        .prepare("SELECT COUNT(*) AS count FROM saved_strips WHERE custom_design_asset_id = ?")
        .get(assetId) as { count: number };

    return row.count;
}

// ============================================================================
// Download Links
// ============================================================================

export type CreateDownloadLinkInput = {
    id?: string;
    assetId: string;
    secondaryAssetId?: string | null;
    ownerId?: string | null;
    tokenHash: string;
    purpose: DownloadLinkPurpose;
    expiresAt: string;
    maxUses?: number | null;
    signedSessionHash?: string | null;
    requesterIpHash?: string | null;
    recipientEmailHash?: string | null;
    createdAt?: string;
};

export function createDownloadLink(
    input: CreateDownloadLinkInput,
    env: LocalEnv = process.env,
): DownloadLinkRecord {
    const db = getLocalDatabase(env);
    const id = input.id ?? crypto.randomUUID();
    const createdAt = input.createdAt ?? nowIso();

    db.prepare(`
        INSERT INTO download_links (
            id, asset_id, secondary_asset_id, owner_id, token_hash, purpose,
            expires_at, used_count, max_uses, signed_session_hash,
            requester_ip_hash, recipient_email_hash, created_at
        )
        VALUES (
            @id, @asset_id, @secondary_asset_id, @owner_id, @token_hash, @purpose,
            @expires_at, 0, @max_uses, @signed_session_hash,
            @requester_ip_hash, @recipient_email_hash, @created_at
        )
    `).run({
        id,
        asset_id: input.assetId,
        secondary_asset_id: input.secondaryAssetId ?? null,
        owner_id: input.ownerId ?? null,
        token_hash: input.tokenHash,
        purpose: input.purpose,
        expires_at: input.expiresAt,
        max_uses: input.maxUses ?? null,
        signed_session_hash: input.signedSessionHash ?? null,
        requester_ip_hash: input.requesterIpHash ?? null,
        recipient_email_hash: input.recipientEmailHash ?? null,
        created_at: createdAt,
    });

    return getDownloadLinkById(id, env)!;
}

export function getDownloadLinkById(
    id: string,
    env: LocalEnv = process.env,
): DownloadLinkRecord | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare("SELECT * FROM download_links WHERE id = ?")
        .get(id) as DownloadLinkRecord | undefined;

    return row ?? null;
}

export function getDownloadLinkByTokenHash(
    tokenHash: string,
    env: LocalEnv = process.env,
): DownloadLinkRecord | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare("SELECT * FROM download_links WHERE token_hash = ?")
        .get(tokenHash) as DownloadLinkRecord | undefined;

    return row ?? null;
}

export function consumeDownloadLinkAtomically(
    tokenHash: string,
    now: string = nowIso(),
    env: LocalEnv = process.env,
): DownloadLinkRecord | null {
    const db = getLocalDatabase(env);

    const tx = db.transaction((hash: string, currentIso: string): DownloadLinkRecord | null => {
        const result = db
            .prepare(`
                UPDATE download_links
                SET used_count = used_count + 1
                WHERE token_hash = ?
                  AND expires_at > ?
                  AND (max_uses IS NULL OR used_count < max_uses)
            `)
            .run(hash, currentIso);

        if (result.changes === 0) {
            return null;
        }

        const updated = db
            .prepare("SELECT * FROM download_links WHERE token_hash = ?")
            .get(hash) as DownloadLinkRecord | undefined;

        return updated ?? null;
    });

    return tx(tokenHash, now);
}

export function countRecentDownloadLinksForAsset(
    assetId: string,
    sinceIso: string,
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);
    const row = db
        .prepare(`
            SELECT COUNT(*) AS count
            FROM download_links
            WHERE asset_id = ? AND created_at >= ?
        `)
        .get(assetId, sinceIso) as { count: number };

    return row.count;
}

export function deleteExpiredDownloadLinks(
    now: string = nowIso(),
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);
    const result = db
        .prepare("DELETE FROM download_links WHERE expires_at <= ?")
        .run(now);
    return result.changes;
}

// ============================================================================
// Saved Strips
// ============================================================================

export type CreateSavedStripInput = {
    id?: string;
    ownerId: string;
    name: string;
    editorMode: string;
    selectedMode: string;
    finalStripConfig: string | Record<string, unknown>;
    customDesignAssetId?: string | null;
    createdAt?: string;
};

function serializeStripConfig(config: string | Record<string, unknown>): string {
    return typeof config === "string" ? config : JSON.stringify(config);
}

export function createSavedStrip(
    input: CreateSavedStripInput,
    env: LocalEnv = process.env,
): SavedStripRecord {
    const db = getLocalDatabase(env);
    const id = input.id ?? crypto.randomUUID();
    const timestamp = input.createdAt ?? nowIso();

    db.prepare(`
        INSERT INTO saved_strips (
            id, owner_id, name, editor_mode, selected_mode,
            final_strip_config, custom_design_asset_id, created_at, updated_at
        )
        VALUES (
            @id, @owner_id, @name, @editor_mode, @selected_mode,
            @final_strip_config, @custom_design_asset_id, @created_at, @updated_at
        )
    `).run({
        id,
        owner_id: input.ownerId,
        name: input.name,
        editor_mode: input.editorMode,
        selected_mode: input.selectedMode,
        final_strip_config: serializeStripConfig(input.finalStripConfig),
        custom_design_asset_id: input.customDesignAssetId ?? null,
        created_at: timestamp,
        updated_at: timestamp,
    });

    return getSavedStripById(id, env)!;
}

export function getSavedStripById(
    id: string,
    env: LocalEnv = process.env,
): SavedStripRecord | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare("SELECT * FROM saved_strips WHERE id = ?")
        .get(id) as SavedStripRecord | undefined;

    return row ?? null;
}

export function listSavedStripsByOwner(
    ownerId: string,
    env: LocalEnv = process.env,
): SavedStripRecord[] {
    const db = getLocalDatabase(env);
    return db
        .prepare("SELECT * FROM saved_strips WHERE owner_id = ? ORDER BY created_at DESC, rowid DESC")
        .all(ownerId) as SavedStripRecord[];
}

export type UpdateSavedStripInput = {
    name?: string;
    editorMode?: string;
    selectedMode?: string;
    finalStripConfig?: string | Record<string, unknown>;
    customDesignAssetId?: string | null;
};

export function updateSavedStrip(
    id: string,
    updates: UpdateSavedStripInput,
    env: LocalEnv = process.env,
): SavedStripRecord | null {
    const db = getLocalDatabase(env);
    const clauses: string[] = [];
    const params: Record<string, unknown> = { id, updated_at: nowIso() };

    if (updates.name !== undefined) {
        clauses.push("name = @name");
        params.name = updates.name;
    }
    if (updates.editorMode !== undefined) {
        clauses.push("editor_mode = @editor_mode");
        params.editor_mode = updates.editorMode;
    }
    if (updates.selectedMode !== undefined) {
        clauses.push("selected_mode = @selected_mode");
        params.selected_mode = updates.selectedMode;
    }
    if (updates.finalStripConfig !== undefined) {
        clauses.push("final_strip_config = @final_strip_config");
        params.final_strip_config = serializeStripConfig(updates.finalStripConfig);
    }
    if (updates.customDesignAssetId !== undefined) {
        clauses.push("custom_design_asset_id = @custom_design_asset_id");
        params.custom_design_asset_id = updates.customDesignAssetId;
    }

    if (clauses.length === 0) {
        return getSavedStripById(id, env);
    }

    clauses.push("updated_at = @updated_at");

    const result = db
        .prepare(`UPDATE saved_strips SET ${clauses.join(", ")} WHERE id = @id`)
        .run(params);

    if (result.changes === 0) {
        return null;
    }

    return getSavedStripById(id, env);
}

export function deleteSavedStrip(
    id: string,
    ownerId?: string,
    env: LocalEnv = process.env,
): boolean {
    const db = getLocalDatabase(env);
    const result = ownerId
        ? db.prepare("DELETE FROM saved_strips WHERE id = ? AND owner_id = ?").run(id, ownerId)
        : db.prepare("DELETE FROM saved_strips WHERE id = ?").run(id);

    return result.changes > 0;
}

// ============================================================================
// Email Outbox Jobs
// ============================================================================

export type CreateEmailOutboxJobInput = {
    id?: string;
    downloadLinkId?: string | null;
    assetId?: string | null;
    downloadSessionId: string;
    recipientEmail: string;
    recipientEmailHash: string;
    subject?: string;
    deliveryMode: EmailOutboxDeliveryMode;
    stripMode?: string | null;
    imageAttachmentKey?: string | null;
    imageMimeType?: string | null;
    imageFilename?: string | null;
    videoAttachmentKey?: string | null;
    videoMimeType?: string | null;
    videoFilename?: string | null;
    status?: EmailOutboxStatus;
    nextAttemptAt?: string | null;
    deleteAfter?: string | null;
    createdAt?: string;
};

function insertEmailOutboxJobRow(
    db: ReturnType<typeof getLocalDatabase>,
    input: CreateEmailOutboxJobInput,
): string {
    const id = input.id ?? crypto.randomUUID();
    const timestamp = input.createdAt ?? nowIso();

    db.prepare(`
        INSERT INTO email_outbox (
            id, download_link_id, asset_id, download_session_id,
            recipient_email, recipient_email_hash, subject, delivery_mode, strip_mode,
            image_attachment_key, image_mime_type, image_filename,
            video_attachment_key, video_mime_type, video_filename,
            status, attempt_count, last_attempt_at, next_attempt_at, provider_message_id,
            error_message, delete_after, created_at, updated_at, sent_at
        )
        VALUES (
            @id, @download_link_id, @asset_id, @download_session_id,
            @recipient_email, @recipient_email_hash, @subject, @delivery_mode, @strip_mode,
            @image_attachment_key, @image_mime_type, @image_filename,
            @video_attachment_key, @video_mime_type, @video_filename,
            @status, 0, NULL, @next_attempt_at, NULL,
            NULL, @delete_after, @created_at, @updated_at, NULL
        )
    `).run({
        id,
        download_link_id: input.downloadLinkId ?? null,
        asset_id: input.assetId ?? null,
        download_session_id: input.downloadSessionId,
        recipient_email: input.recipientEmail,
        recipient_email_hash: input.recipientEmailHash,
        subject: input.subject ?? "",
        delivery_mode: input.deliveryMode,
        strip_mode: input.stripMode ?? null,
        image_attachment_key: input.imageAttachmentKey ?? null,
        image_mime_type: input.imageMimeType ?? null,
        image_filename: input.imageFilename ?? null,
        video_attachment_key: input.videoAttachmentKey ?? null,
        video_mime_type: input.videoMimeType ?? null,
        video_filename: input.videoFilename ?? null,
        status: input.status ?? "queued",
        next_attempt_at: input.nextAttemptAt ?? null,
        delete_after: input.deleteAfter ?? null,
        created_at: timestamp,
        updated_at: timestamp,
    });

    return id;
}

export function createEmailOutboxJob(
    input: CreateEmailOutboxJobInput,
    env: LocalEnv = process.env,
): EmailOutboxRecord {
    const db = getLocalDatabase(env);
    const id = insertEmailOutboxJobRow(db, input);

    return getEmailOutboxJobById(id, env)!;
}

export type ReserveEmailOutboxSlotResult =
    | { ok: true; job: EmailOutboxRecord; activeCount: number }
    | { ok: false; reason: "limit_reached"; activeCount: number };

export function reserveEmailOutboxSlotAndCreateJob(
    input: CreateEmailOutboxJobInput,
    maxPerSession: number,
    env: LocalEnv = process.env,
): ReserveEmailOutboxSlotResult {
    const db = getLocalDatabase(env);

    const tx = db.transaction((): ReserveEmailOutboxSlotResult => {
        const row = db
            .prepare(`
                SELECT COUNT(*) AS count
                FROM email_outbox
                WHERE download_session_id = ?
                  AND status IN ('queued', 'sending', 'sent')
            `)
            .get(input.downloadSessionId) as { count: number };

        if (row.count >= maxPerSession) {
            return {
                ok: false,
                reason: "limit_reached",
                activeCount: row.count,
            };
        }

        const id = insertEmailOutboxJobRow(db, input);
        const created = db
            .prepare("SELECT * FROM email_outbox WHERE id = ?")
            .get(id) as EmailOutboxRecord;

        return {
            ok: true,
            job: created,
            activeCount: row.count + 1,
        };
    });

    return tx.immediate();
}

export function getEmailOutboxJobById(
    id: string,
    env: LocalEnv = process.env,
): EmailOutboxRecord | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare("SELECT * FROM email_outbox WHERE id = ?")
        .get(id) as EmailOutboxRecord | undefined;

    return row ?? null;
}

export function listEmailOutboxJobs(
    options: { status?: EmailOutboxStatus; limit?: number } = {},
    env: LocalEnv = process.env,
): EmailOutboxRecord[] {
    const db = getLocalDatabase(env);
    const limit = options.limit ?? 100;

    if (options.status) {
        return db
            .prepare("SELECT * FROM email_outbox WHERE status = ? ORDER BY created_at ASC LIMIT ?")
            .all(options.status, limit) as EmailOutboxRecord[];
    }

    return db
        .prepare("SELECT * FROM email_outbox ORDER BY created_at DESC LIMIT ?")
        .all(limit) as EmailOutboxRecord[];
}

export function listPendingEmailOutboxJobs(
    limit = 50,
    env: LocalEnv = process.env,
): EmailOutboxRecord[] {
    const db = getLocalDatabase(env);
    return db
        .prepare(`
            SELECT * FROM email_outbox
            WHERE status IN ('queued', 'failed')
            ORDER BY created_at ASC
            LIMIT ?
        `)
        .all(limit) as EmailOutboxRecord[];
}

export function countActiveEmailJobsForSession(
    downloadSessionId: string,
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);
    const row = db
        .prepare(`
            SELECT COUNT(*) AS count
            FROM email_outbox
            WHERE download_session_id = ?
              AND status IN ('queued', 'sending', 'sent')
        `)
        .get(downloadSessionId) as { count: number };

    return row.count;
}

export type UpdateEmailOutboxJobInput = {
    status?: EmailOutboxStatus;
    attemptCount?: number;
    incrementAttemptCount?: boolean;
    lastAttemptAt?: string | null;
    nextAttemptAt?: string | null;
    providerMessageId?: string | null;
    errorMessage?: string | null;
    deleteAfter?: string | null;
    sentAt?: string | null;
    stripMode?: string | null;
    imageAttachmentKey?: string | null;
    videoAttachmentKey?: string | null;
};

export function updateEmailOutboxJob(
    id: string,
    updates: UpdateEmailOutboxJobInput,
    env: LocalEnv = process.env,
): EmailOutboxRecord | null {
    const db = getLocalDatabase(env);
    const clauses: string[] = [];
    const params: Record<string, unknown> = { id, updated_at: nowIso() };

    if (updates.status !== undefined) {
        clauses.push("status = @status");
        params.status = updates.status;
    }
    if (updates.incrementAttemptCount) {
        clauses.push("attempt_count = attempt_count + 1");
    } else if (updates.attemptCount !== undefined) {
        clauses.push("attempt_count = @attempt_count");
        params.attempt_count = updates.attemptCount;
    }
    if (updates.lastAttemptAt !== undefined) {
        clauses.push("last_attempt_at = @last_attempt_at");
        params.last_attempt_at = updates.lastAttemptAt;
    }
    if (updates.nextAttemptAt !== undefined) {
        clauses.push("next_attempt_at = @next_attempt_at");
        params.next_attempt_at = updates.nextAttemptAt;
    }
    if (updates.providerMessageId !== undefined) {
        clauses.push("provider_message_id = @provider_message_id");
        params.provider_message_id = updates.providerMessageId;
    }
    if (updates.errorMessage !== undefined) {
        clauses.push("error_message = @error_message");
        params.error_message = updates.errorMessage;
    }
    if (updates.deleteAfter !== undefined) {
        clauses.push("delete_after = @delete_after");
        params.delete_after = updates.deleteAfter;
    }
    if (updates.sentAt !== undefined) {
        clauses.push("sent_at = @sent_at");
        params.sent_at = updates.sentAt;
    }
    if (updates.stripMode !== undefined) {
        clauses.push("strip_mode = @strip_mode");
        params.strip_mode = updates.stripMode;
    }
    if (updates.imageAttachmentKey !== undefined) {
        clauses.push("image_attachment_key = @image_attachment_key");
        params.image_attachment_key = updates.imageAttachmentKey;
    }
    if (updates.videoAttachmentKey !== undefined) {
        clauses.push("video_attachment_key = @video_attachment_key");
        params.video_attachment_key = updates.videoAttachmentKey;
    }

    if (clauses.length === 0) {
        return getEmailOutboxJobById(id, env);
    }

    clauses.push("updated_at = @updated_at");

    const result = db
        .prepare(`UPDATE email_outbox SET ${clauses.join(", ")} WHERE id = @id`)
        .run(params);

    if (result.changes === 0) {
        return null;
    }

    return getEmailOutboxJobById(id, env);
}

export function countDueEmailOutboxJobs(
    options: { nowIso?: string; force?: boolean } = {},
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);
    const currentIso = options.nowIso ?? nowIso();

    if (options.force) {
        const row = db
            .prepare("SELECT COUNT(*) AS count FROM email_outbox WHERE status IN ('queued', 'failed')")
            .get() as { count: number };
        return row.count;
    }

    const row = db
        .prepare(`
            SELECT COUNT(*) AS count
            FROM email_outbox
            WHERE status = 'queued'
               OR (status = 'failed' AND (next_attempt_at IS NULL OR next_attempt_at <= ?))
        `)
        .get(currentIso) as { count: number };

    return row.count;
}

export function claimDueEmailOutboxJobs(
    options: { nowIso?: string; limit?: number; force?: boolean; excludeIds?: readonly string[] } = {},
    env: LocalEnv = process.env,
): EmailOutboxRecord[] {
    const db = getLocalDatabase(env);
    const currentIso = options.nowIso ?? nowIso();
    const limit = Math.max(1, options.limit ?? 25);
    const force = Boolean(options.force);
    const excludeIds = (options.excludeIds ?? []).filter(
        (id): id is string => typeof id === "string" && id.length > 0,
    );

    const tx = db.transaction((): EmailOutboxRecord[] => {
        const excludeClause = excludeIds.length > 0
            ? `AND id NOT IN (${excludeIds.map(() => "?").join(", ")})`
            : "";

        const candidates = force
            ? (db
                .prepare(`
                    SELECT id FROM email_outbox
                    WHERE status IN ('queued', 'failed')
                      ${excludeClause}
                    ORDER BY created_at ASC, rowid ASC
                    LIMIT ?
                `)
                .all(...excludeIds, limit) as Array<{ id: string }>)
            : (db
                .prepare(`
                    SELECT id FROM email_outbox
                    WHERE (
                        status = 'queued'
                        OR (status = 'failed' AND (next_attempt_at IS NULL OR next_attempt_at <= ?))
                    )
                      ${excludeClause}
                    ORDER BY created_at ASC, rowid ASC
                    LIMIT ?
                `)
                .all(currentIso, ...excludeIds, limit) as Array<{ id: string }>);

        if (candidates.length === 0) {
            return [];
        }

        const updateStmt = db.prepare(`
            UPDATE email_outbox
            SET status = 'sending',
                attempt_count = attempt_count + 1,
                last_attempt_at = @now,
                next_attempt_at = NULL,
                updated_at = @now
            WHERE id = @id
              AND status IN ('queued', 'failed')
        `);
        const selectStmt = db.prepare("SELECT * FROM email_outbox WHERE id = ?");
        const claimed: EmailOutboxRecord[] = [];

        for (const candidate of candidates) {
            const updated = updateStmt.run({ id: candidate.id, now: currentIso });
            if (updated.changes > 0) {
                const row = selectStmt.get(candidate.id) as EmailOutboxRecord | undefined;
                if (row) {
                    claimed.push(row);
                }
            }
        }

        return claimed;
    });

    return tx.immediate();
}

export function recoverStaleSendingEmailOutboxJobs(
    staleBeforeIso: string | null = null,
    currentIso: string = nowIso(),
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);

    if (staleBeforeIso === null) {
        const result = db
            .prepare(`
                UPDATE email_outbox
                SET status = 'queued',
                    next_attempt_at = NULL,
                    error_message = COALESCE(error_message, 'Recovered interrupted delivery attempt.'),
                    updated_at = ?
                WHERE status = 'sending'
            `)
            .run(currentIso);

        return result.changes;
    }

    const result = db
        .prepare(`
            UPDATE email_outbox
            SET status = 'queued',
                next_attempt_at = NULL,
                error_message = COALESCE(error_message, 'Recovered stale delivery attempt.'),
                updated_at = ?
            WHERE status = 'sending'
              AND updated_at <= ?
        `)
        .run(currentIso, staleBeforeIso);

    return result.changes;
}

export function getEmailOutboxSummary(
    env: LocalEnv = process.env,
): EmailOutboxSummary {
    const db = getLocalDatabase(env);
    const rows = db
        .prepare("SELECT status, COUNT(*) AS count FROM email_outbox GROUP BY status")
        .all() as Array<{ status: EmailOutboxStatus; count: number }>;

    const summary: EmailOutboxSummary = {
        queued: 0,
        sending: 0,
        sent: 0,
        failed: 0,
        total: 0,
    };

    for (const row of rows) {
        if (row.status in summary) {
            summary[row.status] = row.count;
            summary.total += row.count;
        }
    }

    return summary;
}

export function listExpiredEmailOutboxJobs(
    now: string = nowIso(),
    limit = 200,
    env: LocalEnv = process.env,
): EmailOutboxRecord[] {
    const db = getLocalDatabase(env);
    return db
        .prepare(`
            SELECT * FROM email_outbox
            WHERE delete_after IS NOT NULL
              AND delete_after <= ?
              AND status != 'queued'
              AND status != 'sending'
            ORDER BY delete_after ASC
            LIMIT ?
        `)
        .all(now, limit) as EmailOutboxRecord[];
}

export function deleteEmailOutboxJob(
    id: string,
    env: LocalEnv = process.env,
): boolean {
    const db = getLocalDatabase(env);
    const result = db.prepare("DELETE FROM email_outbox WHERE id = ?").run(id);
    return result.changes > 0;
}

// ============================================================================
// App Settings
// ============================================================================

export function getAppSetting(
    key: string,
    env: LocalEnv = process.env,
): string | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare("SELECT value FROM app_settings WHERE key = ?")
        .get(key) as { value: string } | undefined;

    return row?.value ?? null;
}

export function setAppSetting(
    key: string,
    value: string,
    env: LocalEnv = process.env,
): AppSettingRecord {
    const db = getLocalDatabase(env);
    const updatedAt = nowIso();

    db.prepare(`
        INSERT INTO app_settings (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
            value = excluded.value,
            updated_at = excluded.updated_at
    `).run(key, value, updatedAt);

    return { key, value, updated_at: updatedAt };
}

export function getAppSettingJson<T>(
    key: string,
    fallback: T,
    env: LocalEnv = process.env,
): T {
    const raw = getAppSetting(key, env);

    if (raw === null) {
        return fallback;
    }

    try {
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

export function setAppSettingJson(
    key: string,
    value: unknown,
    env: LocalEnv = process.env,
): AppSettingRecord {
    return setAppSetting(key, JSON.stringify(value), env);
}

export function deleteAppSetting(
    key: string,
    env: LocalEnv = process.env,
): boolean {
    const db = getLocalDatabase(env);
    const result = db.prepare("DELETE FROM app_settings WHERE key = ?").run(key);
    return result.changes > 0;
}

export function getAllAppSettings(
    env: LocalEnv = process.env,
): Record<string, string> {
    const db = getLocalDatabase(env);
    const rows = db
        .prepare("SELECT key, value FROM app_settings ORDER BY key ASC")
        .all() as Array<{ key: string; value: string }>;

    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export function getOrCreateLocalSecret(
    settingKey: string,
    env: LocalEnv = process.env,
): string {
    const db = getLocalDatabase(env);

    const tx = db.transaction((key: string): string => {
        const existing = db
            .prepare("SELECT value FROM app_settings WHERE key = ?")
            .get(key) as { value: string } | undefined;

        if (existing?.value) {
            return existing.value;
        }

        const generated = crypto.randomBytes(32).toString("hex");
        db.prepare(
            "INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)",
        ).run(key, generated, nowIso());

        return generated;
    });

    return tx.immediate(settingKey);
}

// ============================================================================
// Local Security Rate Limits
// ============================================================================

export function consumeLocalRateLimit(
    {
        dimension,
        keyHash,
        limit,
        windowSeconds,
        now = new Date(),
    }: {
        dimension: RateLimitDimension;
        keyHash: string;
        limit: number;
        windowSeconds: number;
        now?: Date;
    },
    env: LocalEnv = process.env,
): boolean {
    if (limit < 1 || windowSeconds < 1 || windowSeconds > 86400) {
        throw new Error("Invalid rate limit configuration.");
    }

    const db = getLocalDatabase(env);
    const nowTimestamp = now.toISOString();
    const pruneBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const windowStart = new Date(now.getTime() - windowSeconds * 1000).toISOString();

    const tx = db.transaction((): boolean => {
        db.prepare(`
            DELETE FROM security_rate_limit_events
            WHERE dimension = ? AND key_hash = ? AND created_at < ?
        `).run(dimension, keyHash, pruneBefore);

        const row = db
            .prepare(`
                SELECT COUNT(*) AS count
                FROM security_rate_limit_events
                WHERE dimension = ? AND key_hash = ? AND created_at >= ?
            `)
            .get(dimension, keyHash, windowStart) as { count: number };

        if (row.count >= limit) {
            return false;
        }

        db.prepare(`
            INSERT INTO security_rate_limit_events (dimension, key_hash, created_at)
            VALUES (?, ?, ?)
        `).run(dimension, keyHash, nowTimestamp);

        return true;
    });

    return tx.immediate();
}

export function pruneOldRateLimitEvents(
    olderThanIso: string = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    env: LocalEnv = process.env,
): number {
    const db = getLocalDatabase(env);
    const result = db
        .prepare("DELETE FROM security_rate_limit_events WHERE created_at < ?")
        .run(olderThanIso);
    return result.changes;
}

// ============================================================================
// Event Backup Records
// ============================================================================

export type UpsertEventBackupRecordInput = {
    id?: string;
    assetId?: string | null;
    mediaType: EventBackupMediaType;
    mimeType: string;
    contentHash: string;
    dedupeKey?: string | null;
    sourceUpdatedAt?: string | null;
    destinationDir: string;
    eventDate: string;
    filename: string;
    backupPath: string;
    sizeBytes: number;
    replaceMissingRecordId?: string | null;
    createdAt?: string;
};

export function findEventBackupByContentHash(
    {
        destinationDir,
        eventDate,
        mediaType,
        contentHash,
    }: {
        destinationDir: string;
        eventDate: string;
        mediaType: EventBackupMediaType;
        contentHash: string;
    },
    env: LocalEnv = process.env,
): EventBackupRecord | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare(`
            SELECT * FROM event_backup_records
            WHERE destination_dir = ?
              AND event_date = ?
              AND media_type = ?
              AND content_hash = ?
            LIMIT 1
        `)
        .get(destinationDir, eventDate, mediaType, contentHash) as EventBackupRecord | undefined;

    return row ?? null;
}

export function findEventBackupByDedupeKey(
    {
        destinationDir,
        eventDate,
        mediaType,
        dedupeKey,
    }: {
        destinationDir: string;
        eventDate: string;
        mediaType?: EventBackupMediaType;
        dedupeKey: string;
    },
    env: LocalEnv = process.env,
): EventBackupRecord | null {
    const db = getLocalDatabase(env);

    if (mediaType) {
        const row = db
            .prepare(`
                SELECT * FROM event_backup_records
                WHERE destination_dir = ?
                  AND event_date = ?
                  AND media_type = ?
                  AND dedupe_key = ?
                ORDER BY updated_at DESC
                LIMIT 1
            `)
            .get(destinationDir, eventDate, mediaType, dedupeKey) as EventBackupRecord | undefined;

        return row ?? null;
    }

    const row = db
        .prepare(`
            SELECT * FROM event_backup_records
            WHERE destination_dir = ?
              AND event_date = ?
              AND dedupe_key = ?
            ORDER BY updated_at DESC
            LIMIT 1
        `)
        .get(destinationDir, eventDate, dedupeKey) as EventBackupRecord | undefined;

    return row ?? null;
}

export function findEventBackupByAssetVersion(
    {
        assetId,
        destinationDir,
        eventDate,
        mediaType,
        sourceUpdatedAt,
    }: {
        assetId: string;
        destinationDir: string;
        eventDate: string;
        mediaType: EventBackupMediaType;
        sourceUpdatedAt: string;
    },
    env: LocalEnv = process.env,
): EventBackupRecord | null {
    const db = getLocalDatabase(env);
    const row = db
        .prepare(`
            SELECT * FROM event_backup_records
            WHERE asset_id = ?
              AND destination_dir = ?
              AND event_date = ?
              AND media_type = ?
              AND source_updated_at = ?
            ORDER BY updated_at DESC
            LIMIT 1
        `)
        .get(assetId, destinationDir, eventDate, mediaType, sourceUpdatedAt) as EventBackupRecord | undefined;

    return row ?? null;
}

export function recordEventBackup(
    input: UpsertEventBackupRecordInput,
    env: LocalEnv = process.env,
): { record: EventBackupRecord; inserted: boolean; conflict: boolean } {
    const db = getLocalDatabase(env);
    const id = input.id ?? crypto.randomUUID();
    const timestamp = input.createdAt ?? nowIso();

    const tx = db.transaction((): { record: EventBackupRecord; inserted: boolean; conflict: boolean } => {
        const existing = db
            .prepare(`
                SELECT * FROM event_backup_records
                WHERE destination_dir = ?
                  AND event_date = ?
                  AND media_type = ?
                  AND content_hash = ?
                LIMIT 1
            `)
            .get(
                input.destinationDir,
                input.eventDate,
                input.mediaType,
                input.contentHash,
            ) as EventBackupRecord | undefined;

        if (existing) {
            const isRecoveringMissingFile = Boolean(
                input.replaceMissingRecordId && existing.id === input.replaceMissingRecordId,
            );

            if (isRecoveringMissingFile) {
                db.prepare(`
                    UPDATE event_backup_records
                    SET asset_id = COALESCE(@asset_id, asset_id),
                        dedupe_key = COALESCE(@dedupe_key, dedupe_key),
                        source_updated_at = COALESCE(@source_updated_at, source_updated_at),
                        filename = @filename,
                        backup_path = @backup_path,
                        size_bytes = @size_bytes,
                        updated_at = @updated_at
                    WHERE id = @id
                `).run({
                    id: existing.id,
                    asset_id: input.assetId ?? null,
                    dedupe_key: input.dedupeKey ?? null,
                    source_updated_at: input.sourceUpdatedAt ?? null,
                    filename: input.filename,
                    backup_path: input.backupPath,
                    size_bytes: input.sizeBytes,
                    updated_at: timestamp,
                });
            } else {
                db.prepare(`
                    UPDATE event_backup_records
                    SET asset_id = COALESCE(@asset_id, asset_id),
                        dedupe_key = COALESCE(@dedupe_key, dedupe_key),
                        source_updated_at = COALESCE(@source_updated_at, source_updated_at),
                        updated_at = @updated_at
                    WHERE id = @id
                `).run({
                    id: existing.id,
                    asset_id: input.assetId ?? null,
                    dedupe_key: input.dedupeKey ?? null,
                    source_updated_at: input.sourceUpdatedAt ?? null,
                    updated_at: timestamp,
                });
            }

            const updated = db
                .prepare("SELECT * FROM event_backup_records WHERE id = ?")
                .get(existing.id) as EventBackupRecord;

            return { record: updated, inserted: false, conflict: !isRecoveringMissingFile };
        }

        db.prepare(`
            INSERT INTO event_backup_records (
                id, asset_id, media_type, mime_type, content_hash,
                dedupe_key, source_updated_at, destination_dir, event_date,
                filename, backup_path, size_bytes, created_at, updated_at
            )
            VALUES (
                @id, @asset_id, @media_type, @mime_type, @content_hash,
                @dedupe_key, @source_updated_at, @destination_dir, @event_date,
                @filename, @backup_path, @size_bytes, @created_at, @updated_at
            )
        `).run({
            id,
            asset_id: input.assetId ?? null,
            media_type: input.mediaType,
            mime_type: input.mimeType,
            content_hash: input.contentHash,
            dedupe_key: input.dedupeKey ?? null,
            source_updated_at: input.sourceUpdatedAt ?? null,
            destination_dir: input.destinationDir,
            event_date: input.eventDate,
            filename: input.filename,
            backup_path: input.backupPath,
            size_bytes: input.sizeBytes,
            created_at: timestamp,
            updated_at: timestamp,
        });

        const created = db
            .prepare("SELECT * FROM event_backup_records WHERE id = ?")
            .get(id) as EventBackupRecord;

        return { record: created, inserted: true, conflict: false };
    });

    return tx.immediate();
}

export function attachEventBackupMetadata(
    id: string,
    updates: {
        assetId?: string | null;
        dedupeKey?: string | null;
        sourceUpdatedAt?: string | null;
    },
    env: LocalEnv = process.env,
): EventBackupRecord | null {
    const db = getLocalDatabase(env);
    const clauses: string[] = [];
    const params: Record<string, unknown> = { id, updated_at: nowIso() };

    if (updates.assetId !== undefined && updates.assetId !== null) {
        clauses.push("asset_id = @asset_id");
        params.asset_id = updates.assetId;
    }
    if (updates.dedupeKey !== undefined && updates.dedupeKey !== null) {
        clauses.push("dedupe_key = @dedupe_key");
        params.dedupe_key = updates.dedupeKey;
    }
    if (updates.sourceUpdatedAt !== undefined && updates.sourceUpdatedAt !== null) {
        clauses.push("source_updated_at = @source_updated_at");
        params.source_updated_at = updates.sourceUpdatedAt;
    }

    if (clauses.length === 0) {
        const existing = db
            .prepare("SELECT * FROM event_backup_records WHERE id = ?")
            .get(id) as EventBackupRecord | undefined;
        return existing ?? null;
    }

    clauses.push("updated_at = @updated_at");

    const result = db
        .prepare(`UPDATE event_backup_records SET ${clauses.join(", ")} WHERE id = @id`)
        .run(params);

    if (result.changes === 0) {
        return null;
    }

    const row = db
        .prepare("SELECT * FROM event_backup_records WHERE id = ?")
        .get(id) as EventBackupRecord | undefined;
    return row ?? null;
}

export function listRecentEventBackupRecords(
    options: { eventDate?: string; destinationDir?: string; limit?: number } = {},
    env: LocalEnv = process.env,
): EventBackupRecord[] {
    const db = getLocalDatabase(env);
    const limit = Math.max(1, Math.min(options.limit ?? 50, 200));
    const where: string[] = [];
    const params: unknown[] = [];

    if (options.eventDate) {
        where.push("event_date = ?");
        params.push(options.eventDate);
    }

    if (options.destinationDir) {
        where.push("destination_dir = ?");
        params.push(options.destinationDir);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    return db
        .prepare(`
            SELECT * FROM event_backup_records
            ${whereSql}
            ORDER BY created_at DESC, rowid DESC
            LIMIT ?
        `)
        .all(...params, limit) as EventBackupRecord[];
}

export function getEventBackupCountSummary(
    options: { eventDate?: string; destinationDir?: string } = {},
    env: LocalEnv = process.env,
): EventBackupCountSummary {
    const db = getLocalDatabase(env);
    const where: string[] = [];
    const params: unknown[] = [];

    if (options.eventDate) {
        where.push("event_date = ?");
        params.push(options.eventDate);
    }

    if (options.destinationDir) {
        where.push("destination_dir = ?");
        params.push(options.destinationDir);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const rows = db
        .prepare(`
            SELECT media_type, COUNT(*) AS count, COALESCE(SUM(size_bytes), 0) AS total_bytes
            FROM event_backup_records
            ${whereSql}
            GROUP BY media_type
        `)
        .all(...params) as Array<{
            media_type: EventBackupMediaType;
            count: number;
            total_bytes: number;
        }>;

    const summary: EventBackupCountSummary = {
        total: 0,
        images: 0,
        videos: 0,
        totalBytes: 0,
    };

    for (const row of rows) {
        summary.total += row.count;
        summary.totalBytes += row.total_bytes;
        if (row.media_type === "final_image") {
            summary.images += row.count;
        } else if (row.media_type === "video") {
            summary.videos += row.count;
        }
    }

    return summary;
}
