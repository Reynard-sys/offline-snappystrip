alter table media_assets
add column if not exists creator_session_hash text null;

create index if not exists media_assets_creator_session_hash_idx
on media_assets (creator_session_hash)
where creator_session_hash is not null;

alter table download_links
add column if not exists signed_session_hash text null,
add column if not exists requester_ip_hash text null,
add column if not exists recipient_email_hash text null;

create index if not exists download_links_signed_session_hash_idx
on download_links (signed_session_hash)
where signed_session_hash is not null;

create index if not exists download_links_requester_ip_hash_idx
on download_links (requester_ip_hash)
where requester_ip_hash is not null;

create index if not exists download_links_recipient_email_hash_idx
on download_links (recipient_email_hash)
where recipient_email_hash is not null;

create table if not exists security_rate_limit_events (
  id bigint generated always as identity primary key,
  dimension text not null check (
    dimension in ('ip', 'recipient', 'asset', 'creator_session', 'download_session')
  ),
  key_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists security_rate_limit_events_lookup_idx
on security_rate_limit_events (dimension, key_hash, created_at desc);

alter table security_rate_limit_events enable row level security;

create or replace function consume_security_rate_limit(
  p_dimension text,
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_count integer;
  lock_key bigint;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate limit configuration';
  end if;

  lock_key := hashtextextended(p_dimension || ':' || p_key_hash, 0);
  perform pg_advisory_xact_lock(lock_key);

  delete from security_rate_limit_events
  where dimension = p_dimension
    and key_hash = p_key_hash
    and created_at < now() - interval '1 day';

  select count(*)::integer
  into current_count
  from security_rate_limit_events
  where dimension = p_dimension
    and key_hash = p_key_hash
    and created_at >= now() - make_interval(secs => p_window_seconds);

  if current_count >= p_limit then
    return false;
  end if;

  insert into security_rate_limit_events (dimension, key_hash)
  values (p_dimension, p_key_hash);

  return true;
end;
$$;

revoke all on function consume_security_rate_limit(text, text, integer, integer) from public;
grant execute on function consume_security_rate_limit(text, text, integer, integer) to service_role;

create or replace function consume_download_link(p_token_hash text)
returns table (
  id uuid,
  asset_id uuid,
  expires_at timestamptz,
  used_count integer,
  max_uses integer,
  signed_session_hash text,
  recipient_email_hash text
)
language sql
security definer
set search_path = public
as $$
  update download_links
  set used_count = download_links.used_count + 1
  where download_links.token_hash = p_token_hash
    and download_links.expires_at > now()
    and (
      download_links.max_uses is null
      or download_links.used_count < download_links.max_uses
    )
  returning
    download_links.id,
    download_links.asset_id,
    download_links.expires_at,
    download_links.used_count,
    download_links.max_uses,
    download_links.signed_session_hash,
    download_links.recipient_email_hash;
$$;

revoke all on function consume_download_link(text) from public;
grant execute on function consume_download_link(text) to service_role;
