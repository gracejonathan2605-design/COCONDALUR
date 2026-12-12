-- Permissions, fonctions de disponibilité / réservation, RLS.

-- ───────── Rôles et permissions ─────────
insert into roles (id, label, permissions) values
  ('super_admin','Super administrateur', '{all}'),
  ('direction','Direction', '{reports.view,orders.view,appointments.view,content.manage,loyalty.manage,catalog.view}'),
  ('pharmacy_manager','Responsable parapharmacie', '{catalog.manage,orders.manage,stock.manage,reports.view}'),
  ('wellness_manager','Responsable centre de bien-être', '{services.manage,appointments.manage,professionals.manage,reports.view}'),
  ('esthetician','Esthéticienne', '{appointments.own}'),
  ('physiotherapist','Kinésithérapeute', '{appointments.own,notes.own}'),
  ('nutritionist','Nutritionniste', '{appointments.own,notes.own}'),
  ('stock_manager','Gestionnaire de stock', '{stock.manage,catalog.view}'),
  ('customer','Client', '{}');

create or replace function has_permission(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles ur join roles r on r.id = ur.role_id
    where ur.user_id = auth.uid() and ('all' = any(r.permissions) or p = any(r.permissions))
  )
$$;

create or replace function has_role(p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role_id = p_role)
$$;

create or replace function my_professional_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from professionals where user_id = auth.uid()
$$;

-- ───────── Disponibilités (fuseau Africa/Douala) ─────────
create or replace function release_expired_holds() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update appointments set status = 'expired'
  where status = 'hold' and hold_expires_at < now();
  get diagnostics n = row_count;
  return n;
end $$;

-- Créneaux réellement libres pour une prestation / un professionnel / un jour.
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
  select coalesce(ct.duration_minutes, sv.duration_minutes), sv.prep_minutes
    into v_duration, v_prep
  from services sv left join consultation_types ct on ct.id = p_consultation_type and ct.service_id = sv.id
  where sv.id = p_service and sv.is_active;
  if v_duration is null then return; end if;

  if not exists (
    select 1 from professional_services ps join professionals p on p.id = ps.professional_id
    where ps.professional_id = p_professional and ps.service_id = p_service
      and p.is_validated and p.is_active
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

-- Réservation temporaire d'un créneau. La contrainte d'exclusion garantit l'absence de double réservation.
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
  perform release_expired_holds();

  select coalesce(ct.duration_minutes, sv.duration_minutes), coalesce(ct.price_fcfa, sv.price_fcfa)
    into v_duration, v_price
  from services sv left join consultation_types ct on ct.id = p_consultation_type and ct.service_id = sv.id
  where sv.id = p_service and sv.is_active;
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

-- Valide la demande (le hold devient "pending"). Les prestations à paiement en ligne sont
-- confirmées uniquement par le serveur après vérification réelle du paiement.
create or replace function submit_appointment(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a appointments;
begin
  select * into a from appointments where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if a.status <> 'hold' or a.hold_expires_at < now() then raise exception 'hold_expired'; end if;
  update appointments set status = 'pending', hold_expires_at = null where id = p_id;
end $$;

create or replace function cancel_appointment(p_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a appointments; v_hours int;
begin
  select * into a from appointments where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if a.user_id is distinct from auth.uid() and not has_permission('appointments.manage') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if a.status not in ('hold','pending','confirmed') then raise exception 'not_cancellable'; end if;
  -- Règle d'annulation configurable par l'administration (site_settings.cancellation_hours). Pas de valeur par défaut inventée.
  select (value #>> '{}')::int into v_hours from site_settings where key = 'cancellation_hours';
  if a.user_id = auth.uid() and not has_permission('appointments.manage')
     and v_hours is not null and lower(a.during) - now() < make_interval(hours => v_hours) then
    raise exception 'too_late_to_cancel';
  end if;
  update appointments set status = 'cancelled', hold_expires_at = null where id = p_id;
  if p_note is not null then
    update appointment_status_history set note = p_note
    where id = (select id from appointment_status_history where appointment_id = p_id order by created_at desc limit 1);
  end if;
end $$;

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
  update appointments set status = p_status, hold_expires_at = null where id = p_id;
end $$;

create or replace function log_appointment_status() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into appointment_status_history (appointment_id, old_status, new_status, changed_by) values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into appointment_status_history (appointment_id, old_status, new_status, changed_by) values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger appointments_history after insert or update on appointments for each row execute function log_appointment_status();

-- Notes privées : accès uniquement via cette fonction (journalise chaque consultation).
create or replace function get_private_notes(p_appointment uuid)
returns setof professional_private_notes
language plpgsql security definer set search_path = public as $$
begin
  if not (has_permission('notes.own') and exists (
    select 1 from appointments where id = p_appointment and professional_id = my_professional_id())) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into audit_logs (actor_id, action, entity, entity_id) values (auth.uid(), 'private_notes.read', 'appointment', p_appointment::text);
  return query select * from professional_private_notes where appointment_id = p_appointment and author_id = auth.uid();
end $$;

revoke all on function create_appointment_hold, submit_appointment, cancel_appointment, set_appointment_status, get_private_notes, release_expired_holds from public;
grant execute on function create_appointment_hold, submit_appointment, cancel_appointment, set_appointment_status, get_private_notes to authenticated;
grant execute on function get_available_slots to anon, authenticated;
grant execute on function release_expired_holds to service_role;

-- ───────── RLS ─────────
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t.tablename);
  end loop;
end $$;

-- Lecture publique du catalogue / contenu validé
create policy "public read categories" on product_categories for select using (is_active);
create policy "public read products" on products for select using (is_active);
create policy "public read product images" on product_images for select using (exists (select 1 from products p where p.id = product_id and p.is_active));
create policy "public read inventory" on inventory for select using (exists (select 1 from products p where p.id = product_id and p.is_active));
create policy "public read recommendations" on product_recommendations for select using (true);
create policy "public read service categories" on service_categories for select using (is_active);
create policy "public read services" on services for select using (is_active);
create policy "public read consultation types" on consultation_types for select using (is_active);
create policy "public read professionals" on professionals for select using (is_validated and is_active);
create policy "public read professional profiles" on professional_profiles for select using (exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active));
create policy "public read professional services" on professional_services for select using (exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active));
create policy "public read promotions" on promotions for select using (is_active and (ends_at is null or ends_at > now()));
create policy "public read reviews" on reviews for select using (is_published);
create policy "public read settings" on site_settings for select using (key like 'public.%' or key = 'cancellation_hours');
create policy "public read templates none" on notification_templates for select using (has_permission('content.manage'));

-- Données personnelles : propriétaire uniquement
create policy "own profile" on profiles for select using (id = auth.uid());
create policy "own profile update" on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "own addresses" on customer_addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own consents" on customer_consents for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own roles read" on user_roles for select using (user_id = auth.uid());
create policy "own orders" on orders for select using (user_id = auth.uid());
create policy "own order items" on order_items for select using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "own payments" on payments for select using (
  exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid())
  or exists (select 1 from appointments a where a.id = appointment_id and a.user_id = auth.uid()));
