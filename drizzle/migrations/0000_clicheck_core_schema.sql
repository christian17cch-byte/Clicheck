-- ========== ENUMS ==========
create type public.app_role as enum ('owner','admin','operator','viewer');
create type public.cliche_status as enum ('active','retired');
create type public.alert_mode as enum ('percent','remaining');
create type public.production_status as enum ('valid','voided');

-- ========== GENERIC ==========
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ========== PROFILES ==========
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select to authenticated using (id = auth.uid());
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ========== COMPANIES ==========
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  plan text not null default 'free',
  subscription_status text not null default 'trialing',
  default_life_meters bigint not null default 850000 check (default_life_meters > 0),
  alert_mode public.alert_mode not null default 'remaining',
  yellow_percent numeric(5,2) not null default 70,
  orange_percent numeric(5,2) not null default 90,
  yellow_remaining bigint not null default 250000,
  orange_remaining bigint not null default 100000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint companies_percent_thresholds check (yellow_percent > 0 and yellow_percent < orange_percent and orange_percent < 100),
  constraint companies_remaining_thresholds check (orange_remaining >= 0 and yellow_remaining > orange_remaining)
);
grant select, update on public.companies to authenticated;
grant all on public.companies to service_role;
alter table public.companies enable row level security;
create trigger companies_updated_at before update on public.companies for each row execute function public.set_updated_at();

create table public.company_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null default 'operator',
  created_at timestamptz not null default now(),
  unique (company_id, user_id)
);
create index company_members_user_idx on public.company_members(user_id);
grant select on public.company_members to authenticated;
grant all on public.company_members to service_role;
alter table public.company_members enable row level security;

create or replace function public.is_company_member(_company uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.company_members
    where company_id = _company and user_id = auth.uid()
  )
$$;

create or replace function public.has_company_role(_company uuid, _roles public.app_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.company_members
    where company_id = _company and user_id = auth.uid() and role = any(_roles)
  )
$$;

create policy "companies_select_member" on public.companies for select to authenticated using (public.is_company_member(id));
create policy "companies_update_admin" on public.companies for update to authenticated
  using (public.has_company_role(id, array['owner','admin']::public.app_role[]))
  with check (public.has_company_role(id, array['owner','admin']::public.app_role[]));

create policy "members_select" on public.company_members for select to authenticated
  using (user_id = auth.uid() or public.is_company_member(company_id));

-- ========== MACHINES ==========
create table public.machines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, name)
);
grant select, insert, update on public.machines to authenticated;
grant all on public.machines to service_role;
alter table public.machines enable row level security;
create policy "machines_select" on public.machines for select to authenticated using (public.is_company_member(company_id));
create policy "machines_insert" on public.machines for insert to authenticated with check (public.is_company_member(company_id));
create policy "machines_update" on public.machines for update to authenticated using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create trigger machines_updated_at before update on public.machines for each row execute function public.set_updated_at();

-- ========== JOBS ==========
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_number text not null check (char_length(job_number) between 1 and 40),
  client_name text,
  description text,
  active boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, job_number)
);
grant select, insert, update on public.jobs to authenticated;
grant all on public.jobs to service_role;
alter table public.jobs enable row level security;
create policy "jobs_select" on public.jobs for select to authenticated using (public.is_company_member(company_id));
create policy "jobs_insert" on public.jobs for insert to authenticated with check (public.is_company_member(company_id));
create policy "jobs_update" on public.jobs for update to authenticated using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create trigger jobs_updated_at before update on public.jobs for each row execute function public.set_updated_at();

