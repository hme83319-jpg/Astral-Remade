create type public.app_role as enum ('admin','moderator','user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_.-]{2,32}$'),
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles readable by signed in" on public.profiles for select to authenticated using (true);
create policy "update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create policy "roles readable by signed in" on public.user_roles for select to authenticated using (true);
create policy "admins grant roles" on public.user_roles for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "admins revoke roles" on public.user_roles for delete to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  admin_only_post boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.channels to authenticated;
grant all on public.channels to service_role;
alter table public.channels enable row level security;
create policy "channels readable" on public.channels for select to authenticated using (true);
create policy "admins create channels" on public.channels for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "admins delete channels" on public.channels for delete to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "messages readable" on public.messages for select to authenticated using (true);
create policy "post own messages" on public.messages for insert to authenticated with check (
  auth.uid() = user_id and (
    not (select admin_only_post from public.channels c where c.id = channel_id)
    or public.has_role(auth.uid(),'admin')
  )
);
create policy "delete own or moderate" on public.messages for delete to authenticated using (
  auth.uid() = user_id or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'moderator')
);
alter publication supabase_realtime add table public.messages;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare base text; candidate text; n int := 0;
begin
  base := regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1), 'user'), '[^a-zA-Z0-9_.-]', '', 'g');
  if char_length(base) < 2 then base := 'user' || base; end if;
  base := left(base, 28);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1; candidate := base || n;
  end loop;
  insert into public.profiles (id, username) values (new.id, candidate);
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

insert into public.channels (name, admin_only_post) values ('general', false), ('announcements', true);