-- Réservation, avantages et suivi client. Migration additive après 0005.

alter table coupons add column if not exists issued_to uuid references auth.users(id);
alter table coupons add column if not exists activity text not null default 'any'
  check (activity in ('any','pharmacy','center'));
alter table appointments add column if not exists coupon_id uuid references coupons(id);
alter table appointments add column if not exists discovery_voucher_id uuid references discovery_vouchers(id);
alter table appointments add column if not exists coupon_redeemed boolean not null default false;
alter table appointments add column if not exists discovery_voucher_redeemed boolean not null default false;
alter table discovery_vouchers add column if not exists used_order_id uuid references orders(id);
alter table discovery_vouchers add column if not exists used_appointment_id uuid references appointments(id);
alter table discovery_vouchers add column if not exists source_order_id uuid unique references orders(id);
alter table discovery_vouchers add column if not exists source_appointment_id uuid unique references appointments(id);
alter table discovery_vouchers drop constraint if exists discovery_vouchers_status_check;
alter table discovery_vouchers add constraint discovery_vouchers_status_check check (status in ('available','reserved','used','expired','disabled'));
alter table loyalty_accounts add column if not exists completed_treatments int not null default 0 check (completed_treatments >= 0);
alter table orders add column if not exists coupon_released boolean not null default false;

insert into loyalty_accounts(user_id,completed_treatments)
  select user_id,count(*)::int from appointments where status='completed' and user_id is not null group by user_id
  on conflict(user_id) do update set completed_treatments=greatest(loyalty_accounts.completed_treatments,excluded.completed_treatments);

create table if not exists order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  old_status text,
  new_status text not null,
  created_at timestamptz not null default now()
);
create index if not exists order_status_history_order_idx on order_status_history(order_id, created_at);
alter table order_status_history enable row level security;
drop policy if exists "customer reads own order status history" on order_status_history;
create policy "customer reads own order status history" on order_status_history for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()) or has_permission('orders.view') or has_permission('orders.manage'));

create or replace function log_order_status() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into order_status_history(order_id, old_status, new_status) values (new.id, null, new.status);
  elsif new.status is distinct from old.status then
    insert into order_status_history(order_id, old_status, new_status) values (new.id, old.status, new.status);
  end if;
  return new;
end $$;
drop trigger if exists orders_status_history on orders;
create trigger orders_status_history after insert or update of status on orders for each row execute function log_order_status();

create or replace function issue_discovery_voucher_for_paid_order() returns trigger language plpgsql security definer set search_path=public as $$
declare v_code text;
begin
  if new.status='paid' and old.status is distinct from 'paid' then
    update discovery_vouchers set status='used' where used_order_id=new.id and status='reserved';
  end if;
  if new.status='paid' and old.status is distinct from 'paid' and new.user_id is not null and new.subtotal_fcfa>=30000 then
    v_code:='CDA5K-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,16));
    insert into discovery_vouchers(code,value_fcfa,min_purchase_fcfa,activity,conditions,valid_from,valid_until,issued_to,source_order_id)
      values(v_code,5000,30000,'any','Bon valable sur le prochain achat ou soin de 30 000 FCFA minimum.',now(),now()+interval '60 days',new.user_id,new.id)
      on conflict(source_order_id) do nothing;
    if found then insert into notifications(user_id,title,body) values(new.user_id,'Votre bon découverte est disponible','Votre achat vous donne droit à 5 000 FCFA sur un prochain achat ou soin de 30 000 FCFA minimum. Code : '||v_code||'. Valable 60 jours.'); end if;
  elsif new.status='cancelled' and old.status is distinct from 'cancelled' then
    update discovery_vouchers set status='disabled' where source_order_id=new.id and status='available';
  end if;
  return new;
end $$;
drop trigger if exists orders_discovery_voucher on orders;
create trigger orders_discovery_voucher after update of status on orders for each row execute function issue_discovery_voucher_for_paid_order();

create or replace function release_order_discovery_voucher() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status in ('cancelled','payment_failed') and old.status is distinct from new.status then
    update discovery_vouchers set status='available',used_order_id=null
      where used_order_id=new.id and status in ('reserved','used');
  end if;
  return new;