-- ========== CLICHES ==========
create table public.cliches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id),
  code text not null default '',
  color_name text not null check (char_length(color_name) between 1 and 60),
  color_type text not null default 'custom' check (color_type in ('cyan','magenta','yellow','black','pantone','white','varnish','custom')),
  life_meters bigint not null check (life_meters > 0),
  accumulated_meters bigint not null default 0 check (accumulated_meters >= 0),
  status public.cliche_status not null default 'active',
  incorporated_at date not null default current_date,
  retired_at date,
  retire_reason text check (retire_reason is null or retire_reason in ('desgaste','rotura_pelado','rotura_maquina','defecto_impresion','deterioro','limpieza','color_eliminado','otros')),
  retire_notes text,
  replaces_id uuid references public.cliches(id),
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, code)
);
create index cliches_job_idx on public.cliches(job_id);
create index cliches_company_status_idx on public.cliches(company_id, status);
grant select, insert, update on public.cliches to authenticated;
grant all on public.cliches to service_role;
alter table public.cliches enable row level security;
create policy "cliches_select" on public.cliches for select to authenticated using (public.is_company_member(company_id));
create policy "cliches_insert" on public.cliches for insert to authenticated with check (public.is_company_member(company_id));
create policy "cliches_update" on public.cliches for update to authenticated using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));

create or replace function public.cliches_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_job record;
  v_n int;
  v_code text;
begin
  select id, company_id, job_number into v_job from public.jobs where id = new.job_id;
  if not found or v_job.company_id <> new.company_id then
    raise exception 'El trabajo no pertenece a esta empresa';
  end if;
  if coalesce(current_setting('clicheck.internal', true), '') <> 'on' then
    new.status := 'active';
    new.retired_at := null;
    new.retire_reason := null;
    new.retire_notes := null;
    new.replaces_id := null;
  end if;
  if new.code is null or btrim(new.code) = '' then
    select count(*) + 1 into v_n from public.cliches where job_id = new.job_id;
    loop
      v_code := v_job.job_number || '-' || lpad(v_n::text, 2, '0');
      exit when not exists (select 1 from public.cliches where company_id = new.company_id and code = v_code);
      v_n := v_n + 1;
    end loop;
    new.code := v_code;
  else
    new.code := btrim(new.code);
  end if;
  return new;
end $$;
create trigger cliches_before_insert before insert on public.cliches for each row execute function public.cliches_before_insert();

create or replace function public.cliches_before_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(current_setting('clicheck.internal', true), '') <> 'on' then
    if new.accumulated_meters <> old.accumulated_meters
      or new.status <> old.status
      or new.retired_at is distinct from old.retired_at
      or new.retire_reason is distinct from old.retire_reason
      or new.retire_notes is distinct from old.retire_notes
      or new.replaces_id is distinct from old.replaces_id
      or new.company_id <> old.company_id
      or new.job_id <> old.job_id
      or new.code <> old.code then
      raise exception 'Este cambio solo puede hacerse desde las acciones de la aplicación (producción, retirada o sustitución)';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger cliches_before_update before update on public.cliches for each row execute function public.cliches_before_update();

-- ========== PRODUCTIONS ==========
create table public.productions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  production_date date not null default current_date,
  machine_id uuid not null references public.machines(id),
  job_id uuid not null references public.jobs(id),
  meters bigint not null check (meters > 0),
  notes text,
  status public.production_status not null default 'valid',
  voided_at timestamptz,
  void_reason text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index productions_company_date_idx on public.productions(company_id, production_date desc);
create index productions_job_idx on public.productions(job_id);
grant select on public.productions to authenticated;
grant all on public.productions to service_role;
alter table public.productions enable row level security;
create policy "productions_select" on public.productions for select to authenticated using (public.is_company_member(company_id));

create table public.production_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  production_id uuid not null references public.productions(id),
  cliche_id uuid not null references public.cliches(id),
  meters bigint not null check (meters >= 0),
  created_at timestamptz not null default now(),
  unique (production_id, cliche_id)
);
create index production_items_cliche_idx on public.production_items(cliche_id);
grant select on public.production_items to authenticated;
grant all on public.production_items to service_role;
alter table public.production_items enable row level security;
create policy "production_items_select" on public.production_items for select to authenticated using (public.is_company_member(company_id));

-- ========== INCIDENTS ==========
create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  incident_date date not null default current_date,
  incident_type text not null check (incident_type in ('desgaste','rotura_pelado','rotura_maquina','defecto_impresion','deterioro','limpieza','otros')),
  description text,
  cliche_id uuid references public.cliches(id),
  job_id uuid references public.jobs(id),
  machine_id uuid references public.machines(id),
  resolved boolean not null default false,
  resolved_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index incidents_company_date_idx on public.incidents(company_id, incident_date desc);
