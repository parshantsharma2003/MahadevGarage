-- ============================================================================
-- Migration 001: Core Schema, Constraints, Functions & Integrity Triggers
-- Mahadev Mechanical Car Garage
-- ============================================================================
-- Safe to run multiple times (idempotent).
-- Execute in Supabase Dashboard -> SQL Editor (Step 1 of 3).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Generic updated_at trigger helper
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (authorization source of truth; NEVER auto-promote first user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Returns TRUE only when the caller has role = 'admin' in public.profiles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Automatically create a non-admin profile row whenever an auth user is created.
-- IMPORTANT: role is ALWAYS 'user'. Admins must be explicitly promoted manually.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Defense-in-depth trigger preventing privilege escalation via API keys.
-- Only database superuser/postgres/service_role (auth.role() IS NULL or 'service_role')
-- can assign or modify role = 'admin'.
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  -- Allow trusted server/SQL Editor execution (no client JWT) or service_role
  IF current_user IN ('postgres', 'supabase_admin') OR coalesce(auth.role(), '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.role <> 'user' THEN
    RAISE EXCEPTION 'Cannot self-assign administrator privileges.';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Only database administrators may change profile roles.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- ----------------------------------------------------------------------------
-- 2. services
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 2 AND 80),
  category text NOT NULL DEFAULT 'Mechanical'
    CHECK (category IN ('Mechanical', 'AC & Cooling', 'Wash & Care', 'Detailing', 'Diagnostics', 'Other')),
  description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 10 AND 320),
  full_description text NOT NULL DEFAULT '' CHECK (char_length(full_description) <= 4000),
  price integer NULL CHECK (price IS NULL OR price >= 0),
  price_label text NOT NULL DEFAULT '' CHECK (char_length(price_label) <= 60),
  duration_label text NOT NULL DEFAULT '' CHECK (char_length(duration_label) <= 60),
  features jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(features) = 'array'),
  process_steps jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(process_steps) = 'array'),
  important_notes text NOT NULL DEFAULT '' CHECK (char_length(important_notes) <= 1000),
  image_key text NOT NULL DEFAULT 'full-car-service' CHECK (char_length(image_key) <= 60),
  image_url text NULL CHECK (image_url IS NULL OR image_url = '' OR image_url ~ '^https://'),
  image_alt text NOT NULL DEFAULT '' CHECK (char_length(image_alt) <= 240),
  storage_path text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 100,
  seo_title text NOT NULL DEFAULT '' CHECK (char_length(seo_title) <= 120),
  seo_description text NOT NULL DEFAULT '' CHECK (char_length(seo_description) <= 320),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_services_published_order
  ON public.services (published, sort_order, name);