create policy "own appointments" on appointments for select using (user_id = auth.uid());
create policy "own appointment history" on appointment_status_history for select using (exists (select 1 from appointments a where a.id = appointment_id and a.user_id = auth.uid()));
create policy "own gift cards" on gift_cards for select using (issued_to = auth.uid());
create policy "own vouchers" on discovery_vouchers for select using (issued_to = auth.uid());
create policy "own loyalty" on loyalty_accounts for select using (user_id = auth.uid());
create policy "own loyalty tx" on loyalty_transactions for select using (user_id = auth.uid());
create policy "own notifications" on notifications for select using (user_id = auth.uid());
create policy "own review insert" on reviews for insert with check (user_id = auth.uid() and is_published = false);

-- Espace professionnel : son propre planning uniquement
create policy "pro reads own appointments" on appointments for select using (has_permission('appointments.own') and professional_id = my_professional_id());
create policy "pro manages own availability" on professional_availabilities for all
  using (has_permission('appointments.own') and professional_id = my_professional_id())
  with check (has_permission('appointments.own') and professional_id = my_professional_id());
create policy "pro manages own time off" on professional_time_off for all
  using (has_permission('appointments.own') and professional_id = my_professional_id())
  with check (has_permission('appointments.own') and professional_id = my_professional_id());
create policy "public read availability" on professional_availabilities for select using (exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active));
create policy "public read breaks" on professional_breaks for select using (exists (select 1 from professionals p where p.id = professional_id and p.is_validated and p.is_active));

-- Notes privées : l'auteur (professionnel habilité) uniquement, aucun accès administrateur.
-- Lecture via get_private_notes() (journalisée) ; écriture directe par l'auteur.
create policy "notes insert author" on professional_private_notes for insert
  with check (author_id = auth.uid() and has_permission('notes.own') and exists (
    select 1 from appointments a where a.id = appointment_id and a.professional_id = my_professional_id()));
