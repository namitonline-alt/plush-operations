-- Plush (Raj Nirmal) Operations App — database setup
-- Run once in Supabase → SQL Editor. Safe to re-run.

create extension if not exists pgcrypto with schema extensions;

-- 1. People who can log in
create table if not exists public.profiles(
  id uuid primary key references auth.users on delete cascade,
  username text unique not null,
  name text,
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- 2. All app data: one row per record (collection + id + JSON)
create table if not exists public.docs(
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key(col,id)
);
alter table public.docs enable row level security;
alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 3. Helper checks
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path=public as
$$ select coalesce((select is_owner from profiles where id=auth.uid()),false) $$;
create or replace function public.has_access() returns boolean language sql stable security definer set search_path=public as
$$ select is_owner() or exists(select 1 from docs where col='access' and id=auth.uid()::text) $$;
create or replace function public.can_write() returns boolean language sql stable security definer set search_path=public as
$$ select is_owner() or exists(select 1 from docs where col='access' and id=auth.uid()::text and not coalesce((data->>'viewOnly')::boolean,false)) $$;
create or replace function public.has_mod(m text) returns boolean language sql stable security definer set search_path=public as
$$ select is_owner() or exists(select 1 from docs where col='access' and id=auth.uid()::text and coalesce(data->'modules','[]'::jsonb) ? m) $$;

-- 4. Who may read / write what
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  is_owner()
  or (col in ('members','access') and id=auth.uid()::text)
  or (col='access' and has_access())
  or (col in ('expenses') and has_mod('pl'))
  or (col not in ('members','access','expenses') and has_access())
);
drop policy if exists docs_ins on public.docs;
create policy docs_ins on public.docs for insert to authenticated with check (
  is_owner()
  or (col='members' and id=auth.uid()::text)
  or (col in ('expenses') and can_write() and has_mod('pl'))
  or (col not in ('members','access','expenses') and can_write())
);
drop policy if exists docs_upd on public.docs;
create policy docs_upd on public.docs for update to authenticated using (
  is_owner()
  or (col='members' and id=auth.uid()::text)
  or (col in ('expenses') and can_write() and has_mod('pl'))
  or (col not in ('members','access','expenses') and can_write())
);
drop policy if exists docs_del on public.docs;
create policy docs_del on public.docs for delete to authenticated using (
  is_owner() or (col not in ('members','access','expenses','config') and can_write()) or (col='expenses' and can_write() and has_mod('pl'))
);

drop policy if exists prof_read on public.profiles;
create policy prof_read on public.profiles for select to authenticated using (id=auth.uid() or is_owner());
drop policy if exists prof_upd on public.profiles;
create policy prof_upd on public.profiles for update to authenticated using (id=auth.uid() or is_owner()) with check (id=auth.uid() or is_owner());

-- 5. New sign-up → profile. The very first person to sign up becomes the owner.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id,username,name,is_owner)
  values(new.id,
         lower(coalesce(new.raw_user_meta_data->>'username',split_part(new.email,'@',1))),
         coalesce(new.raw_user_meta_data->>'name',''),
         not exists(select 1 from profiles));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 6. Owner can reset any staff member's password from inside the app
create or replace function public.owner_set_password(uid uuid, new_password text) returns void language plpgsql security definer set search_path=public, extensions as $$
begin
  if not is_owner() then raise exception 'Only the owner can reset passwords'; end if;
  if length(new_password) < 6 then raise exception 'Password must be at least 6 characters'; end if;
  update auth.users set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')), updated_at=now() where id=uid;
end $$;
revoke all on function public.owner_set_password(uuid,text) from public, anon;
grant execute on function public.owner_set_password(uuid,text) to authenticated;

-- 7. Owner can list everyone who signed up (user id, name, username)
create or replace function public.owner_list_users() returns table(id uuid, username text, name text, is_owner boolean, created_at timestamptz) language sql stable security definer set search_path=public as
$$ select id,username,name,is_owner,created_at from profiles where is_owner() order by created_at $$;
grant execute on function public.owner_list_users() to authenticated;

-- 7b. Owner can delete a staff login (duplicates / people who left). History keeps the name.
create or replace function public.owner_delete_user(uid uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_owner() then raise exception 'Only the owner can delete logins'; end if;
  if uid = auth.uid() then raise exception 'You cannot delete your own login'; end if;
  if exists (select 1 from profiles where id = uid and is_owner) then raise exception 'An owner login cannot be deleted here'; end if;
  delete from docs where col in ('access','members') and id = uid::text;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.owner_delete_user(uuid) from public, anon;
grant execute on function public.owner_delete_user(uuid) to authenticated;

-- 8. Activity log: who did what, when (owner can read)
create table if not exists public.activity(
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid not null default auth.uid(),
  username text, name text,
  col text, doc_id text, action text, label text
);
alter table public.activity enable row level security;
create index if not exists activity_at on public.activity(at desc);
drop policy if exists act_ins on public.activity;
create policy act_ins on public.activity for insert to authenticated with check (user_id = auth.uid() and has_access());
drop policy if exists act_read on public.activity;
create policy act_read on public.activity for select to authenticated using (is_owner());

-- 9. Sign-up with user ID + password (no e-mail): creates a confirmed login directly
create or replace function public.app_signup(p_username text, p_password text, p_name text) returns void
language plpgsql security definer set search_path=public, extensions as $$
declare nid uuid := gen_random_uuid(); em text;
begin
  p_username := lower(trim(coalesce(p_username,'')));
  if p_username !~ '^[a-z0-9._-]{3,30}$' then raise exception 'User ID: 3–30 letters, numbers, dot, dash or underscore.'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'Password must be at least 6 characters'; end if;
  em := p_username || '@staff.plush.app';
  if exists(select 1 from auth.users where email = em) then raise exception 'That user ID is taken. Choose another.'; end if;
  insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
  values('00000000-0000-0000-0000-000000000000',nid,'authenticated','authenticated',em,extensions.crypt(p_password,extensions.gen_salt('bf')),now(),
         '{"provider":"email","providers":["email"]}'::jsonb,jsonb_build_object('username',p_username,'name',coalesce(trim(p_name),'')),now(),now(),'','','','');
  insert into auth.identities(id,user_id,provider_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
  values(gen_random_uuid(),nid,nid::text,jsonb_build_object('sub',nid::text,'email',em,'email_verified',true),'email',now(),now(),now());
end $$;
revoke all on function public.app_signup(text,text,text) from public;
grant execute on function public.app_signup(text,text,text) to anon, authenticated;
create index if not exists docs_col on public.docs(col);