end $$;
drop trigger if exists orders_release_discovery_voucher on orders;
create trigger orders_release_discovery_voucher after update of status on orders for each row execute function release_order_discovery_voucher();

create table if not exists appointment_reschedule_history (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  old_during tstzrange not null,
  new_during tstzrange not null,
  changed_at timestamptz not null default now()
);
alter table appointment_reschedule_history enable row level security;
drop policy if exists "customer reads own appointment changes" on appointment_reschedule_history;
create policy "customer reads own appointment changes" on appointment_reschedule_history for select to authenticated
  using (exists (select 1 from appointments a where a.id = appointment_id and a.user_id = auth.uid()) or has_permission('appointments.view'));

create table if not exists appointment_reminder_deliveries (
  appointment_id uuid not null references appointments(id) on delete cascade,
  reminder_kind text not null check (reminder_kind in ('day_before','soon')),
  created_at timestamptz not null default now(),
  primary key (appointment_id, reminder_kind)
);
alter table appointment_reminder_deliveries enable row level security;
create table if not exists gift_card_refunds (
  gift_card_transaction_id uuid primary key references gift_card_transactions(id),
  created_at timestamptz not null default now()
);
alter table gift_card_refunds enable row level security;
drop policy if exists "customer reads own notifications" on notifications;
create policy "customer reads own notifications" on notifications for select to authenticated using (user_id=auth.uid());