create policy "notes update author" on professional_private_notes for update using (author_id = auth.uid()) with check (author_id = auth.uid());

-- Personnel (back-office)
create policy "staff catalog" on products for all using (has_permission('catalog.manage')) with check (has_permission('catalog.manage'));
create policy "staff categories" on product_categories for all using (has_permission('catalog.manage')) with check (has_permission('catalog.manage'));
create policy "staff product images" on product_images for all using (has_permission('catalog.manage')) with check (has_permission('catalog.manage'));
create policy "staff recs" on product_recommendations for all using (has_permission('catalog.manage')) with check (has_permission('catalog.manage'));
create policy "staff inventory" on inventory for all using (has_permission('stock.manage')) with check (has_permission('stock.manage'));
create policy "staff view catalog" on products for select using (has_permission('catalog.view'));
create policy "staff orders" on orders for all using (has_permission('orders.manage')) with check (has_permission('orders.manage'));
create policy "staff orders view" on orders for select using (has_permission('orders.view'));
create policy "staff order items" on order_items for select using (has_permission('orders.manage') or has_permission('orders.view'));
create policy "staff payments view" on payments for select using (has_permission('orders.manage') or has_permission('orders.view') or has_permission('reports.view'));
create policy "staff payment events" on payment_events for select using (has_permission('orders.manage'));
create policy "staff services" on services for all using (has_permission('services.manage')) with check (has_permission('services.manage'));
create policy "staff service categories" on service_categories for all using (has_permission('services.manage')) with check (has_permission('services.manage'));
create policy "staff consultation types" on consultation_types for all using (has_permission('services.manage')) with check (has_permission('services.manage'));
create policy "staff professionals" on professionals for all using (has_permission('professionals.manage')) with check (has_permission('professionals.manage'));
create policy "staff professional profiles" on professional_profiles for all using (has_permission('professionals.manage')) with check (has_permission('professionals.manage'));
create policy "staff professional services" on professional_services for all using (has_permission('professionals.manage')) with check (has_permission('professionals.manage'));
create policy "staff availability" on professional_availabilities for all using (has_permission('professionals.manage')) with check (has_permission('professionals.manage'));
create policy "staff breaks" on professional_breaks for all using (has_permission('professionals.manage')) with check (has_permission('professionals.manage'));
create policy "staff time off" on professional_time_off for all using (has_permission('professionals.manage')) with check (has_permission('professionals.manage'));
create policy "staff appointments" on appointments for select using (has_permission('appointments.manage') or has_permission('appointments.view'));
create policy "staff history" on appointment_status_history for select using (has_permission('appointments.manage') or has_permission('appointments.view'));
create policy "staff loyalty cards" on gift_cards for all using (has_permission('loyalty.manage')) with check (has_permission('loyalty.manage'));
create policy "staff gift card tx" on gift_card_transactions for select using (has_permission('loyalty.manage'));
create policy "staff vouchers" on discovery_vouchers for all using (has_permission('loyalty.manage')) with check (has_permission('loyalty.manage'));
create policy "staff coupons" on coupons for all using (has_permission('loyalty.manage')) with check (has_permission('loyalty.manage'));
create policy "staff loyalty accounts" on loyalty_accounts for select using (has_permission('loyalty.manage'));
create policy "staff promotions" on promotions for all using (has_permission('content.manage')) with check (has_permission('content.manage'));
create policy "staff reviews" on reviews for all using (has_permission('content.manage')) with check (has_permission('content.manage'));
create policy "staff settings" on site_settings for all using (has_permission('content.manage')) with check (has_permission('content.manage'));
create policy "staff templates" on notification_templates for all using (has_permission('content.manage')) with check (has_permission('content.manage'));
create policy "staff notif logs" on notification_logs for select using (has_permission('appointments.manage') or has_permission('orders.manage') or has_permission('content.manage'));
create policy "admin roles" on roles for select using (auth.uid() is not null);
create policy "admin user roles" on user_roles for all using (has_permission('roles.manage')) with check (has_permission('roles.manage'));
create policy "admin audit" on audit_logs for select using (has_permission('roles.manage'));
create policy "staff profiles read" on profiles for select using (has_permission('orders.manage') or has_permission('appointments.manage') or has_permission('roles.manage'));
-- coupons/gift cards : l'application serveur les vérifie avec la clé service_role ; aucun accès public.