DROP TRIGGER IF EXISTS trg_services_updated_at ON public.services;
CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. gallery
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gallery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 400),
  alt_text text NOT NULL DEFAULT '' CHECK (char_length(alt_text) <= 240),
  image_url text NOT NULL CHECK (image_url ~ '^https://'),
  storage_path text NOT NULL DEFAULT '',
  thumb_url text NULL CHECK (thumb_url IS NULL OR thumb_url = '' OR thumb_url ~ '^https://'),
  thumb_path text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Workshop'
    CHECK (category IN ('Workshop', 'Mechanical', 'AC Service', 'Car Wash', 'Detailing', 'Carbon Cleaning')),
  sort_order integer NOT NULL DEFAULT 100,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_published_order
  ON public.gallery (published, sort_order, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. enquiries (private; write-only for public visitors)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL CHECK (
    char_length(trim(customer_name)) BETWEEN 2 AND 100
    AND trim(customer_name) ~ '^[A-Za-z]+( [A-Za-z]+)*$'
  ),
  phone text NOT NULL CHECK (phone ~ '^[0-9]{10}$'),
  car_model text NOT NULL DEFAULT '' CHECK (char_length(car_model) <= 120),
  service_id uuid NULL REFERENCES public.services(id) ON DELETE SET NULL,
  service_name text NOT NULL DEFAULT '' CHECK (char_length(service_name) <= 120),
  preferred_date date NULL,
  message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 1500),
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'contacted', 'in_progress', 'completed', 'cancelled')),
  admin_notes text NOT NULL DEFAULT '' CHECK (char_length(admin_notes) <= 2000),
  source_page text NOT NULL DEFAULT 'contact' CHECK (char_length(source_page) <= 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_status_created
  ON public.enquiries (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_enquiries_service_id
  ON public.enquiries (service_id);

CREATE INDEX IF NOT EXISTS idx_enquiries_phone_created
  ON public.enquiries (phone, created_at DESC);

-- Server-side sanitization, default status enforcement & anti-spam rate limit
CREATE OR REPLACE FUNCTION public.enforce_enquiry_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_digits text;
  recent_count integer;
  matched_service_name text;
BEGIN
  NEW.customer_name := regexp_replace(trim(NEW.customer_name), '[[:cntrl:]]', '', 'g');
  NEW.phone := regexp_replace(trim(NEW.phone), '[[:cntrl:]]', '', 'g');
  NEW.car_model := regexp_replace(trim(coalesce(NEW.car_model, '')), '[[:cntrl:]]', '', 'g');
  NEW.service_name := regexp_replace(trim(coalesce(NEW.service_name, '')), '[[:cntrl:]]', '', 'g');
  NEW.source_page := regexp_replace(trim(coalesce(NEW.source_page, 'contact')), '[[:cntrl:]]', '', 'g');
  NEW.message := trim(regexp_replace(coalesce(NEW.message, ''), '[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g'));

  NEW.customer_name := regexp_replace(trim(NEW.customer_name), '\s+', ' ', 'g');
  IF NEW.customer_name !~ '^[A-Za-z]+( [A-Za-z]+)*$' THEN
    RAISE EXCEPTION 'Name can contain only letters and spaces.';
  END IF;

  IF NEW.phone !~ '^[0-9]{10}$' THEN
    RAISE EXCEPTION 'Please provide an exact 10-digit mobile number.';
  END IF;
  normalized_digits := NEW.phone;

  -- Snapshot service name safely if service_id was supplied
  IF NEW.service_id IS NOT NULL AND NEW.service_name = '' THEN
    SELECT name INTO matched_service_name FROM public.services WHERE id = NEW.service_id;
    NEW.service_name := coalesce(matched_service_name, '');
  END IF;

  -- Force non-admin inserts to status='new' with blank admin_notes, block past visit dates, and enforce throttle
  IF NOT public.is_admin() THEN
    NEW.status := 'new';
    NEW.admin_notes := '';

    IF NEW.preferred_date IS NOT NULL AND NEW.preferred_date < (now() AT TIME ZONE 'Asia/Kolkata')::date THEN
      RAISE EXCEPTION 'Preferred visit date cannot be in the past.';
    END IF;

    SELECT count(*)
      INTO recent_count
      FROM public.enquiries
     WHERE regexp_replace(phone, '\D', '', 'g') = normalized_digits
       AND created_at > now() - interval '60 minutes';

    IF recent_count >= 3 THEN
      RAISE EXCEPTION 'Too many enquiries submitted recently for this phone number. Please try again later.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enquiries_integrity ON public.enquiries;
CREATE TRIGGER trg_enquiries_integrity
  BEFORE INSERT ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.enforce_enquiry_integrity();

DROP TRIGGER IF EXISTS trg_enquiries_updated_at ON public.enquiries;
CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. business_settings (singleton id = 1)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name text NOT NULL DEFAULT 'Mahadev Mechanical Car Garage'
    CHECK (char_length(trim(business_name)) BETWEEN 2 AND 120),
  tagline text NOT NULL DEFAULT 'Mechanical Car Service, AC Repair, Washing & Detailing in Gohana'
    CHECK (char_length(tagline) <= 220),
  phone text NOT NULL DEFAULT '' CHECK (phone = '' OR phone ~ '^[0-9+() -]{8,20}$'),
  whatsapp text NOT NULL DEFAULT '' CHECK (whatsapp = '' OR whatsapp ~ '^[0-9+() -]{8,20}$'),
  email text NOT NULL DEFAULT '' CHECK (email = '' OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address text NOT NULL DEFAULT 'Near JK Garden, Gohana-Panipat Road, Gohana, Haryana, India'
    CHECK (char_length(address) <= 300),
  city text NOT NULL DEFAULT 'Gohana' CHECK (char_length(city) <= 80),
  state text NOT NULL DEFAULT 'Haryana' CHECK (char_length(state) <= 80),
  postal_code text NOT NULL DEFAULT '' CHECK (char_length(postal_code) <= 20),
  landmark text NOT NULL DEFAULT 'Near JK Garden, Gohana-Panipat Road'
    CHECK (char_length(landmark) <= 200),
  maps_url text NOT NULL DEFAULT 'https://www.google.com/maps/search/?api=1&query=JK+Garden%2C+Gohana+Panipat+Road%2C+Gohana%2C+Haryana%2C+India'
    CHECK (maps_url = '' OR maps_url ~ '^https://'),
  maps_embed_url text NOT NULL DEFAULT ''
    CHECK (maps_embed_url = '' OR maps_embed_url ~ '^https://(www\.)?google\.(com|co\.in)/maps/embed'),
  opening_hours jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(opening_hours) = 'array'),
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(social_links) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_business_settings_updated_at ON public.business_settings;
CREATE TRIGGER trg_business_settings_updated_at
  BEFORE UPDATE ON public.business_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. customer_reviews (optional verified-only reviews; ZERO fake seeds)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL CHECK (char_length(trim(customer_name)) BETWEEN 2 AND 80),
  vehicle text NOT NULL DEFAULT '' CHECK (char_length(vehicle) <= 80),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (char_length(trim(comment)) BETWEEN 10 AND 800),
  source text NOT NULL DEFAULT 'Google Review' CHECK (char_length(source) <= 40),
  reviewed_on date NULL,
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
