-- COCON d'ALUR — schéma principal. Montants en FCFA (entiers, sans décimales).
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────── Identité & rôles ─────────
create table roles (
  id text primary key,
  label text not null,
  permissions text[] not null default '{}'
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id text not null references roles(id),
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

create table customer_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('whatsapp','email','marketing','health_data')),
  granted boolean not null,
  created_at timestamptz not null default now()
);

create table customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text,
  recipient text not null,
  phone text not null,
  city text not null,
  neighborhood text,
  details text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table shipping_addresses (
  id uuid primary key default gen_random_uuid(),
  recipient text not null,
  phone text not null,
  city text not null,
  neighborhood text,
  details text,
  created_at timestamptz not null default now()
);

-- ───────── Boutique ─────────
create table product_categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references product_categories(id) on delete set null,
  slug text not null unique,
  name text not null,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references product_categories(id) on delete set null,
  slug text not null unique,
  name text not null,
  brand text,
  description text,
  usage_advice text, -- conseils d'utilisation : à valider par la direction avant publication
  price_fcfa int not null check (price_fcfa >= 0),
  compare_at_price_fcfa int check (compare_at_price_fcfa is null or compare_at_price_fcfa >= 0),
  is_active boolean not null default true,
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on products(category_id) where is_active;
create index products_search_idx on products using gin (to_tsvector('french', name || ' ' || coalesce(brand,'') || ' ' || coalesce(description,'')));

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  storage_path text not null,
  alt text,
  sort_order int not null default 0
);
create index product_images_product_idx on product_images(product_id);

create table inventory (
  product_id uuid primary key references products(id) on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  low_stock_threshold int not null default 5,
  updated_at timestamptz not null default now()
);

create table product_recommendations (
  product_id uuid not null references products(id) on delete cascade,
  recommended_id uuid not null references products(id) on delete cascade,
  kind text not null default 'complementary' check (kind in ('complementary','bought_together','similar')),
  sort_order int not null default 0,
  primary key (product_id, recommended_id),
  check (product_id <> recommended_id)
);

create table promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  banner_path text,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_percent int check (discount_percent between 1 and 100),
  discount_fcfa int check (discount_fcfa > 0),
  min_order_fcfa int not null default 0,
  max_uses int,
  used_count int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  check ((discount_percent is not null) <> (discount_fcfa is not null))
);

