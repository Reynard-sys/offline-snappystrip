create extension if not exists pgcrypto;

create table media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid null references auth.users(id) on delete set null,
  bucket text not null,
  object_key text not null,
  media_type text not null check (media_type in ('final_image', 'video', 'custom_design')),
  mime_type text not null,
  size_bytes bigint not null default 0,
  source text not null check (source in ('render', 'video', 'custom_design')),
  expires_at timestamptz null,
  deleted_at timestamptz null,
  created_at timestamptz not null default now()
);

create table download_links (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references media_assets(id) on delete cascade,
  owner_id uuid null references auth.users(id) on delete set null,
  token_hash text not null unique,
  purpose text not null check (purpose in ('qr', 'email', 'direct')),
  expires_at timestamptz not null,
  used_count integer not null default 0,
  max_uses integer null,
  created_at timestamptz not null default now()
);

create table email_jobs (
  id uuid primary key default gen_random_uuid(),
  download_link_id uuid null references download_links(id) on delete cascade,
  asset_id uuid null references media_assets(id) on delete cascade,
  download_session_id text not null,
  recipient_email_hash text not null,
  recipient_email_encrypted text null,
  delivery_mode text not null check (delivery_mode in ('image_attachment', 'video_link', 'image_attachment_video_link')),
  status text not null check (status in ('queued', 'sent', 'failed')),
  provider_message_id text null,
  error_message text null,
  delete_after timestamptz not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz null
);

create table saved_strips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  editor_mode text not null,
  selected_mode text not null,
  final_strip_config jsonb not null,
  custom_design_asset_id uuid null references media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index media_assets_expires_at_idx on media_assets (expires_at) where expires_at is not null;
create index media_assets_owner_id_idx on media_assets (owner_id);
create index download_links_expires_at_idx on download_links (expires_at);
create index download_links_asset_id_idx on download_links (asset_id);
create index email_jobs_download_session_id_idx on email_jobs (download_session_id);
create index email_jobs_delete_after_idx on email_jobs (delete_after);
create index saved_strips_owner_id_idx on saved_strips (owner_id);

alter table media_assets enable row level security;
alter table download_links enable row level security;
alter table email_jobs enable row level security;
alter table saved_strips enable row level security;

create policy "Users can read own saved strips"
on saved_strips for select
using (auth.uid() = owner_id);

create policy "Users can insert own saved strips"
on saved_strips for insert
with check (auth.uid() = owner_id);

create policy "Users can update own saved strips"
on saved_strips for update
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

create policy "Users can delete own saved strips"
on saved_strips for delete
using (auth.uid() = owner_id);
