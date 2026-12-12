-- Cache les lignes de démonstration même si seed.sql a été exécuté dans un projet partagé.
drop policy if exists "public read products" on products;
create policy "public read products" on products for select using (is_active and not is_demo);

drop policy if exists "public read inventory" on inventory;
create policy "public read inventory" on inventory for select using (
  exists (select 1 from products p where p.id = product_id and p.is_active and not p.is_demo)
);

drop policy if exists "public read product images" on product_images;
create policy "public read product images" on product_images for select using (
  exists (select 1 from products p where p.id = product_id and p.is_active and not p.is_demo)
);

drop policy if exists "public read services" on services;
create policy "public read services" on services for select using (is_active and not is_demo);

drop policy if exists "public read professionals" on professionals;
create policy "public read professionals" on professionals for select using (is_validated and is_active and not is_demo);

drop policy if exists "public read professional profiles" on professional_profiles;
create policy "public read professional profiles" on professional_profiles for select using (
  exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active and not p.is_demo)
);

drop policy if exists "public read professional services" on professional_services;
create policy "public read professional services" on professional_services for select using (
  exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active and not p.is_demo)
  and exists (select 1 from services s where s.id = service_id and s.is_active and not s.is_demo)
);

drop policy if exists "public read availability" on professional_availabilities;
create policy "public read availability" on professional_availabilities for select using (
  exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active and not p.is_demo)
);

drop policy if exists "public read breaks" on professional_breaks;
create policy "public read breaks" on professional_breaks for select using (
  exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active and not p.is_demo)
);

