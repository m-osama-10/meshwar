-- ============================================================
-- Meshwar | مشوار — Schema migration (PostgreSQL / Supabase)
-- Tables, indexes, constraints. UUID PKs, FKs, timestamps.
-- ============================================================

-- Roles (reference table)
CREATE TABLE IF NOT EXISTS roles (
  id   text PRIMARY KEY,
  label text NOT NULL
);

-- Profiles (customers + admins). In production with Supabase Auth,
-- profiles.id mirrors auth.users.id. password_hash is used by the
-- dev/credentials provider and is NULL for Supabase-Auth-only users.
CREATE TABLE IF NOT EXISTS profiles (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text,
  full_name     text,
  phone         text,
  role          text NOT NULL DEFAULT 'customer' REFERENCES roles(id),
  locale        text NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar','en')),
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

CREATE TABLE IF NOT EXISTS addresses (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label        text,
  governorate  text NOT NULL,
  city         text NOT NULL,
  address_line text NOT NULL,
  notes        text,
  phone        text,
  is_default   boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_addresses_profile ON addresses(profile_id);

CREATE TABLE IF NOT EXISTS categories (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  name_en        text NOT NULL,
  name_ar        text NOT NULL,
  description_en text,
  description_ar text,
  image_path     text,
  parent_id      uuid REFERENCES categories(id) ON DELETE SET NULL,
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id);

CREATE TABLE IF NOT EXISTS collections (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  name_en        text NOT NULL,
  name_ar        text NOT NULL,
  description_en text,
  description_ar text,
  image_path     text,
  is_seasonal    boolean NOT NULL DEFAULT false,
  starts_at      timestamptz,
  ends_at        timestamptz,
  is_active      boolean NOT NULL DEFAULT true,
  sort_order     integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  sku_base       text NOT NULL,
  name_en        text NOT NULL,
  name_ar        text NOT NULL,
  category_id    uuid REFERENCES categories(id) ON DELETE SET NULL,
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','archived')),
  is_featured    boolean NOT NULL DEFAULT false,
  is_bestseller  boolean NOT NULL DEFAULT false,
  is_new_arrival boolean NOT NULL DEFAULT false,
  regular_price  numeric(10,2) NOT NULL CHECK (regular_price >= 0),
  sale_price     numeric(10,2) CHECK (sale_price IS NULL OR sale_price < regular_price),
  fabric_en      text,
  fabric_ar      text,
  care_en        text,
  care_ar        text,
  tags           text[] NOT NULL DEFAULT '{}',
  rating_avg     numeric(3,2) NOT NULL DEFAULT 0,
  rating_count   integer NOT NULL DEFAULT 0,
  sales_count    integer NOT NULL DEFAULT 0,
  view_count     integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(is_featured) WHERE is_featured;
CREATE INDEX IF NOT EXISTS idx_products_new ON products(is_new_arrival) WHERE is_new_arrival;
CREATE INDEX IF NOT EXISTS idx_products_bestseller ON products(is_bestseller) WHERE is_bestseller;
CREATE INDEX IF NOT EXISTS idx_products_price ON products(regular_price);

-- Localized extended content (name/description per locale)
CREATE TABLE IF NOT EXISTS product_translations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  locale      text NOT NULL CHECK (locale IN ('ar','en')),
  name        text,
  description text,
  UNIQUE(product_id, locale)
);

-- Product → collections (many-to-many)
CREATE TABLE IF NOT EXISTS product_collections (
  product_id    uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  sort_order    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, collection_id)
);
CREATE INDEX IF NOT EXISTS idx_pc_collection ON product_collections(collection_id);

CREATE TABLE IF NOT EXISTS colors (
  id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug    text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ar text NOT NULL,
  hex     text NOT NULL DEFAULT '#000000'
);

CREATE TABLE IF NOT EXISTS sizes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       text NOT NULL UNIQUE,
  name_en    text NOT NULL,
  name_ar    text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  group_name text NOT NULL DEFAULT 'adult' CHECK (group_name IN ('adult','kids'))
);