create or replace function enqueue_appointment_reminders(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path=public as $$
declare v_count int;
begin
  with due as (
    select a.id appointment_id,a.user_id,k.reminder_kind,k.title,k.body
    from appointments a cross join (values
      ('day_before'::text,'Votre rendez-vous est demain'::text,'Pensez à votre rendez-vous prévu demain. Retrouvez son horaire dans votre espace client.'::text,interval '23 hours',interval '24 hours'),
      ('soon'::text,'Votre rendez-vous approche'::text,'Votre rendez-vous est prévu dans environ deux heures. Consultez votre espace client pour son horaire.'::text,interval '1 hour',interval '2 hours')
    ) as k(reminder_kind,title,body,window_start,window_end)
    where a.status='confirmed' and a.user_id is not null
      and lower(a.during)>p_now+k.window_start and lower(a.during)<=p_now+k.window_end
  ), inserted as (
    insert into appointment_reminder_deliveries(appointment_id,reminder_kind)
    select appointment_id,reminder_kind from due on conflict do nothing returning appointment_id,reminder_kind
  )
  insert into notifications(user_id,title,body)
  select d.user_id,d.title,d.body||' Horaire : '||to_char(lower(a.during) at time zone 'Africa/Douala','DD/MM/YYYY à HH24:MI')
    from inserted i join due d using(appointment_id,reminder_kind) join appointments a on a.id=i.appointment_id;
  get diagnostics v_count=row_count;
  return v_count;
end $$;
revoke all on function enqueue_appointment_reminders(timestamptz) from public,anon,authenticated;
grant execute on function enqueue_appointment_reminders(timestamptz) to service_role;

create or replace function get_my_loyalty_rewards()
returns table(code text,ends_at timestamptz)
language sql stable security definer set search_path=public as $$
  select c.code,c.ends_at from coupons c where c.issued_to=auth.uid() and c.activity='center' and c.is_active
    and (c.max_uses is null or c.used_count<c.max_uses) and (c.starts_at is null or c.starts_at<=now())
    and (c.ends_at is null or c.ends_at>now()) order by c.created_at desc
$$;
revoke all on function get_my_loyalty_rewards() from public,anon;
grant execute on function get_my_loyalty_rewards() to authenticated;

-- Les commandes existantes gardent la remise promo. Le bon découverte s'ajoute au calcul serveur.
create or replace function create_order_with_benefits(
  p_items jsonb, p_delivery_method text,
  p_recipient text, p_phone text, p_city text, p_details text,
  p_email text default null, p_coupon text default null, p_discovery_voucher text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); v_item jsonb; v_prod products; v_qty int; v_stock int;
  v_subtotal int := 0; v_discount int := 0; v_shipping int := 0; v_addr uuid; v_order uuid;
  v_coupon coupons; v_voucher discovery_vouchers; v_threshold int;
begin
  if v_user is null then raise exception 'auth_required' using errcode = '28000'; end if;
  if not has_role('customer') then raise exception 'customer_required' using errcode='42501'; end if;
  if p_delivery_method not in ('delivery','pickup') then raise exception 'invalid_delivery'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;
  if nullif(trim(p_coupon),'') is not null and nullif(trim(p_discovery_voucher),'') is not null then raise exception 'one_benefit_code_at_a_time'; end if;

  if p_delivery_method = 'delivery' then
    if coalesce(trim(p_recipient),'') = '' or coalesce(trim(p_phone),'') = '' or coalesce(trim(p_city),'') = '' then raise exception 'address_required'; end if;
    insert into shipping_addresses(recipient,phone,city,details) values (p_recipient,p_phone,p_city,p_details) returning id into v_addr;
  end if;
  insert into orders(user_id,delivery_method,shipping_address_id,contact_email,contact_phone,subtotal_fcfa,total_fcfa)
    values(v_user,p_delivery_method,v_addr,p_email,p_phone,0,0) returning id into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 99 then raise exception 'invalid_quantity'; end if;
    select * into v_prod from products where id=(v_item->>'product_id')::uuid and is_active;
    if not found then raise exception 'product_unavailable'; end if;
    update inventory set quantity=quantity-v_qty,updated_at=now() where product_id=v_prod.id and quantity>=v_qty returning quantity into v_stock;
    if not found then raise exception 'out_of_stock:%',v_prod.name; end if;
    insert into order_items(order_id,product_id,product_name,unit_price_fcfa,quantity) values(v_order,v_prod.id,v_prod.name,v_prod.price_fcfa,v_qty);
    v_subtotal := v_subtotal + v_prod.price_fcfa*v_qty;
  end loop;

  if nullif(trim(p_coupon),'') is not null then
    select * into v_coupon from coupons where upper(code)=upper(trim(p_coupon)) and is_active
      and (issued_to is null or issued_to=v_user) and activity in ('any','pharmacy')
      and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now())
      and (max_uses is null or used_count<max_uses) and min_order_fcfa<=v_subtotal for update;
    if not found then raise exception 'invalid_coupon'; end if;
    v_discount := least(v_subtotal,coalesce(v_coupon.discount_fcfa,(v_subtotal*v_coupon.discount_percent)/100));
    update coupons set used_count=used_count+1 where id=v_coupon.id;
  elsif nullif(trim(p_discovery_voucher),'') is not null then
    select * into v_voucher from discovery_vouchers where upper(code)=upper(trim(p_discovery_voucher))
      and status='available' and (issued_to is null or issued_to=v_user)
      and activity in ('any','pharmacy') and (valid_from is null or valid_from<=now())
      and (valid_until is null or valid_until>now()) for update;
    if not found then raise exception 'invalid_discovery_voucher'; end if;
    if v_subtotal < v_voucher.min_purchase_fcfa then raise exception 'invalid_discovery_voucher'; end if;
    v_discount := least(v_subtotal,v_voucher.value_fcfa);
    update discovery_vouchers set status='reserved',used_order_id=v_order where id=v_voucher.id;
  end if;

  if p_delivery_method='delivery' then
    select (value #>> '{}')::int into v_shipping from site_settings where key='shipping_fee_fcfa';
    select (value #>> '{}')::int into v_threshold from site_settings where key='free_shipping_threshold_fcfa';
    v_shipping := coalesce(v_shipping,0);
    if v_threshold is not null and v_subtotal-v_discount>=v_threshold then v_shipping:=0; end if;
  end if;
  update orders set subtotal_fcfa=v_subtotal,discount_fcfa=v_discount,shipping_fcfa=v_shipping,
    total_fcfa=v_subtotal-v_discount+v_shipping,coupon_id=v_coupon.id where id=v_order;
  return v_order;
end $$;
revoke all on function create_order_with_benefits(jsonb,text,text,text,text,text,text,text,text) from public;
grant execute on function create_order_with_benefits(jsonb,text,text,text,text,text,text,text,text) to authenticated;

-- Remise du bon découverte sur la prochaine prestation (minimum appliqué au tarif du soin).
create or replace function create_appointment_hold_with_benefits(
  p_service uuid,p_professional uuid,p_start timestamptz,p_contact_name text,p_contact_phone text,
  p_contact_email text default null,p_coupon text default null,p_discovery_voucher text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_user uuid:=auth.uid(); v_id uuid; v_coupon coupons; v_voucher discovery_vouchers; v_price int;
begin
  if v_user is null then raise exception 'auth_required' using errcode='28000'; end if;
  if not has_role('customer') then raise exception 'customer_required' using errcode='42501'; end if;
  if nullif(trim(p_coupon),'') is not null and nullif(trim(p_discovery_voucher),'') is not null then raise exception 'one_benefit_code_at_a_time'; end if;
  v_id := create_appointment_hold(p_service,p_professional,p_start,null,p_contact_name,p_contact_phone,p_contact_email);
  select price_fcfa into v_price from appointments where id=v_id;
  if nullif(trim(p_coupon),'') is not null then
    select * into v_coupon from coupons where upper(code)=upper(trim(p_coupon)) and is_active and issued_to=v_user
      and activity in ('any','center') and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now())
      and (max_uses is null or used_count<max_uses) and min_order_fcfa<=v_price for update;
    if not found then raise exception 'invalid_coupon'; end if;
    update coupons set used_count=used_count+1 where id=v_coupon.id;
    update appointments set coupon_id=v_coupon.id,coupon_redeemed=true,
      price_fcfa=greatest(0,v_price-coalesce(v_coupon.discount_fcfa,(v_price*v_coupon.discount_percent)/100)) where id=v_id;
  elsif nullif(trim(p_discovery_voucher),'') is not null then
    select * into v_voucher from discovery_vouchers where upper(code)=upper(trim(p_discovery_voucher)) and status='available'
      and (issued_to is null or issued_to=v_user) and activity in ('any','center')
      and (valid_from is null or valid_from<=now()) and (valid_until is null or valid_until>now()) for update;
    if not found then raise exception 'invalid_discovery_voucher'; end if;
    if v_price < v_voucher.min_purchase_fcfa then raise exception 'invalid_discovery_voucher'; end if;
    update discovery_vouchers set status='used',used_appointment_id=v_id where id=v_voucher.id;
    update appointments set discovery_voucher_id=v_voucher.id,discovery_voucher_redeemed=true,price_fcfa=greatest(0,v_price-v_voucher.value_fcfa) where id=v_id;
  end if;
  return v_id;
end $$;
revoke all on function create_appointment_hold_with_benefits(uuid,uuid,timestamptz,text,text,text,text,text) from public;
grant execute on function create_appointment_hold_with_benefits(uuid,uuid,timestamptz,text,text,text,text,text) to authenticated;

create or replace function reschedule_appointment(p_id uuid,p_start timestamptz) returns void
language plpgsql security definer set search_path=public as $$
declare a appointments; v_duration int; v_prep int; v_new tstzrange; v_local timestamp; v_dow int;
begin
  select * into a from appointments where id=p_id and user_id=auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if not has_role('customer') then raise exception 'forbidden' using errcode='42501'; end if;
  if a.status not in ('pending','confirmed') or lower(a.during)<=now() then raise exception 'not_reschedulable'; end if;
  if p_start<=now() then raise exception 'invalid_slot'; end if;
  select coalesce(ct.duration_minutes,sv.duration_minutes),sv.prep_minutes into v_duration,v_prep
    from services sv left join consultation_types ct on ct.id=a.consultation_type_id and ct.service_id=sv.id where sv.id=a.service_id and sv.is_active;
  if v_duration is null then raise exception 'service_unavailable'; end if;
  v_new := tstzrange(p_start,p_start+make_interval(mins=>v_duration));
  v_local := p_start at time zone 'Africa/Douala'; v_dow := extract(dow from v_local)::int;
  if not exists(select 1 from professional_services ps join professionals p on p.id=ps.professional_id
    where ps.professional_id=a.professional_id and ps.service_id=a.service_id and p.is_active and p.is_validated)
    or not exists(select 1 from professional_availabilities av where av.professional_id=a.professional_id and av.weekday=v_dow
      and v_local::time>=av.start_time and v_local::time+make_interval(mins=>v_duration)<=av.end_time
      and mod(extract(epoch from (v_local::time-av.start_time))::int,900)=0)
    or exists(select 1 from professional_breaks b where b.professional_id=a.professional_id and b.weekday=v_dow
      and tstzrange((v_local::date+b.start_time) at time zone 'Africa/Douala',(v_local::date+b.end_time) at time zone 'Africa/Douala') && v_new)
    or exists(select 1 from professional_time_off t where t.professional_id=a.professional_id and t.during && v_new)
    or exists(select 1 from appointments other where other.id<>a.id and other.professional_id=a.professional_id
      and other.during && tstzrange(lower(v_new),upper(v_new)+make_interval(mins=>v_prep))
      and (other.status in ('pending','confirmed') or (other.status='hold' and other.hold_expires_at>now()))) then
    raise exception 'slot_unavailable';
  end if;
  insert into appointment_reschedule_history(appointment_id,old_during,new_during) values(p_id,a.during,v_new);
  update appointments set during=v_new,updated_at=now() where id=p_id;
exception when exclusion_violation then raise exception 'slot_unavailable';
end $$;
revoke all on function reschedule_appointment(uuid,timestamptz) from public;
grant execute on function reschedule_appointment(uuid,timestamptz) to authenticated;

create or replace function admin_redeem_gift_card(p_code text,p_amount int,p_order uuid default null,p_appointment uuid default null)
returns int language plpgsql security definer set search_path=public as $$
declare g gift_cards; v_owner uuid; v_balance int;
begin
  if not has_permission('loyalty.manage') then raise exception 'forbidden' using errcode='42501'; end if;
  if p_amount<=0 or (p_order is null and p_appointment is null) or (p_order is not null and p_appointment is not null) then raise exception 'invalid_redemption'; end if;
  if p_order is not null then select user_id into v_owner from orders where id=p_order for update;
  else select user_id into v_owner from appointments where id=p_appointment for update; end if;
  if not found then raise exception 'reference_not_found'; end if;
  select * into g from gift_cards where upper(code)=upper(trim(p_code)) for update;
  if not found or g.status<>'available' or (g.expires_at is not null and g.expires_at<=now())
    or (g.issued_to is not null and g.issued_to is distinct from v_owner) or g.balance_fcfa<p_amount then raise exception 'invalid_gift_card'; end if;
  v_balance:=g.balance_fcfa-p_amount;
  update gift_cards set balance_fcfa=v_balance,status=case when v_balance=0 then 'used' else 'available' end where id=g.id;
  insert into gift_card_transactions(gift_card_id,amount_fcfa,order_id,appointment_id) values(g.id,-p_amount,p_order,p_appointment);
  return v_balance;
end $$;
revoke all on function admin_redeem_gift_card(text,int,uuid,uuid) from public,anon;
grant execute on function admin_redeem_gift_card(text,int,uuid,uuid) to authenticated;

create or replace function restore_gift_card_on_cancel(p_order uuid default null,p_appointment uuid default null) returns int
language plpgsql security definer set search_path=public as $$
declare tx record; v_count int:=0; v_balance int;
begin
  for tx in select t.id,t.gift_card_id,abs(t.amount_fcfa) amount from gift_card_transactions t
    where t.amount_fcfa<0 and ((p_order is not null and t.order_id=p_order) or (p_appointment is not null and t.appointment_id=p_appointment))
      and not exists(select 1 from gift_card_refunds r where r.gift_card_transaction_id=t.id) for update
  loop
    insert into gift_card_refunds(gift_card_transaction_id) values(tx.id) on conflict do nothing;
    if not found then continue; end if;
    update gift_cards set balance_fcfa=balance_fcfa+tx.amount,
      status=case when expires_at is not null and expires_at<=now() then 'expired' else 'available' end
      where id=tx.gift_card_id returning balance_fcfa into v_balance;
    insert into gift_card_transactions(gift_card_id,amount_fcfa,order_id,appointment_id) values(tx.gift_card_id,tx.amount,p_order,p_appointment);
    v_count:=v_count+1;
  end loop;
  return v_count;
end $$;
revoke all on function restore_gift_card_on_cancel(uuid,uuid) from public,anon,authenticated;

create or replace function refund_order_gift_card() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status in ('cancelled','payment_failed') and old.status is distinct from new.status then perform restore_gift_card_on_cancel(new.id,null); end if;
  return new;
end $$;
drop trigger if exists orders_gift_card_refund on orders;
create trigger orders_gift_card_refund after update of status on orders for each row execute function refund_order_gift_card();

create or replace function refund_appointment_gift_card() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='cancelled' and old.status is distinct from 'cancelled' then perform restore_gift_card_on_cancel(null,new.id); end if;
  return new;
end $$;
drop trigger if exists appointments_gift_card_refund on appointments;
create trigger appointments_gift_card_refund after update of status on appointments for each row execute function refund_appointment_gift_card();

-- Une annulation libère les codes réservés lors du hold. Les paiements effectués restent consommés.
create or replace function release_appointment_benefits() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status in ('cancelled','expired') and old.status is distinct from new.status then
    if new.coupon_id is not null and new.coupon_redeemed then
      update coupons set used_count=greatest(0,used_count-1) where id=new.coupon_id;
      new.coupon_redeemed:=false;
    end if;
    if new.discovery_voucher_id is not null and new.discovery_voucher_redeemed then
      update discovery_vouchers set status='available',used_appointment_id=null where id=new.discovery_voucher_id and used_appointment_id=new.id;
      new.discovery_voucher_redeemed:=false;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists appointments_release_benefits on appointments;
create trigger appointments_release_benefits before update of status on appointments for each row execute function release_appointment_benefits();

create or replace function reward_completed_treatment() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; v_code text; v_voucher text;
begin
  if new.status='completed' and old.status is distinct from 'completed' and new.user_id is not null then
    insert into loyalty_accounts(user_id,completed_treatments) values(new.user_id,1)
      on conflict(user_id) do update set completed_treatments=loyalty_accounts.completed_treatments+1 returning completed_treatments into n;
    if mod(n,10)=0 then
      v_code := 'CDA20-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,16));
      insert into coupons(code,discount_percent,min_order_fcfa,max_uses,used_count,starts_at,is_active,issued_to,activity)
        values(v_code,20,0,1,0,now(),true,new.user_id,'center');
      insert into notifications(user_id,title,body) values(new.user_id,'Votre soin fidélité est disponible','10 soins réalisés : utilisez le code '||v_code||' pour bénéficier de -20 % sur votre prochain soin.');
    end if;
    if new.price_fcfa>=30000 then
      v_voucher:='CDA5K-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,16));
      insert into discovery_vouchers(code,value_fcfa,min_purchase_fcfa,activity,conditions,valid_from,valid_until,issued_to,source_appointment_id)
        values(v_voucher,5000,30000,'any','Bon valable sur le prochain achat ou soin de 30 000 FCFA minimum.',now(),now()+interval '60 days',new.user_id,new.id)
        on conflict(source_appointment_id) do nothing;
      if found then insert into notifications(user_id,title,body) values(new.user_id,'Votre bon découverte est disponible','Votre soin vous donne droit à 5 000 FCFA sur un prochain achat ou soin de 30 000 FCFA minimum. Code : '||v_voucher||'. Valable 60 jours.'); end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists appointments_reward_treatment on appointments;
create trigger appointments_reward_treatment after update of status on appointments for each row execute function reward_completed_treatment();

create or replace function release_order_coupon() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status in ('cancelled','payment_failed') and old.status is distinct from new.status and old.coupon_id is not null and not new.coupon_released then
    update coupons set used_count=greatest(0,used_count-1) where id=old.coupon_id;
    new.coupon_released:=true;
  end if;
  return new;
end $$;
drop trigger if exists orders_release_coupon on orders;
create trigger orders_release_coupon before update of status on orders for each row execute function release_order_coupon();

-- Historique des statuts accessible au client, et délais de rappel idempotents.
revoke all on function log_order_status(),release_order_discovery_voucher(),release_order_coupon(),issue_discovery_voucher_for_paid_order(),refund_order_gift_card(),release_appointment_benefits(),reward_completed_treatment(),refund_appointment_gift_card() from public,anon,authenticated;