grant select, insert, update on public.incidents to authenticated;
grant all on public.incidents to service_role;
alter table public.incidents enable row level security;
create policy "incidents_select" on public.incidents for select to authenticated using (public.is_company_member(company_id));
create policy "incidents_insert" on public.incidents for insert to authenticated with check (public.is_company_member(company_id));
create policy "incidents_update" on public.incidents for update to authenticated using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));

create or replace function public.incidents_validate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.cliche_id is not null then
    if not exists (select 1 from public.cliches where id = new.cliche_id and company_id = new.company_id) then
      raise exception 'Cliché no válido';
    end if;
    if new.job_id is null then
      select job_id into new.job_id from public.cliches where id = new.cliche_id;
    end if;
  end if;
  if new.job_id is not null and not exists (select 1 from public.jobs where id = new.job_id and company_id = new.company_id) then
    raise exception 'Trabajo no válido';
  end if;
  if new.machine_id is not null and not exists (select 1 from public.machines where id = new.machine_id and company_id = new.company_id) then
    raise exception 'Máquina no válida';
  end if;
  if tg_op = 'UPDATE' then
    if new.company_id <> old.company_id then raise exception 'No permitido'; end if;
    if new.resolved and not old.resolved then new.resolved_at := now(); end if;
    if not new.resolved then new.resolved_at := null; end if;
  end if;
  return new;
end $$;
create trigger incidents_validate before insert or update on public.incidents for each row execute function public.incidents_validate();

-- ========== EVENTS (audit trail) ==========
create table public.events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  event_type text not null,
  summary text not null,
  cliche_id uuid references public.cliches(id),
  job_id uuid references public.jobs(id),
  production_id uuid references public.productions(id),
  machine_id uuid references public.machines(id),
  incident_id uuid references public.incidents(id),
  details jsonb not null default '{}'::jsonb,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index events_company_created_idx on public.events(company_id, created_at desc);
create index events_cliche_idx on public.events(cliche_id);
create index events_job_idx on public.events(job_id);
grant select on public.events to authenticated;
grant all on public.events to service_role;
alter table public.events enable row level security;
create policy "events_select" on public.events for select to authenticated using (public.is_company_member(company_id));

-- Event triggers
create or replace function public.log_cliche_events()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_job text;
  v_old_code text;
begin
  select job_number into v_job from public.jobs where id = new.job_id;
  if tg_op = 'INSERT' then
    if new.replaces_id is not null then
      select code into v_old_code from public.cliches where id = new.replaces_id;
      insert into public.events (company_id, event_type, summary, cliche_id, job_id, details)
      values (new.company_id, 'cliche_sustitucion',
        format('Sustitución: %s reemplaza a %s (%s) · Trabajo %s', new.code, v_old_code, new.color_name, v_job),
        new.id, new.job_id, jsonb_build_object('replaces_id', new.replaces_id, 'life_meters', new.life_meters));
    else
      insert into public.events (company_id, event_type, summary, cliche_id, job_id, details)
      values (new.company_id, 'cliche_alta',
        format('Alta de cliché %s (%s) · Trabajo %s', new.code, new.color_name, v_job),
        new.id, new.job_id, jsonb_build_object('life_meters', new.life_meters, 'initial_meters', new.accumulated_meters));
    end if;
    return new;
  end if;

  if new.status = 'retired' and old.status <> 'retired' then
    insert into public.events (company_id, event_type, summary, cliche_id, job_id, details)
    values (new.company_id, 'cliche_retirada',
      format('Retirada de cliché %s (%s) · Trabajo %s', new.code, new.color_name, v_job),
      new.id, new.job_id, jsonb_build_object('reason', new.retire_reason, 'notes', new.retire_notes, 'accumulated_meters', new.accumulated_meters, 'retired_at', new.retired_at));
  end if;
  if new.life_meters <> old.life_meters then
    insert into public.events (company_id, event_type, summary, cliche_id, job_id, details)
    values (new.company_id, 'vida_util_modificada',
      format('Vida útil de %s: %s → %s m', new.code, old.life_meters, new.life_meters),
      new.id, new.job_id, jsonb_build_object('old', old.life_meters, 'new', new.life_meters));
  end if;
  if new.color_name <> old.color_name or new.color_type <> old.color_type then
    insert into public.events (company_id, event_type, summary, cliche_id, job_id, details)
    values (new.company_id, 'color_modificado',
      format('Color de %s: %s → %s', new.code, old.color_name, new.color_name),
      new.id, new.job_id, jsonb_build_object('old', old.color_name, 'new', new.color_name));
  end if;
  return new;