-- Custom size charts (measurements in cm) per product
CREATE TABLE IF NOT EXISTS size_charts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  data       jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(product_id)
);

CREATE TABLE IF NOT EXISTS product_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  path       text NOT NULL,
  alt        text,
  color_id   uuid REFERENCES colors(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  width      integer,
  height     integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_product_images ON product_images(product_id, sort_order);

CREATE TABLE IF NOT EXISTS product_variants (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku            text NOT NULL UNIQUE,
  color_id       uuid REFERENCES colors(id) ON DELETE RESTRICT,
  size_id        uuid REFERENCES sizes(id) ON DELETE RESTRICT,
  price_override numeric(10,2),
  is_active      boolean NOT NULL DEFAULT true,
  image_path     text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_variant_combo
  ON product_variants(product_id, COALESCE(color_id::text,'-'), COALESCE(size_id::text,'-'));

CREATE TABLE IF NOT EXISTS inventory (
  variant_id          uuid PRIMARY KEY REFERENCES product_variants(id) ON DELETE CASCADE,
  on_hand             integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved            integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 3,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS carts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  token      text NOT NULL UNIQUE,
  coupon_id  uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_carts_profile ON carts(profile_id);

CREATE TABLE IF NOT EXISTS cart_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id    uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity   integer NOT NULL CHECK (quantity > 0),
  added_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE(cart_id, variant_id)
);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items(cart_id);

CREATE TABLE IF NOT EXISTS wishlists (
  profile_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wishlist_items (
  wishlist_id uuid NOT NULL REFERENCES wishlists(profile_id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  added_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (wishlist_id, product_id)
);

CREATE TABLE IF NOT EXISTS coupons (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code              text NOT NULL UNIQUE,
  type              text NOT NULL CHECK (type IN ('percent','fixed','free_shipping')),
  value             numeric(10,2) NOT NULL DEFAULT 0,
  min_order_amount  numeric(10,2) NOT NULL DEFAULT 0,
  max_uses          integer,
  max_uses_per_user integer,
  used_count        integer NOT NULL DEFAULT 0,
  starts_at         timestamptz,
  ends_at           timestamptz,
  applies_to        text NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all','products','collections')),
  product_ids       uuid[] NOT NULL DEFAULT '{}',
  collection_ids    uuid[] NOT NULL DEFAULT '{}',
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code) WHERE is_active;

CREATE TABLE IF NOT EXISTS coupon_usages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id  uuid NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  order_id   uuid,
  profile_id uuid,
  used_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon ON coupon_usages(coupon_id);

CREATE TABLE IF NOT EXISTS shipping_rates (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  governorate    text NOT NULL UNIQUE,
  fee            numeric(10,2) NOT NULL DEFAULT 50,
  free_threshold numeric(10,2),
  cod_fee        numeric(10,2) NOT NULL DEFAULT 0,
  est_days_min   integer NOT NULL DEFAULT 2,
  est_days_max   integer NOT NULL DEFAULT 5,
  is_enabled     boolean NOT NULL DEFAULT true,
  sort_order     integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number   text NOT NULL UNIQUE,
  profile_id     uuid REFERENCES profiles(id) ON DELETE SET NULL,
  email          text NOT NULL,
  customer_name  text NOT NULL,
  phone          text NOT NULL,
  governorate    text NOT NULL,
  city           text NOT NULL,
  address_line   text NOT NULL,
  notes          text,
  locale         text NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar','en')),
  subtotal       numeric(10,2) NOT NULL,
  discount_total numeric(10,2) NOT NULL DEFAULT 0,
  shipping_fee   numeric(10,2) NOT NULL DEFAULT 0,
  cod_fee        numeric(10,2) NOT NULL DEFAULT 0,
  grand_total    numeric(10,2) NOT NULL,
  coupon_id      uuid REFERENCES coupons(id) ON DELETE SET NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('cod','card')),
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending','paid','failed','refunded')),
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled','returned')),
  tracking_number text,
  placed_at      timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_profile ON orders(profile_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_placed ON orders(placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_gov ON orders(governorate);

CREATE TABLE IF NOT EXISTS order_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id      uuid REFERENCES products(id) ON DELETE SET NULL,
  variant_id      uuid REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name_en text NOT NULL,
  product_name_ar text NOT NULL,
  sku             text NOT NULL,
  color_en        text,
  color_ar        text,
  size_en         text,
  size_ar         text,
  image_path      text,
  quantity        integer NOT NULL CHECK (quantity > 0),
  unit_price      numeric(10,2) NOT NULL,
  line_total      numeric(10,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS order_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type       text NOT NULL,
  message    text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id);

CREATE TABLE IF NOT EXISTS payments (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id               uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider               text NOT NULL DEFAULT 'paymob',
  provider_order_id      text,
  provider_transaction_id text,
  amount                 numeric(10,2) NOT NULL,
  currency               text NOT NULL DEFAULT 'EGP',
  method                 text,
  status                 text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','refunded')),
  raw                    jsonb,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_provider_order ON payments(provider, provider_order_id)
  WHERE provider_order_id IS NOT NULL;

-- Idempotent webhook event log
CREATE TABLE IF NOT EXISTS payment_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider    text NOT NULL,
  event_id    text NOT NULL,
  event_type  text,
  payload     jsonb,
  processed   boolean NOT NULL DEFAULT false,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider, event_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  profile_id  uuid REFERENCES profiles(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  rating      integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title       text,
  body        text,
  is_approved boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id, is_approved);

CREATE TABLE IF NOT EXISTS banners (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  placement     text NOT NULL CHECK (placement IN ('hero','top','mid','category')),
  title_en      text, title_ar text,
  subtitle_en   text, subtitle_ar text,
  cta_label_en  text, cta_label_ar text,
  cta_url       text,
  image_path    text,
  sort_order    integer NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  starts_at     timestamptz,
  ends_at       timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Homepage section composition (admin-editable)
CREATE TABLE IF NOT EXISTS homepage_sections (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key        text NOT NULL UNIQUE,
  is_enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  config     jsonb NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS store_settings (
  id                     integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name_en          text NOT NULL DEFAULT 'Meshwar',
  store_name_ar          text NOT NULL DEFAULT 'مَشوار',
  slogan_en              text NOT NULL DEFAULT 'A Look That Feels Like You',
  slogan_ar              text NOT NULL DEFAULT 'إطلالة تشبهك',
  announcement_en        text,
  announcement_ar        text,
  announcement_enabled   boolean NOT NULL DEFAULT true,
  support_email          text,
  support_phone          text,
  whatsapp               text,
  address                text,
  instagram_url          text,
  facebook_url           text,
  tiktok_url             text,
  instagram_handle       text,
  instagram_images       text[] NOT NULL DEFAULT '{}',
  meta_pixel_id          text,
  ga_id                  text,
  cod_enabled            boolean NOT NULL DEFAULT true,
  card_enabled           boolean NOT NULL DEFAULT false,
  default_free_threshold numeric(10,2),
  cod_fee                numeric(10,2) NOT NULL DEFAULT 0,
  default_locale         text NOT NULL DEFAULT 'ar' CHECK (default_locale IN ('ar','en')),
  about_en               text,
  about_ar               text,
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       text NOT NULL UNIQUE,
  title_en   text NOT NULL,
  title_ar   text NOT NULL,
  body_en    text,
  body_ar    text,
  is_published boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email      text NOT NULL UNIQUE,
  locale     text NOT NULL DEFAULT 'ar',
  source     text NOT NULL DEFAULT 'homepage',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used       boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prt_profile ON password_reset_tokens(profile_id);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  email      text NOT NULL,
  subject    text,
  message    text NOT NULL,
  is_read    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_outbox (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email   text NOT NULL,
  subject    text NOT NULL,
  body_html  text NOT NULL,
  locale     text NOT NULL DEFAULT 'ar',
  status     text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed')),
  error      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at    timestamptz
);
CREATE INDEX IF NOT EXISTS idx_email_outbox_status ON email_outbox(status);

-- Migration bookkeeping
CREATE TABLE IF NOT EXISTS _migrations (
  name       text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
