-- Commandes côté serveur, paiement vérifié, tableau de bord. Aucun prix n'est lu depuis le client.

-- Frais de livraison / règles : configurés par la direction dans site_settings (aucune valeur par défaut inventée).
--   shipping_fee_fcfa (nombre), free_shipping_threshold_fcfa (nombre, optionnel)

create or replace function create_order(
  p_items jsonb,                 -- [{"product_id": uuid, "quantity": int}]
  p_delivery_method text,
  p_recipient text, p_phone text, p_city text, p_details text,
  p_email text default null, p_coupon text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); v_item jsonb; v_prod products; v_qty int; v_stock int;
  v_subtotal int := 0; v_discount int := 0; v_shipping int := 0; v_addr uuid; v_order uuid;
  v_coupon coupons; v_threshold int;
begin
  if v_user is null then raise exception 'auth_required' using errcode = '28000'; end if;
  if p_delivery_method not in ('delivery','pickup') then raise exception 'invalid_delivery'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;

  if p_delivery_method = 'delivery' then
    if coalesce(trim(p_recipient),'') = '' or coalesce(trim(p_phone),'') = '' or coalesce(trim(p_city),'') = '' then
      raise exception 'address_required';
    end if;
    insert into shipping_addresses (recipient, phone, city, details) values (p_recipient, p_phone, p_city, p_details) returning id into v_addr;
  end if;

  insert into orders (user_id, delivery_method, shipping_address_id, contact_email, contact_phone, subtotal_fcfa, total_fcfa)
  values (v_user, p_delivery_method, v_addr, p_email, p_phone, 0, 0) returning id into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 99 then raise exception 'invalid_quantity'; end if;
    select * into v_prod from products where id = (v_item->>'product_id')::uuid and is_active;
    if not found then raise exception 'product_unavailable'; end if;
    update inventory set quantity = quantity - v_qty, updated_at = now()
      where product_id = v_prod.id and quantity >= v_qty returning quantity into v_stock;
    if not found then raise exception 'out_of_stock:%', v_prod.name; end if;
    insert into order_items (order_id, product_id, product_name, unit_price_fcfa, quantity)
      values (v_order, v_prod.id, v_prod.name, v_prod.price_fcfa, v_qty);
    v_subtotal := v_subtotal + v_prod.price_fcfa * v_qty;
  end loop;

  if p_coupon is not null and trim(p_coupon) <> '' then
    select * into v_coupon from coupons where upper(code) = upper(trim(p_coupon)) and is_active
      and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
      and (max_uses is null or used_count < max_uses) and min_order_fcfa <= v_subtotal for update;
    if not found then raise exception 'invalid_coupon'; end if;
    v_discount := least(v_subtotal, coalesce(v_coupon.discount_fcfa, (v_subtotal * v_coupon.discount_percent) / 100));
    update coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;

  if p_delivery_method = 'delivery' then
    select (value #>> '{}')::int into v_shipping from site_settings where key = 'shipping_fee_fcfa';
    select (value #>> '{}')::int into v_threshold from site_settings where key = 'free_shipping_threshold_fcfa';
    v_shipping := coalesce(v_shipping, 0);
    if v_threshold is not null and v_subtotal - v_discount >= v_threshold then v_shipping := 0; end if;
  end if;

  update orders set subtotal_fcfa = v_subtotal, discount_fcfa = v_discount, shipping_fcfa = v_shipping,
    total_fcfa = v_subtotal - v_discount + v_shipping, coupon_id = v_coupon.id where id = v_order;
  return v_order;
end $$;

-- Création de la transaction de paiement (statut pending). Appelée côté serveur après create_order.
create or replace function create_payment_for_order(p_order uuid, p_provider text, p_method text)
returns table (payment_id uuid, reference text, amount_fcfa int)
language plpgsql security definer set search_path = public as $$
declare o orders; p payments;
begin
  select * into o from orders where id = p_order and user_id = auth.uid() and status = 'pending_payment';
  if not found then raise exception 'order_not_payable'; end if;
  if o.total_fcfa <= 0 then raise exception 'nothing_to_pay'; end if;
  insert into payments (order_id, provider, method, amount_fcfa) values (o.id, p_provider, p_method, o.total_fcfa) returning * into p;
  return query select p.id, p.reference, p.amount_fcfa;
end $$;

-- Marque une commande payée : SERVICE ROLE UNIQUEMENT, après vérification réelle auprès du prestataire.
create or replace function mark_payment_result(p_payment uuid, p_status text, p_provider_reference text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare pay payments;
begin
  if p_status not in ('succeeded','failed','cancelled') then raise exception 'invalid_status'; end if;
  select * into pay from payments where id = p_payment for update;
  if not found then raise exception 'not_found'; end if;
  if pay.status = 'succeeded' then return; end if; -- idempotent
  update payments set status = p_status, provider_reference = coalesce(p_provider_reference, provider_reference),
    verified_at = case when p_status = 'succeeded' then now() end where id = p_payment;
  if pay.order_id is not null then
    if p_status = 'succeeded' then
      update orders set status = 'paid' where id = pay.order_id and status = 'pending_payment';
    else
      update orders set status = case when p_status = 'failed' then 'payment_failed' else 'cancelled' end
        where id = pay.order_id and status = 'pending_payment';
      update inventory i set quantity = i.quantity + oi.quantity
        from order_items oi where oi.order_id = pay.order_id and i.product_id = oi.product_id;
    end if;
  end if;
  insert into audit_logs (action, entity, entity_id, meta) values ('payment.' || p_status, 'payment', p_payment::text, jsonb_build_object('order', pay.order_id));
end $$;
revoke all on function mark_payment_result from public, anon, authenticated;
grant execute on function mark_payment_result to service_role;
revoke all on function create_order, create_payment_for_order from public;
grant execute on function create_order, create_payment_for_order to authenticated;

-- Changement de statut d'une commande par le personnel (jamais vers "paid" : réservé à la vérification du paiement).
create or replace function admin_set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not has_permission('orders.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('preparing','ready','shipped','delivered','cancelled') then raise exception 'invalid_status'; end if;
  if p_status <> 'cancelled' and not exists (select 1 from orders where id = p_order and status in ('paid','preparing','ready','shipped')) then
    raise exception 'order_not_paid';
  end if;
  update orders set status = p_status where id = p_order;
  insert into audit_logs (actor_id, action, entity, entity_id, meta) values (auth.uid(), 'order.status', 'order', p_order::text, jsonb_build_object('status', p_status));
end $$;
revoke all on function admin_set_order_status from public;
grant execute on function admin_set_order_status to authenticated;

-- Tableau de bord : uniquement des chiffres réels calculés depuis la base.
create or replace function dashboard_stats(p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not has_permission('reports.view') then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'revenue_shop_fcfa', coalesce((select sum(total_fcfa) from orders where status in ('paid','preparing','ready','shipped','delivered') and created_at >= p_from and created_at < p_to), 0),
    'revenue_center_fcfa', coalesce((select sum(price_fcfa) from appointments where status = 'completed' and lower(during) >= p_from and lower(during) < p_to), 0),
    'orders_count', (select count(*) from orders where created_at >= p_from and created_at < p_to),
    'orders_paid_count', (select count(*) from orders where status in ('paid','preparing','ready','shipped','delivered') and created_at >= p_from and created_at < p_to),
    'orders_to_prepare', (select count(*) from orders where status = 'paid'),
    'pending_payments', (select count(*) from payments where status = 'pending'),
    'appointments_count', (select count(*) from appointments where status <> 'hold' and status <> 'expired' and lower(during) >= p_from and lower(during) < p_to),
    'appointments_today', (select count(*) from appointments where status in ('pending','confirmed') and (lower(during) at time zone 'Africa/Douala')::date = (now() at time zone 'Africa/Douala')::date),
    'cancellations', (select count(*) from appointments where status = 'cancelled' and lower(during) >= p_from and lower(during) < p_to),
    'completed', (select count(*) from appointments where status = 'completed' and lower(during) >= p_from and lower(during) < p_to),
    'no_shows', (select count(*) from appointments where status = 'no_show' and lower(during) >= p_from and lower(during) < p_to),
    'low_stock', (select count(*) from inventory i join products p on p.id = i.product_id where p.is_active and i.quantity <= i.low_stock_threshold),
    'new_customers', (select count(*) from profiles where created_at >= p_from and created_at < p_to),
    'top_products', coalesce((select jsonb_agg(t) from (
        select oi.product_name as name, sum(oi.quantity)::int as qty from order_items oi join orders o on o.id = oi.order_id
        where o.status in ('paid','preparing','ready','shipped','delivered') and o.created_at >= p_from and o.created_at < p_to
        group by oi.product_name order by qty desc limit 5) t), '[]'::jsonb),
    'top_services', coalesce((select jsonb_agg(t) from (
        select s.name, count(*)::int as qty from appointments a join services s on s.id = a.service_id
        where a.status in ('confirmed','completed','pending') and lower(a.during) >= p_from and lower(a.during) < p_to
        group by s.name order by qty desc limit 5) t), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function dashboard_stats from public;
grant execute on function dashboard_stats to authenticated;