end $$;
create trigger cliches_events after insert or update on public.cliches for each row execute function public.log_cliche_events();

create or replace function public.log_job_events()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.events (company_id, event_type, summary, job_id)
    values (new.company_id, 'trabajo_alta', format('Alta de trabajo %s', new.job_number), new.id);
  elsif new.active <> old.active then
    insert into public.events (company_id, event_type, summary, job_id)
    values (new.company_id, case when new.active then 'trabajo_reactivado' else 'trabajo_archivado' end,
      format('Trabajo %s %s', new.job_number, case when new.active then 'reactivado' else 'archivado' end), new.id);
  end if;
  return new;
end $$;
create trigger jobs_events after insert or update on public.jobs for each row execute function public.log_job_events();

create or replace function public.log_machine_events()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.events (company_id, event_type, summary, machine_id)
    values (new.company_id, 'maquina_alta', format('Alta de máquina %s', new.name), new.id);
  elsif new.active <> old.active then
    insert into public.events (company_id, event_type, summary, machine_id)
    values (new.company_id, case when new.active then 'maquina_activada' else 'maquina_desactivada' end,
      format('Máquina %s %s', new.name, case when new.active then 'activada' else 'desactivada' end), new.id);
  end if;
  return new;
end $$;
create trigger machines_events after insert or update on public.machines for each row execute function public.log_machine_events();

create or replace function public.log_incident_events()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if new.cliche_id is not null then select code into v_code from public.cliches where id = new.cliche_id; end if;
  if tg_op = 'INSERT' then
    insert into public.events (company_id, event_type, summary, cliche_id, job_id, machine_id, incident_id, details)
    values (new.company_id, 'incidencia',
      format('Incidencia: %s%s', replace(new.incident_type, '_', ' '), coalesce(' · ' || v_code, '')),
      new.cliche_id, new.job_id, new.machine_id, new.id, jsonb_build_object('type', new.incident_type, 'description', new.description));
  elsif new.resolved and not old.resolved then
    insert into public.events (company_id, event_type, summary, cliche_id, job_id, machine_id, incident_id)
    values (new.company_id, 'incidencia_resuelta',
      format('Incidencia resuelta%s', coalesce(' · ' || v_code, '')),
      new.cliche_id, new.job_id, new.machine_id, new.id);
  end if;
  return new;
end $$;
create trigger incidents_events after insert or update on public.incidents for each row execute function public.log_incident_events();

-- ========== ALERT LEVEL + OVERVIEW VIEW ==========
create or replace function public.cliche_alert_level(
  _status public.cliche_status, _accum bigint, _life bigint, _mode public.alert_mode,
  _yellow_pct numeric, _orange_pct numeric, _yellow_rem bigint, _orange_rem bigint)
returns text language sql immutable set search_path = public as $$
  select case
    when _status = 'retired' then 'retired'
    when _accum >= _life then 'red'
    when _mode = 'percent' and (_accum * 100.0 / _life) >= _orange_pct then 'orange'
    when _mode = 'percent' and (_accum * 100.0 / _life) >= _yellow_pct then 'yellow'
    when _mode = 'remaining' and (_life - _accum) <= _orange_rem then 'orange'
    when _mode = 'remaining' and (_life - _accum) <= _yellow_rem then 'yellow'
    else 'green'
  end
$$;

