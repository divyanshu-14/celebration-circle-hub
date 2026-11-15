-- Enums
create type public.app_role as enum ('admin', 'member');
create type public.party_status as enum ('draft', 'pending', 'approved', 'rejected', 'completed', 'cancelled');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- Roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Profiles: read own or admin" on public.profiles
  for select to authenticated
  using (auth.uid() = id or public.has_role(auth.uid(), 'admin'));
create policy "Profiles: update own" on public.profiles
  for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "Roles: read own or admin" on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Roles: admins grant" on public.user_roles
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));
create policy "Roles: admins revoke others" on public.user_roles
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') and user_id <> auth.uid());

-- Parties
create table public.parties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  theme text not null default '' check (char_length(theme) <= 80),
  venue text not null check (char_length(venue) between 2 and 200),
  event_date timestamptz not null,
  guest_count integer not null check (guest_count between 1 and 5000),
  budget numeric(12,2) not null default 0 check (budget >= 0 and budget <= 10000000),
  status public.party_status not null default 'draft',
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index parties_owner_idx on public.parties(owner_id);
create index parties_status_idx on public.parties(status);
create index parties_event_date_idx on public.parties(event_date);
grant select, insert, update, delete on public.parties to authenticated;
grant all on public.parties to service_role;
alter table public.parties enable row level security;

create policy "Parties: read own or admin" on public.parties
  for select to authenticated
  using (owner_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Parties: create own" on public.parties
  for insert to authenticated
  with check (owner_id = auth.uid() and status in ('draft', 'pending'));
create policy "Parties: update own or admin" on public.parties
  for update to authenticated
  using (owner_id = auth.uid() or public.has_role(auth.uid(), 'admin'))
  with check (owner_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Parties: delete own inactive or admin" on public.parties
  for delete to authenticated
  using ((owner_id = auth.uid() and status in ('draft', 'rejected', 'cancelled')) or public.has_role(auth.uid(), 'admin'));

-- Workflow rules
create or replace function public.party_transition_allowed(_from public.party_status, _to public.party_status, _is_admin boolean)
returns boolean
language sql
immutable
set search_path = public
as $$
  select case
    when _is_admin then (_from::text, _to::text) in (
      ('draft','pending'), ('rejected','pending'),
      ('pending','approved'), ('pending','rejected'),
      ('approved','completed'),
      ('draft','cancelled'), ('pending','cancelled'), ('approved','cancelled'))
    else (_from::text, _to::text) in (
      ('draft','pending'), ('rejected','pending'),
      ('draft','cancelled'), ('pending','cancelled'), ('approved','cancelled'))
  end
$$;

create or replace function public.enforce_party_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean := public.has_role(auth.uid(), 'admin');
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not is_admin then new.admin_note := null; end if;
    if new.status not in ('draft', 'pending') then
      raise exception 'New parties must start as a draft or a request';
    end if;
    if new.status = 'pending' and new.event_date <= now() then
      raise exception 'The party date must be in the future';
    end if;
    return new;
  end if;

  new.owner_id := old.owner_id;
  new.created_at := old.created_at;
  new.updated_at := now();
  if not is_admin then
    new.admin_note := old.admin_note;
  end if;

  if new.status <> old.status then
    if not public.party_transition_allowed(old.status, new.status, is_admin) then
      raise exception 'A party cannot move from % to %', old.status, new.status;
    end if;
    if new.status = 'pending' and new.event_date <= now() then
      raise exception 'The party date must be in the future';
    end if;
  end if;

  if not is_admin
     and old.status not in ('draft', 'pending', 'rejected')
     and (new.title, new.description, new.theme, new.venue, new.event_date, new.guest_count, new.budget)
         is distinct from
         (old.title, old.description, old.theme, old.venue, old.event_date, old.guest_count, old.budget) then
    raise exception 'This party can no longer be edited';
  end if;

  return new;
end;
$$;

create trigger parties_enforce_rules
  before insert or update on public.parties
  for each row execute function public.enforce_party_rules();

-- Status history
create table public.party_status_history (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  from_status public.party_status,
  to_status public.party_status not null,
  changed_by uuid,
  note text,
  created_at timestamptz not null default now()
);
create index party_status_history_party_idx on public.party_status_history(party_id, created_at);
grant select on public.party_status_history to authenticated;
grant all on public.party_status_history to service_role;
alter table public.party_status_history enable row level security;
create policy "History: visible with party" on public.party_status_history
  for select to authenticated
  using (exists (
    select 1 from public.parties p
    where p.id = party_id and (p.owner_id = auth.uid() or public.has_role(auth.uid(), 'admin'))
  ));

-- Notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  party_id uuid references public.parties(id) on delete cascade,
  title text not null,
  body text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, is_read, created_at desc);
grant select, delete on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Notifications: read own" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "Notifications: update own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Notifications: delete own" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- Log changes + notify
create or replace function public.log_party_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  label text;
begin
  if tg_op = 'INSERT' then
    insert into public.party_status_history (party_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, auth.uid());
    if new.status = 'pending' then
      insert into public.notifications (user_id, party_id, title, body)
      select ur.user_id, new.id, 'New party request', '"' || new.title || '" is waiting for review.'
      from public.user_roles ur where ur.role = 'admin' and ur.user_id <> new.owner_id;
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.party_status_history (party_id, from_status, to_status, changed_by, note)
    values (new.id, old.status, new.status, auth.uid(),
            case when new.status in ('approved','rejected') then new.admin_note else null end);

    label := case new.status
      when 'pending' then 'submitted for review'
      when 'approved' then 'approved'
      when 'rejected' then 'not approved'
      when 'completed' then 'marked as completed'
      when 'cancelled' then 'cancelled'
      else new.status::text end;

    if auth.uid() is distinct from new.owner_id then
      insert into public.notifications (user_id, party_id, title, body)
      values (new.owner_id, new.id, 'Your party was ' || label,
              '"' || new.title || '"' || coalesce(' — ' || nullif(new.admin_note, ''), ''));
    end if;

    if new.status in ('pending', 'cancelled') and auth.uid() = new.owner_id then
      insert into public.notifications (user_id, party_id, title, body)
      select ur.user_id, new.id,
             case when new.status = 'pending' then 'New party request' else 'Party cancelled by host' end,
             '"' || new.title || '"'
      from public.user_roles ur where ur.role = 'admin' and ur.user_id <> new.owner_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger parties_log_change
  after insert or update on public.parties
  for each row execute function public.log_party_change();

-- New user setup: profile + role (first user becomes admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1), ''), 100),
    new.email
  );
  insert into public.user_roles (user_id, role) values (new.id, 'member');
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_party_change() from public, anon, authenticated;
revoke execute on function public.enforce_party_rules() from public, anon, authenticated;
