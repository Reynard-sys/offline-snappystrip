create type app_role as enum ('print_operator');

create table user_roles (
    user_id uuid not null references auth.users(id) on delete cascade,
    role app_role not null,
    created_at timestamptz not null default now(),
    primary key (user_id, role)
);

alter table user_roles enable row level security;

create or replace function has_app_role(requested_role app_role)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
    select exists (
        select 1
        from public.user_roles
        where user_id = auth.uid()
            and role = requested_role
    );
$$;

revoke all on function has_app_role(app_role) from public;
grant execute on function has_app_role(app_role) to authenticated;
grant execute on function has_app_role(app_role) to service_role;

insert into user_roles (user_id, role)
select id, 'print_operator'::app_role
from auth.users
where id in (
    '66b4fbc1-abaa-401d-96de-f0d2a9d0f137'::uuid,
    '15b64f3f-b6bc-4d2e-877c-85ab4ac447dd'::uuid
)
on conflict (user_id, role) do nothing;