-- Les fonctions SECURITY DEFINER ne contournent pas la règle de publication des données de démo.
create or replace function get_available_slots(
  p_service uuid, p_professional uuid, p_date date,
  p_consultation_type uuid default null, p_step_minutes int default 15
) returns table (slot_start timestamptz, slot_end timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  v_duration int; v_prep int; v_tz constant text := 'Africa/Douala';
  v_dow smallint := extract(dow from p_date);
  w record; s timestamptz; e timestamptz;
begin
  if p_step_minutes is null or p_step_minutes < 1 or p_step_minutes > 120 then return; end if;
  select coalesce(ct.duration_minutes, sv.duration_minutes), sv.prep_minutes
    into v_duration, v_prep
  from services sv left join consultation_types ct on ct.id = p_consultation_type and ct.service_id = sv.id
  where sv.id = p_service and sv.is_active and not sv.is_demo;
  if v_duration is null then return; end if;

  if not exists (
    select 1 from professional_services ps join professionals p on p.id = ps.professional_id
    where ps.professional_id = p_professional and ps.service_id = p_service
      and p.is_validated and p.is_active and not p.is_demo
  ) then return; end if;

  for w in select a.start_time, a.end_time from professional_availabilities a
           where a.professional_id = p_professional and a.weekday = v_dow
  loop
    s := (p_date + w.start_time) at time zone v_tz;
    while s + make_interval(mins => v_duration) <= (p_date + w.end_time) at time zone v_tz loop
      e := s + make_interval(mins => v_duration);
      if s > now()
        and not exists (select 1 from professional_breaks b
          where b.professional_id = p_professional and b.weekday = v_dow
            and tstzrange((p_date + b.start_time) at time zone v_tz, (p_date + b.end_time) at time zone v_tz) && tstzrange(s, e))
        and not exists (select 1 from professional_time_off t
          where t.professional_id = p_professional and t.during && tstzrange(s, e))
        and not exists (select 1 from appointments ap
          where ap.professional_id = p_professional
            and ap.during && tstzrange(s, e + make_interval(mins => v_prep))
            and (ap.status in ('pending','confirmed') or (ap.status = 'hold' and ap.hold_expires_at > now())))
      then
        slot_start := s; slot_end := e; return next;
      end if;
      s := s + make_interval(mins => p_step_minutes);
    end loop;
  end loop;
end $$;

create or replace function create_appointment_hold(
  p_service uuid, p_professional uuid, p_start timestamptz,
  p_consultation_type uuid default null,
  p_contact_name text default null, p_contact_phone text default null, p_contact_email text default null,
  p_hold_minutes int default 10
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); v_duration int; v_price int; v_id uuid;
begin
  if v_user is null then raise exception 'auth_required' using errcode = '28000'; end if;
  if p_hold_minutes is null or p_hold_minutes < 1 or p_hold_minutes > 15 then raise exception 'invalid_hold_duration'; end if;
  perform release_expired_holds();

  select coalesce(ct.duration_minutes, sv.duration_minutes), coalesce(ct.price_fcfa, sv.price_fcfa)
    into v_duration, v_price
  from services sv left join consultation_types ct on ct.id = p_consultation_type and ct.service_id = sv.id
  where sv.id = p_service and sv.is_active and not sv.is_demo;
  if v_duration is null then raise exception 'service_not_found'; end if;

  if not exists (
    select 1 from get_available_slots(p_service, p_professional, (p_start at time zone 'Africa/Douala')::date, p_consultation_type)
    where slot_start = p_start
  ) then raise exception 'slot_unavailable' using errcode = 'P0001'; end if;

  begin
    insert into appointments (user_id, professional_id, service_id, consultation_type_id, during, status,
      hold_expires_at, price_fcfa, contact_name, contact_phone, contact_email)
    values (v_user, p_professional, p_service, p_consultation_type,
      tstzrange(p_start, p_start + make_interval(mins => v_duration)), 'hold',
      now() + make_interval(mins => p_hold_minutes), v_price, p_contact_name, p_contact_phone, p_contact_email)
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'slot_unavailable' using errcode = 'P0001';
  end;
  return v_id;
end $$;

-- Mise à jour produit + stock initiale dans une transaction et sous permissions RLS explicites.
create or replace function admin_save_product(
  p_id uuid,
  p_category_id uuid,
  p_slug text,
  p_name text,
  p_brand text,
  p_description text,
  p_price_fcfa int,
  p_is_active boolean,
  p_is_featured boolean,
  p_is_new boolean,
  p_initial_quantity int default 0,
  p_low_stock_threshold int default 5
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not has_permission('catalog.manage') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if length(trim(p_name)) < 2 or length(trim(p_name)) > 120
     or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or p_price_fcfa < 0 or p_initial_quantity < 0 or p_low_stock_threshold < 0
     or (p_is_active and p_price_fcfa = 0) then
    raise exception 'invalid_product';
  end if;
  if p_is_active and not exists (select 1 from product_categories c where c.id = p_category_id and c.is_active) then
    raise exception 'active_category_required';
  end if;

  if p_id is null then
    insert into products (category_id, slug, name, brand, description, price_fcfa, is_active, is_featured, is_new, is_demo)
    values (p_category_id, trim(p_slug), trim(p_name), nullif(trim(p_brand), ''), nullif(trim(p_description), ''),
      p_price_fcfa, p_is_active, p_is_featured, p_is_new, false)
    returning id into v_id;
    if not has_permission('stock.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
    insert into inventory (product_id, quantity, low_stock_threshold)
    values (v_id, p_initial_quantity, p_low_stock_threshold);
  else
    update products set category_id = p_category_id, slug = trim(p_slug), name = trim(p_name),
      brand = nullif(trim(p_brand), ''), description = nullif(trim(p_description), ''), price_fcfa = p_price_fcfa,
      is_active = p_is_active, is_featured = p_is_featured, is_new = p_is_new, is_demo = false
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'product_not_found'; end if;
  end if;

  insert into audit_logs (actor_id, action, entity, entity_id, meta)
  values (auth.uid(), case when p_id is null then 'product.create' else 'product.update' end,
    'product', v_id::text, jsonb_build_object('is_active', p_is_active));
  return v_id;
end $$;
revoke all on function admin_save_product(uuid,uuid,text,text,text,text,int,boolean,boolean,boolean,int,int) from public;
grant execute on function admin_save_product(uuid,uuid,text,text,text,text,int,boolean,boolean,boolean,int,int) to authenticated;

-- Création/modification d'une prestation et de ses professionnels associés dans une transaction.
create or replace function admin_save_service(
  p_id uuid,
  p_category_id uuid,
  p_slug text,
  p_name text,
  p_description text,
  p_duration_minutes int,
  p_prep_minutes int,
  p_price_fcfa int,
  p_is_active boolean,
  p_professional_ids uuid[]
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not has_permission('services.manage') or not has_permission('professionals.manage') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if length(trim(p_name)) < 2 or length(trim(p_name)) > 120
     or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or p_duration_minutes < 5 or p_duration_minutes > 480
     or p_prep_minutes < 0 or p_prep_minutes > 240 or p_price_fcfa < 0 then
    raise exception 'invalid_service';
  end if;
  if cardinality(coalesce(p_professional_ids, '{}')) > 0 and exists (
    select 1 from unnest(p_professional_ids) selected(id)
    where not exists (select 1 from professionals p where p.id = selected.id and p.is_active and p.is_validated and not p.is_demo)
  ) then raise exception 'invalid_professional'; end if;
  if p_is_active and cardinality(coalesce(p_professional_ids, '{}')) = 0 then
    raise exception 'professional_required';
  end if;
  if p_is_active and not exists (select 1 from service_categories c where c.id = p_category_id and c.is_active) then
    raise exception 'active_category_required';
  end if;

  if p_id is null then
    insert into services (category_id, slug, name, description, duration_minutes, prep_minutes, price_fcfa, is_active, is_demo)
    values (p_category_id, trim(p_slug), trim(p_name), nullif(trim(p_description), ''), p_duration_minutes,
      p_prep_minutes, p_price_fcfa, p_is_active, false) returning id into v_id;
  else
    update services set category_id = p_category_id, slug = trim(p_slug), name = trim(p_name),
      description = nullif(trim(p_description), ''), duration_minutes = p_duration_minutes,
      prep_minutes = p_prep_minutes, price_fcfa = p_price_fcfa, is_active = p_is_active, is_demo = false
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'service_not_found'; end if;
  end if;

  delete from professional_services where service_id = v_id;
  insert into professional_services (professional_id, service_id)
  select selected.id, v_id from unnest(coalesce(p_professional_ids, '{}')) selected(id)
  on conflict do nothing;
  insert into audit_logs (actor_id, action, entity, entity_id, meta)
  values (auth.uid(), case when p_id is null then 'service.create' else 'service.update' end,
    'service', v_id::text, jsonb_build_object('is_active', p_is_active));
  return v_id;
end $$;
revoke all on function admin_save_service(uuid,uuid,text,text,text,int,int,int,boolean,uuid[]) from public;
grant execute on function admin_save_service(uuid,uuid,text,text,text,int,int,int,boolean,uuid[]) to authenticated;

-- Les changements de statut sont tracés et suivent le cycle métier d'un rendez-vous.
create or replace function set_appointment_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare a appointments;
begin
  if p_status not in ('confirmed','completed','no_show','cancelled') then raise exception 'invalid_status'; end if;
  select * into a from appointments where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if not (has_permission('appointments.manage')
          or (has_permission('appointments.own') and a.professional_id = my_professional_id())) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if a.status = p_status then return; end if;
  if not ((a.status = 'pending' and p_status in ('confirmed','cancelled'))
       or (a.status = 'confirmed' and p_status in ('completed','no_show','cancelled'))
       or (a.status = 'hold' and p_status = 'cancelled')) then
    raise exception 'invalid_transition';
  end if;
  update appointments set status = p_status, hold_expires_at = null where id = p_id;
  insert into appointment_status_history (appointment_id, old_status, new_status, changed_by)
    values (p_id, a.status, p_status, auth.uid());
end $$;
