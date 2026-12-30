-- +Night: base de datos de perfiles, grupos, chat, favoritos y estilos votados.
-- Pégalo entero en Supabase > SQL Editor y pulsa Run. Se puede ejecutar más de una vez sin perder datos.

-- ---------- Tablas ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  avatar text not null default '🌙' check (char_length(avatar) <= 16),
  updated_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  emoji text not null default '🪩' check (char_length(emoji) <= 16),
  invite_code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user on public.group_members (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid default auth.uid() references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  venues jsonb check (venues is null or (
    jsonb_typeof(venues) = 'array' and jsonb_array_length(venues) between 1 and 6 and pg_column_size(venues) < 20000
  )),
  created_at timestamptz not null default clock_timestamp(),
  check (btrim(body) <> '' or venues is not null)
);
create index if not exists messages_group_time on public.messages (group_id, created_at desc);

create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venue_id text not null check (char_length(venue_id) <= 40),
  venue jsonb not null check (pg_column_size(venue) < 8000),
  created_at timestamptz not null default now(),
  primary key (user_id, venue_id)
);

create table if not exists public.venue_tags (
  venue_id text not null check (venue_id ~ '^[nwr][0-9]{1,18}$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tag text not null check (char_length(tag) between 2 and 30),
  primary key (venue_id, user_id, tag)
);

-- ---------- Funciones de apoyo ----------
create or replace function public.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = auth.uid());
$$;

create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create or replace function public.create_group(group_name text, group_emoji text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
  letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from public.group_members where user_id = auth.uid()) >= 50 then raise exception 'too_many_groups'; end if;
  insert into public.profiles (id) values (auth.uid()) on conflict (id) do nothing;
  loop
    select string_agg(substr(letters, 1 + (get_byte(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 0) % 31), 1), '')
      into code from generate_series(1, 8);
    begin
      insert into public.groups (name, emoji, invite_code, created_by)
        values (btrim(group_name), group_emoji, code, auth.uid()) returning id into gid;
      exit;
    exception when unique_violation then null;
    end;
  end loop;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

create or replace function public.join_group(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select g.id into gid from public.groups g
    where g.invite_code = upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')) for update;
  if gid is null then raise exception 'invalid_code'; end if;
  if exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = auth.uid()) then return gid; end if;
  if (select count(*) from public.group_members m where m.group_id = gid) >= 100 then raise exception 'group_full'; end if;
  insert into public.profiles (id) values (auth.uid()) on conflict (id) do nothing;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

create or replace function public.my_groups()
returns table (id uuid, name text, emoji text, invite_code text, created_by uuid, member_count bigint, last_body text, last_venue text, last_author text, last_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select g.id, g.name, g.emoji, g.invite_code, g.created_by,
    (select count(*) from public.group_members m where m.group_id = g.id),
    l.body, l.venues -> 0 ->> 'name', p.name, l.created_at
  from public.groups g
  left join lateral (
    select * from public.messages x where x.group_id = g.id order by x.created_at desc limit 1
  ) l on true
  left join public.profiles p on p.id = l.user_id
  order by coalesce(l.created_at, g.created_at) desc;
$$;

-- Solo devuelve recuentos, nunca quién votó qué.
create or replace function public.venue_tag_counts(ids text[])
returns table (venue_id text, tag text, votes bigint)
language sql stable security definer set search_path = '' as $$
  select t.venue_id, t.tag, count(*) from public.venue_tags t
  where t.venue_id = any (ids[1:600]) group by 1, 2 order by 3 desc;
$$;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Si se va quien creó el grupo, pasa a la persona más antigua. Si no queda nadie, el grupo se borra.
create or replace function public.after_member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
declare heir uuid;
begin
  select m.user_id into heir from public.group_members m where m.group_id = old.group_id order by m.joined_at limit 1;
  if heir is null then
    delete from public.groups g where g.id = old.group_id;
  else
    update public.groups g set created_by = heir
      where g.id = old.group_id and (g.created_by is null or g.created_by = old.user_id);
  end if;
  return null;
end $$;
drop trigger if exists member_left on public.group_members;
create trigger member_left after delete on public.group_members for each row execute function public.after_member_left();

-- ---------- Permisos ----------
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.messages enable row level security;
alter table public.favorites enable row level security;
alter table public.venue_tags enable row level security;

revoke all on public.profiles, public.groups, public.group_members, public.messages, public.favorites, public.venue_tags from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, delete on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;
grant select, delete on public.messages to authenticated;
grant insert (group_id, body, venues) on public.messages to authenticated;
grant select, insert, update, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.venue_tags to authenticated;

drop policy if exists "ver perfiles" on public.profiles;
create policy "ver perfiles" on public.profiles for select to authenticated using (id = auth.uid() or public.shares_group(id));
drop policy if exists "crear mi perfil" on public.profiles;
create policy "crear mi perfil" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "editar mi perfil" on public.profiles;
create policy "editar mi perfil" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "ver mis grupos" on public.groups;
create policy "ver mis grupos" on public.groups for select to authenticated using (public.is_member(id));
drop policy if exists "borrar mi grupo" on public.groups;
create policy "borrar mi grupo" on public.groups for delete to authenticated using (created_by = auth.uid());

drop policy if exists "ver miembros" on public.group_members;
create policy "ver miembros" on public.group_members for select to authenticated using (public.is_member(group_id));
drop policy if exists "salir o expulsar" on public.group_members;
create policy "salir o expulsar" on public.group_members for delete to authenticated using (
  user_id = auth.uid() or exists (select 1 from public.groups g where g.id = group_id and g.created_by = auth.uid())
);

drop policy if exists "leer el chat" on public.messages;
create policy "leer el chat" on public.messages for select to authenticated using (public.is_member(group_id));
drop policy if exists "escribir en el chat" on public.messages;
create policy "escribir en el chat" on public.messages for insert to authenticated with check (user_id = auth.uid() and public.is_member(group_id));
drop policy if exists "borrar mis mensajes" on public.messages;
create policy "borrar mis mensajes" on public.messages for delete to authenticated using (user_id = auth.uid());

drop policy if exists "mis favoritos" on public.favorites;
create policy "mis favoritos" on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "mis votos" on public.venue_tags;
create policy "mis votos" on public.venue_tags for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke execute on function public.is_member(uuid), public.shares_group(uuid), public.create_group(text, text), public.join_group(text),
  public.my_groups(), public.delete_my_account(), public.after_member_left(), public.venue_tag_counts(text[]) from public, anon;
grant execute on function public.is_member(uuid), public.shares_group(uuid), public.create_group(text, text), public.join_group(text),
  public.my_groups(), public.delete_my_account() to authenticated;
grant execute on function public.venue_tag_counts(text[]) to anon, authenticated;

-- ---------- Chat en tiempo real ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages')
  then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- Avisa a la API de que hay tablas nuevas.
notify pgrst, 'reload schema';
