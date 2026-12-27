-- ============================================================================
-- Migration 002: Row Level Security (RLS) & Storage Buckets/Policies
-- Mahadev Mechanical Car Garage
-- ============================================================================
-- Safe to run multiple times (idempotent).
-- Execute AFTER 001_initial_schema.sql (Step 2 of 3).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. profiles RLS (users can read only their own profile; cannot self-promote)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

-- Intentionally NO INSERT, UPDATE, or DELETE policies for anon/authenticated.
-- Role changes are restricted to trusted SQL Editor or service_role provisioning.

-- ----------------------------------------------------------------------------
-- 2. services RLS (public reads published; admins manage all)
-- ----------------------------------------------------------------------------
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view published services" ON public.services;
CREATE POLICY "Anyone can view published services"
  ON public.services
  FOR SELECT
  TO anon, authenticated
  USING (published = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert services" ON public.services;
CREATE POLICY "Admins can insert services"
  ON public.services
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update services" ON public.services;
CREATE POLICY "Admins can update services"
  ON public.services
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete services" ON public.services;
CREATE POLICY "Admins can delete services"
  ON public.services
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. gallery RLS (public reads published; admins manage all)
-- ----------------------------------------------------------------------------
ALTER TABLE public.gallery ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view published gallery items" ON public.gallery;
CREATE POLICY "Anyone can view published gallery items"
  ON public.gallery
  FOR SELECT
  TO anon, authenticated
  USING (published = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert gallery items" ON public.gallery;
CREATE POLICY "Admins can insert gallery items"
  ON public.gallery
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update gallery items" ON public.gallery;
CREATE POLICY "Admins can update gallery items"
  ON public.gallery
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete gallery items" ON public.gallery;
CREATE POLICY "Admins can delete gallery items"
  ON public.gallery
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. enquiries RLS (anyone can submit; ONLY admins can read/update/delete)
-- ----------------------------------------------------------------------------
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit enquiries" ON public.enquiries;
CREATE POLICY "Anyone can submit enquiries"
  ON public.enquiries
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'new' AND admin_notes = '');

DROP POLICY IF EXISTS "Admins can view enquiries" ON public.enquiries;
CREATE POLICY "Admins can view enquiries"
  ON public.enquiries
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update enquiries" ON public.enquiries;
CREATE POLICY "Admins can update enquiries"
  ON public.enquiries
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete enquiries" ON public.enquiries;
CREATE POLICY "Admins can delete enquiries"
  ON public.enquiries
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. business_settings RLS (public read-only; admins insert/update)
-- ----------------------------------------------------------------------------
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read business settings" ON public.business_settings;
CREATE POLICY "Anyone can read business settings"
  ON public.business_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can insert business settings" ON public.business_settings;
CREATE POLICY "Admins can insert business settings"
  ON public.business_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update business settings" ON public.business_settings;
CREATE POLICY "Admins can update business settings"
  ON public.business_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 6. customer_reviews RLS (public reads published; admins manage all)
-- ----------------------------------------------------------------------------
ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view published reviews" ON public.customer_reviews;
CREATE POLICY "Anyone can view published reviews"
  ON public.customer_reviews
  FOR SELECT
  TO anon, authenticated
  USING (published = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert reviews" ON public.customer_reviews;
CREATE POLICY "Admins can insert reviews"
  ON public.customer_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update reviews" ON public.customer_reviews;
CREATE POLICY "Admins can update reviews"
  ON public.customer_reviews
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete reviews" ON public.customer_reviews;
CREATE POLICY "Admins can delete reviews"
  ON public.customer_reviews
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 7. Supabase Storage Buckets: garage-gallery & service-images
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'garage-gallery',
    'garage-gallery',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'service-images',
    'service-images',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access for both public asset buckets
DROP POLICY IF EXISTS "Public read garage-gallery" ON storage.objects;
CREATE POLICY "Public read garage-gallery"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('garage-gallery', 'service-images'));

-- Admin-only upload, update, and delete on both buckets
DROP POLICY IF EXISTS "Admins upload workshop images" ON storage.objects;
CREATE POLICY "Admins upload workshop images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id IN ('garage-gallery', 'service-images') AND public.is_admin());

DROP POLICY IF EXISTS "Admins update workshop images" ON storage.objects;
CREATE POLICY "Admins update workshop images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id IN ('garage-gallery', 'service-images') AND public.is_admin())
  WITH CHECK (bucket_id IN ('garage-gallery', 'service-images') AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete workshop images" ON storage.objects;
CREATE POLICY "Admins delete workshop images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id IN ('garage-gallery', 'service-images') AND public.is_admin());
