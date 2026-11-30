export type SqliteMigration = {
    version: number;
    name: string;
    sql: string;
};

export const LOCAL_DB_MIGRATIONS: readonly SqliteMigration[] = [
    {
        version: 1,
        name: "001_initial_offline_schema",
        sql: `
CREATE TABLE IF NOT EXISTS media_assets (
    id TEXT PRIMARY KEY,
    owner_id TEXT NULL,
    bucket TEXT NOT NULL CHECK (bucket IN ('temp', 'collection', 'outbox')),
    object_key TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('final_image', 'video', 'custom_design')),
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
    source TEXT NOT NULL CHECK (source IN ('render', 'video', 'custom_design')),
    creator_session_hash TEXT NULL,
    expires_at TEXT NULL,
    deleted_at TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS media_assets_bucket_object_key_idx
    ON media_assets (bucket, object_key);
CREATE INDEX IF NOT EXISTS media_assets_expires_at_idx
    ON media_assets (expires_at)
    WHERE expires_at IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS media_assets_deleted_at_idx
    ON media_assets (deleted_at)
    WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS media_assets_owner_id_idx
    ON media_assets (owner_id)
    WHERE owner_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS media_assets_creator_session_hash_idx
    ON media_assets (creator_session_hash)
    WHERE creator_session_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS download_links (
    id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    secondary_asset_id TEXT NULL REFERENCES media_assets(id) ON DELETE SET NULL,
    owner_id TEXT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    purpose TEXT NOT NULL CHECK (purpose IN ('qr', 'email', 'direct')),
    expires_at TEXT NOT NULL,
    used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    max_uses INTEGER NULL CHECK (max_uses IS NULL OR max_uses > 0),
    signed_session_hash TEXT NULL,
    requester_ip_hash TEXT NULL,
    recipient_email_hash TEXT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS download_links_expires_at_idx
    ON download_links (expires_at);
CREATE INDEX IF NOT EXISTS download_links_asset_id_idx
    ON download_links (asset_id);
CREATE INDEX IF NOT EXISTS download_links_signed_session_hash_idx
    ON download_links (signed_session_hash)
    WHERE signed_session_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS download_links_recipient_email_hash_idx
    ON download_links (recipient_email_hash)
    WHERE recipient_email_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS saved_strips (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    name TEXT NOT NULL,
    editor_mode TEXT NOT NULL,
    selected_mode TEXT NOT NULL,
    final_strip_config TEXT NOT NULL,
    custom_design_asset_id TEXT NULL REFERENCES media_assets(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS saved_strips_owner_id_idx
    ON saved_strips (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS saved_strips_custom_design_asset_id_idx
    ON saved_strips (custom_design_asset_id)
    WHERE custom_design_asset_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS email_outbox (
    id TEXT PRIMARY KEY,
    download_link_id TEXT NULL REFERENCES download_links(id) ON DELETE SET NULL,
    asset_id TEXT NULL REFERENCES media_assets(id) ON DELETE SET NULL,
    download_session_id TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    recipient_email_hash TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    delivery_mode TEXT NOT NULL CHECK (
        delivery_mode IN (
            'image_attachment',
            'video_attachment',
            'image_and_video_attachment',
            'video_link',
            'image_attachment_video_link'
        )
    ),
    image_attachment_key TEXT NULL,
    image_mime_type TEXT NULL,
    image_filename TEXT NULL,
    video_attachment_key TEXT NULL,
    video_mime_type TEXT NULL,
    video_filename TEXT NULL,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed')),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    last_attempt_at TEXT NULL,
    provider_message_id TEXT NULL,
    error_message TEXT NULL,
    delete_after TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sent_at TEXT NULL
);

CREATE INDEX IF NOT EXISTS email_outbox_status_created_at_idx
    ON email_outbox (status, created_at ASC);
CREATE INDEX IF NOT EXISTS email_outbox_download_session_id_idx
    ON email_outbox (download_session_id);
CREATE INDEX IF NOT EXISTS email_outbox_delete_after_idx
    ON email_outbox (delete_after)
    WHERE delete_after IS NOT NULL;

CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS security_rate_limit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dimension TEXT NOT NULL CHECK (
        dimension IN ('ip', 'recipient', 'asset', 'creator_session', 'download_session')
    ),
    key_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS security_rate_limit_events_lookup_idx
    ON security_rate_limit_events (dimension, key_hash, created_at DESC);
`,
    },
    {
        version: 2,
        name: "002_email_outbox_metadata_and_backoff",
        sql: `
ALTER TABLE email_outbox ADD COLUMN strip_mode TEXT NULL;
ALTER TABLE email_outbox ADD COLUMN next_attempt_at TEXT NULL;

CREATE INDEX IF NOT EXISTS email_outbox_status_next_attempt_idx
    ON email_outbox (status, next_attempt_at, created_at ASC);
`,
    },
    {
        version: 3,
        name: "003_event_backup_archive",
        sql: `
CREATE TABLE IF NOT EXISTS event_backup_records (
    id TEXT PRIMARY KEY,
    asset_id TEXT NULL REFERENCES media_assets(id) ON DELETE SET NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('final_image', 'video')),
    mime_type TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    dedupe_key TEXT NULL,
    source_updated_at TEXT NULL,
    destination_dir TEXT NOT NULL,
    event_date TEXT NOT NULL,
    filename TEXT NOT NULL,
    backup_path TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS event_backup_records_content_unique_idx
    ON event_backup_records (destination_dir, event_date, media_type, content_hash);

CREATE INDEX IF NOT EXISTS event_backup_records_dedupe_key_idx
    ON event_backup_records (destination_dir, event_date, media_type, dedupe_key)
    WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS event_backup_records_asset_id_idx
    ON event_backup_records (asset_id)
    WHERE asset_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS event_backup_records_event_date_idx
    ON event_backup_records (event_date, created_at DESC);
`,
    },
];