create view public.cliche_overview with (security_invoker = true) as
select
  c.id, c.company_id, c.job_id, c.code, c.color_name, c.color_type, c.life_meters,
  c.accumulated_meters, c.status, c.incorporated_at, c.retired_at, c.retire_reason,
  c.retire_notes, c.replaces_id, c.notes, c.created_at,
  j.job_number, j.client_name,
  (c.life_meters - c.accumulated_meters) as remaining_meters,
  round(c.accumulated_meters * 100.0 / c.life_meters, 1) as consumed_percent,
  public.cliche_alert_level(c.status, c.accumulated_meters, c.life_meters, co.alert_mode,
    co.yellow_percent, co.orange_percent, co.yellow_remaining, co.orange_remaining) as alert_level
from public.cliches c
join public.jobs j on j.id = c.job_id
join public.companies co on co.id = c.company_id;
grant select on public.cliche_overview to authenticated;
grant select on public.cliche_overview to service_role;

-- ========== RPCs ==========
create or replace function public.create_company(_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  if _name is null or btrim(_name) = '' then raise exception 'Indica el nombre de la empresa'; end if;
  if exists (select 1 from public.company_members where user_id = v_uid) then
    raise exception 'Tu cuenta ya tiene una empresa';
  end if;
  insert into public.profiles (id) values (v_uid) on conflict (id) do nothing;
  insert into public.companies (name) values (btrim(_name)) returning id into v_id;
  insert into public.company_members (company_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end $$;

create or replace function public.register_production(
  _company_id uuid, _production_date date, _machine_id uuid, _job_id uuid,
  _meters bigint, _items jsonb, _notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_item jsonb;
  v_cliche record;
  v_job text;
  v_machine text;
  v_m bigint;
  v_count int := 0;
begin
  if auth.uid() is null or not public.is_company_member(_company_id) then
    raise exception 'No autorizado';
  end if;
  if _meters is null or _meters <= 0 then raise exception 'Los metros deben ser mayores que cero'; end if;
  select job_number into v_job from public.jobs where id = _job_id and company_id = _company_id;
  if not found then raise exception 'Trabajo no válido'; end if;
  select name into v_machine from public.machines where id = _machine_id and company_id = _company_id and active;
  if not found then raise exception 'Máquina no válida o desactivada'; end if;
  if _items is null or jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 then
    raise exception 'Selecciona al menos un cliché';
  end if;

  perform set_config('clicheck.internal', 'on', true);

  insert into public.productions (company_id, production_date, machine_id, job_id, meters, notes, created_by)
  values (_company_id, coalesce(_production_date, current_date), _machine_id, _job_id, _meters, nullif(btrim(coalesce(_notes, '')), ''), auth.uid())
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(_items) loop
    select id, status, job_id into v_cliche from public.cliches
    where id = (v_item->>'cliche_id')::uuid and company_id = _company_id
    for update;
    if not found or v_cliche.job_id <> _job_id then raise exception 'Cliché no válido para este trabajo'; end if;
    if v_cliche.status <> 'active' then raise exception 'No se pueden añadir metros a un cliché retirado'; end if;
    v_m := coalesce((v_item->>'meters')::bigint, _meters);
    if v_m < 0 then raise exception 'Los metros no pueden ser negativos'; end if;
    insert into public.production_items (company_id, production_id, cliche_id, meters)
    values (_company_id, v_id, v_cliche.id, v_m);
    update public.cliches set accumulated_meters = accumulated_meters + v_m where id = v_cliche.id;
    v_count := v_count + 1;
  end loop;

  insert into public.events (company_id, event_type, summary, job_id, production_id, machine_id, details)
  values (_company_id, 'produccion',
    format('Producción de %s m · Trabajo %s · %s · %s clichés', _meters, v_job, v_machine, v_count),
    _job_id, v_id, _machine_id, jsonb_build_object('meters', _meters, 'cliches', v_count, 'date', coalesce(_production_date, current_date)));

  perform set_config('clicheck.internal', 'off', true);
  return v_id;
end $$;

create or replace function public.void_production(_production_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_p record; v_item record; v_job text;
begin
  select * into v_p from public.productions where id = _production_id for update;
  if not found or not public.is_company_member(v_p.company_id) then raise exception 'No autorizado'; end if;
  if v_p.status = 'voided' then raise exception 'Esta producción ya está anulada'; end if;
  if _reason is null or btrim(_reason) = '' then raise exception 'Indica el motivo de la anulación'; end if;

  perform set_config('clicheck.internal', 'on', true);
  update public.productions set status = 'voided', voided_at = now(), void_reason = btrim(_reason) where id = _production_id;
  for v_item in select cliche_id, meters from public.production_items where production_id = _production_id loop
    update public.cliches set accumulated_meters = greatest(0, accumulated_meters - v_item.meters) where id = v_item.cliche_id;
  end loop;
  select job_number into v_job from public.jobs where id = v_p.job_id;
  insert into public.events (company_id, event_type, summary, job_id, production_id, machine_id, details)
  values (v_p.company_id, 'produccion_anulada',
    format('Producción anulada: %s m · Trabajo %s', v_p.meters, v_job),
    v_p.job_id, v_p.id, v_p.machine_id, jsonb_build_object('reason', btrim(_reason), 'meters', v_p.meters));
  perform set_config('clicheck.internal', 'off', true);
end $$;

create or replace function public.retire_cliche(_cliche_id uuid, _reason text, _notes text default null, _date date default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_c record;
begin
  select * into v_c from public.cliches where id = _cliche_id for update;
  if not found or not public.is_company_member(v_c.company_id) then raise exception 'No autorizado'; end if;
  if v_c.status = 'retired' then raise exception 'El cliché ya está retirado'; end if;
  perform set_config('clicheck.internal', 'on', true);
  update public.cliches set status = 'retired', retired_at = coalesce(_date, current_date),
    retire_reason = _reason, retire_notes = nullif(btrim(coalesce(_notes, '')), '')
  where id = _cliche_id;
  perform set_config('clicheck.internal', 'off', true);
end $$;

create or replace function public.replace_cliche(_cliche_id uuid, _reason text, _notes text default null, _date date default null, _life_meters bigint default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_c record; v_new uuid;
begin
  select * into v_c from public.cliches where id = _cliche_id for update;
  if not found or not public.is_company_member(v_c.company_id) then raise exception 'No autorizado'; end if;
  if v_c.status = 'retired' then raise exception 'El cliché ya está retirado'; end if;
  perform set_config('clicheck.internal', 'on', true);
  update public.cliches set status = 'retired', retired_at = coalesce(_date, current_date),
    retire_reason = _reason, retire_notes = nullif(btrim(coalesce(_notes, '')), '')
  where id = _cliche_id;
  insert into public.cliches (company_id, job_id, color_name, color_type, life_meters, accumulated_meters, incorporated_at, replaces_id)
  values (v_c.company_id, v_c.job_id, v_c.color_name, v_c.color_type, coalesce(_life_meters, v_c.life_meters), 0, coalesce(_date, current_date), v_c.id)
  returning id into v_new;
  perform set_config('clicheck.internal', 'off', true);
  return v_new;
end $$;

create or replace function public.production_daily(_company_id uuid, _days int default 30)
returns table (day date, meters bigint) language sql stable security invoker set search_path = public as $$
  select d::date as day, coalesce(sum(p.meters), 0)::bigint as meters
  from generate_series(current_date - (greatest(_days, 1) - 1), current_date, interval '1 day') d
  left join public.productions p
    on p.production_date = d::date and p.company_id = _company_id and p.status = 'valid'
  group by d
  order by d
$$;

revoke execute on function public.create_company(text) from public, anon;
revoke execute on function public.register_production(uuid, date, uuid, uuid, bigint, jsonb, text) from public, anon;
revoke execute on function public.void_production(uuid, text) from public, anon;
revoke execute on function public.retire_cliche(uuid, text, text, date) from public, anon;
revoke execute on function public.replace_cliche(uuid, text, text, date, bigint) from public, anon;
revoke execute on function public.production_daily(uuid, int) from public, anon;
grant execute on function public.create_company(text) to authenticated;
grant execute on function public.register_production(uuid, date, uuid, uuid, bigint, jsonb, text) to authenticated;
grant execute on function public.void_production(uuid, text) to authenticated;
grant execute on function public.retire_cliche(uuid, text, text, date) to authenticated;
grant execute on function public.replace_cliche(uuid, text, text, date, bigint) to authenticated;
grant execute on function public.production_daily(uuid, int) to authenticated;