-- ───────── Commandes & paiements ─────────
create table orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CDA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','preparing','ready','shipped','delivered','cancelled','payment_failed')),
  delivery_method text not null default 'delivery' check (delivery_method in ('delivery','pickup')),
  shipping_address_id uuid references shipping_addresses(id),
  contact_email text,
  contact_phone text,
  subtotal_fcfa int not null check (subtotal_fcfa >= 0),
  discount_fcfa int not null default 0 check (discount_fcfa >= 0),
  shipping_fcfa int not null default 0 check (shipping_fcfa >= 0),
  total_fcfa int not null check (total_fcfa >= 0),
  coupon_id uuid references coupons(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on orders(user_id, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  product_name text not null,
  unit_price_fcfa int not null check (unit_price_fcfa >= 0),
  quantity int not null check (quantity > 0)
);
create index order_items_order_idx on order_items(order_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('PAY-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  order_id uuid references orders(id) on delete cascade,
  appointment_id uuid, -- FK ajoutée après la création de appointments
  provider text not null,
  provider_reference text,
  method text check (method in ('mtn_momo','orange_money','card')),
  amount_fcfa int not null check (amount_fcfa > 0),
  status text not null default 'pending' check (status in ('pending','succeeded','failed','cancelled')),
  verified_at timestamptz, -- renseigné uniquement après vérification serveur auprès du prestataire
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (order_id is not null or appointment_id is not null)
);
create index payments_order_idx on payments(order_id);

create table payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references payments(id) on delete cascade,
  provider text not null,
  event_id text not null,
  payload jsonb not null,
  signature_valid boolean not null,
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ───────── Centre de bien-être ─────────
create table service_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  kind text not null default 'aesthetic' check (kind in ('aesthetic','nutrition','physiotherapy','workshop')),
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references service_categories(id),
  slug text not null unique,
  name text not null,
  description text,
  photo_path text,
  duration_minutes int not null check (duration_minutes between 5 and 480),
  prep_minutes int not null default 0 check (prep_minutes >= 0),
  price_fcfa int not null check (price_fcfa >= 0),
  pay_online boolean not null default false,
  conditions text,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table consultation_types (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references services(id) on delete cascade,
  label text not null, -- ex. première consultation, suivi
  duration_minutes int not null check (duration_minutes > 0),
  price_fcfa int not null check (price_fcfa >= 0),
  is_active boolean not null default true
);

create table professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null,
  job_title text not null,
  kind text not null check (kind in ('esthetician','dermo_advisor','physiotherapist','nutritionist','other')),
  photo_path text,
  bio text,
  specialties text[] not null default '{}',
  is_validated boolean not null default false, -- jamais publié sans validation de l'administration
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table professional_profiles (
  professional_id uuid primary key references professionals(id) on delete cascade,
  qualifications text, -- validées par le professionnel concerné
  approach text,
  languages text[] not null default '{}'
);

create table professional_services (
  professional_id uuid not null references professionals(id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  primary key (professional_id, service_id)
);

create table professional_availabilities (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = dimanche
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);
create index prof_avail_idx on professional_availabilities(professional_id, weekday);

create table professional_breaks (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);

create table professional_time_off (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id) on delete cascade,
  during tstzrange not null,
  reason text,
  created_at timestamptz not null default now()
);
create index prof_time_off_idx on professional_time_off using gist (professional_id, during);

-- ───────── Rendez-vous ─────────
create table appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  professional_id uuid not null references professionals(id),
  service_id uuid not null references services(id),
  consultation_type_id uuid references consultation_types(id),
  during tstzrange not null,
  status text not null default 'hold'
    check (status in ('hold','pending','confirmed','cancelled','completed','no_show','expired')),
  hold_expires_at timestamptz,
  price_fcfa int not null check (price_fcfa >= 0),
  contact_name text,
  contact_phone text,
  contact_email text,
  client_note text, -- ne jamais y saisir d'information de santé non nécessaire
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_no_overlap exclude using gist (
    professional_id with =, during with &&
  ) where (status in ('hold','pending','confirmed'))
);
create index appointments_user_idx on appointments(user_id);
create index appointments_prof_idx on appointments using gist (professional_id, during);

alter table payments add constraint payments_appointment_fk
  foreign key (appointment_id) references appointments(id) on delete cascade;

create table appointment_status_history (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references auth.users(id),
  note text,
  created_at timestamptz not null default now()
);

create table professional_private_notes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  author_id uuid not null references auth.users(id),
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────── Fidélité ─────────
create table gift_cards (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  initial_amount_fcfa int not null check (initial_amount_fcfa > 0),
  balance_fcfa int not null check (balance_fcfa >= 0),
  status text not null default 'available' check (status in ('available','used','expired','disabled')),
  expires_at timestamptz,
  issued_to uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table gift_card_transactions (
  id uuid primary key default gen_random_uuid(),
  gift_card_id uuid not null references gift_cards(id) on delete cascade,
  amount_fcfa int not null, -- négatif = utilisation
  order_id uuid references orders(id),
  appointment_id uuid references appointments(id),
  created_at timestamptz not null default now()
);

create table discovery_vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  value_fcfa int not null check (value_fcfa > 0),
  min_purchase_fcfa int not null default 0,
  activity text not null default 'any' check (activity in ('any','pharmacy','center')),
  conditions text,
  valid_from timestamptz,
  valid_until timestamptz,
  status text not null default 'available' check (status in ('available','used','expired','disabled')),
  issued_to uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table loyalty_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  card_number text not null unique default ('CDA-L-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  points int not null default 0 check (points >= 0),
  created_at timestamptz not null default now()
);

create table loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references loyalty_accounts(user_id) on delete cascade,
  points int not null,
  reason text not null,
  order_id uuid references orders(id),
  appointment_id uuid references appointments(id),
  created_at timestamptz not null default now()
);

-- ───────── Communication ─────────
create table notification_templates (
  id uuid primary key default gen_random_uuid(),
  event text not null,
  channel text not null check (channel in ('email','whatsapp')),
  subject text,
  body text not null, -- jamais de donnée de santé dans les gabarits
  is_active boolean not null default true,
  unique (event, channel)
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table notification_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  event text not null,
  channel text not null check (channel in ('email','whatsapp')),
  recipient text not null,
  status text not null default 'queued' check (status in ('queued','sent','delivered','failed','not_configured')),
  provider_message_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table appointment_notifications (
  appointment_id uuid not null references appointments(id) on delete cascade,
  notification_log_id uuid not null references notification_logs(id) on delete cascade,
  primary key (appointment_id, notification_log_id)
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  product_id uuid references products(id) on delete cascade,
  service_id uuid references services(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text,
  is_published boolean not null default false, -- publié après validation
  created_at timestamptz not null default now()
);

-- ───────── Contenu & audit ─────────
create table site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs(created_at desc);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['profiles','product_categories','products','orders','payments','services','professionals','appointments','professional_private_notes','notification_logs']
  loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- Création automatique du profil à l'inscription
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  insert into user_roles (user_id, role_id) values (new.id, 'customer');
  insert into loyalty_accounts (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
