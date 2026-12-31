create table if not exists public.members(
  user_id uuid primary key references auth.users on delete cascade,
  role text not null check(role in('team'))
);
create table if not exists public.needs(
  id bigint generated always as identity primary key,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
  kind text not null,
  area text not null check(length(area)<=60),
  detail text not null check(length(detail) between 1 and 500),
  urgent boolean not null default false,
  consent boolean not null default false,
  stage int not null default 0 check(stage between 0 and 2),
  sent_to text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.activities(
  id bigint generated always as identity primary key,
  sector text not null,
  what text not null,
  area text,
  day date not null default current_date,
  girls int default 0,
  boys int default 0,
  women int default 0,
  men int default 0,
  disability int default 0
);
create table if not exists public.notices(
  id bigint generated always as identity primary key,
  body text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.feedback(
  id bigint generated always as identity primary key,
  kind text not null,
  body text not null check(length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create schema if not exists private;
create or replace function private.is_team() returns boolean language sql stable security definer set search_path='' as
$$select exists(select 1 from public.members where user_id=(select auth.uid()) and role='team')$$;
grant usage on schema private to authenticated;
grant execute on function private.is_team() to authenticated;

alter table public.members enable row level security;
drop policy if exists own on public.members;
create policy own on public.members for select to authenticated using(user_id=(select auth.uid()));
grant select on public.members to authenticated;

do $$ declare t text; begin
  foreach t in array array['needs','activities','notices','feedback'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists team on public.%I',t);
    execute format('create policy team on public.%I for all to authenticated using((select private.is_team())) with check((select private.is_team()))',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  end loop;
end $$;

drop policy if exists public_read on public.notices;
create policy public_read on public.notices for select to anon using(true);
grant select on public.notices to anon;

create or replace function public.ask_help(p_kind text,p_area text,p_detail text,p_urgent boolean,p_consent boolean) returns text language sql security definer set search_path='' as
$$insert into public.needs(kind,area,detail,urgent,consent) values(p_kind,p_area,p_detail,p_urgent,p_consent) returning code$$;
create or replace function public.check_need(p_code text) returns table(id bigint,stage int,kind text) language sql stable security definer set search_path='' as
$$select n.id,n.stage,n.kind from public.needs n where n.code=p_code$$;
create or replace function public.send_feedback(p_kind text,p_body text) returns void language sql security definer set search_path='' as
$$insert into public.feedback(kind,body) values(p_kind,p_body)$$;
grant execute on function public.ask_help,public.check_need,public.send_feedback to anon,authenticated;
