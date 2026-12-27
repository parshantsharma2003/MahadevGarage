-- ============================================================================
-- Migration 004: Car Denting & Painting Major Service + Quote Fields
-- Mahadev Mechanical Car Garage
-- ============================================================================
-- Safe to run multiple times (idempotent).
-- Execute AFTER 001, 002, and 003 migrations.
-- ============================================================================

-- 1. Allow 'Body & Paint' in services.category and 'Denting & Painting' in gallery.category
DO $$
BEGIN
  ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_category_check;
  ALTER TABLE public.services ADD CONSTRAINT services_category_check
    CHECK (category IN ('Mechanical', 'AC & Cooling', 'Wash & Care', 'Detailing', 'Body & Paint', 'Diagnostics', 'Other'));

  ALTER TABLE public.gallery DROP CONSTRAINT IF EXISTS gallery_category_check;
  ALTER TABLE public.gallery ADD CONSTRAINT gallery_category_check
    CHECK (category IN ('Workshop', 'Mechanical', 'AC Service', 'Car Wash', 'Detailing', 'Denting & Painting', 'Carbon Cleaning'));
EXCEPTION WHEN undefined_table THEN
  NULL;
END $$;

-- 2. Extend enquiries with optional damage type & private damage photo paths
ALTER TABLE public.enquiries
  ADD COLUMN IF NOT EXISTS damage_type text NOT NULL DEFAULT '' CHECK (char_length(damage_type) <= 120),
  ADD COLUMN IF NOT EXISTS damage_photos jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(damage_photos) = 'array');

-- 3. Private Storage bucket for customer-submitted damage photographs
--    Public visitors can ONLY upload (INSERT); ONLY authorized admins can view/delete.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'enquiry-photos',
  'enquiry-photos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can upload enquiry damage photos" ON storage.objects;
CREATE POLICY "Public can upload enquiry damage photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'enquiry-photos');

DROP POLICY IF EXISTS "Admins can view enquiry damage photos" ON storage.objects;
CREATE POLICY "Admins can view enquiry damage photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'enquiry-photos' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete enquiry damage photos" ON storage.objects;
CREATE POLICY "Admins can delete enquiry damage photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'enquiry-photos' AND public.is_admin());

-- 4. Seed major service: Car Denting & Painting (no invented fixed price)
INSERT INTO public.services (
  name, slug, category, description, full_description,
  price, price_label, duration_label,
  features, process_steps, important_notes,
  image_key, image_alt, published, is_featured, sort_order,
  seo_title, seo_description
)
VALUES (
  'Car Denting & Painting',
  'car-denting-painting',
  'Body & Paint',
  'Minor and major dent repair, accident damage repair, body panel and bumper work, scratch removal, partial or full car painting, and paint matching.',
  'Whether your car has a small parking crease, deep bumper scuff, rusted door edge, or collision damage along a fender or quarter panel, our body and paint team handles structured denting, surface preparation, paint matching, and finishing without guesswork.\n\nBecause every dent, scratch, and accident repair differs in panel depth, paint code, and replacement needs, we never invent flat fixed prices online. Bring your vehicle near JK Garden on Gohana-Panipat Road—or submit optional damage photos below—for a free, straightforward estimate before work starts.',
  NULL,
  'Price: Get a Free Estimate',
  'Confirmed after inspection',
  '[
    "Minor and major dent repair",
    "Accident damage repair",
    "Car body panel repair",
    "Scratch removal",
    "Full car painting",
    "Partial panel painting",
    "Bumper denting and painting",
    "Door and fender repair",
    "Car repainting",
    "Paint matching and finishing"
  ]'::jsonb,
  '[
    "Visual inspection of dents, scratches, alignment and damaged panels",
    "Free written estimate covering repair vs panel replacement options",
    "Denting, reshaping, filling, sanding and primer preparation",
    "Colour matching, partial or full panel painting and clear-coat finishing",
    "Final panel fitment, shade check and handover"
  ]'::jsonb,
  'Pricing is quoted after inspecting actual damage, panel count, paint shade, and any replacement body parts required. We do not publish fixed denting or painting rates online so estimates stay honest and vehicle-specific.',
  'denting-painting-main',
  'Technician preparing and sanding a silver passenger car door and fender panel inside a clean bodyshop bay',
  true,
  true,
  35,
  'Car Denting & Painting in Gohana | Free Estimate',
  'Car dent repair, accident repair, scratch removal, bumper work, full and partial car painting near JK Garden, Gohana-Panipat Road. Get a free estimate.'
)
ON CONFLICT (slug) DO NOTHING;
