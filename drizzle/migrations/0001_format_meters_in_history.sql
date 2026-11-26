create or replace function public.fmt_int(_n bigint)
returns text language sql immutable set search_path = public as $$
  select replace(to_char(_n, 'FM999,999,999,990'), ',', '.')
$$;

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
      format('Retirada de cliché %s (%s) con %s m · Trabajo %s', new.code, new.color_name, public.fmt_int(new.accumulated_meters), v_job),
      new.id, new.job_id, jsonb_build_object('reason', new.retire_reason, 'notes', new.retire_notes, 'accumulated_meters', new.accumulated_meters, 'retired_at', new.retired_at));
  end if;
  if new.life_meters <> old.life_meters then
    insert into public.events (company_id, event_type, summary, cliche_id, job_id, details)
    values (new.company_id, 'vida_util_modificada',
      format('Vida útil de %s: %s → %s m', new.code, public.fmt_int(old.life_meters), public.fmt_int(new.life_meters)),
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
    format('Producción de %s m · Trabajo %s · %s · %s clichés', public.fmt_int(_meters), v_job, v_machine, v_count),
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
    format('Producción anulada: %s m · Trabajo %s', public.fmt_int(v_p.meters), v_job),
    v_p.job_id, v_p.id, v_p.machine_id, jsonb_build_object('reason', btrim(_reason), 'meters', v_p.meters));
  perform set_config('clicheck.internal', 'off', true);
end $$;