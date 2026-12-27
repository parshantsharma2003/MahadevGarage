-- ============================================================================
-- Migration 003: Verified Baseline Seed Data (No Fake Details/Reviews)
-- Mahadev Mechanical Car Garage
-- ============================================================================
-- Safe to run multiple times (idempotent; never overwrites owner edits).
-- Execute AFTER 002_rls_and_storage.sql (Step 3 of 3).
-- ============================================================================

INSERT INTO public.business_settings (
  id,
  business_name,
  tagline,
  phone,
  whatsapp,
  address,
  city,
  state,
  landmark,
  maps_url,
  opening_hours,
  social_links
)
VALUES (
  1,
  'Mahadev Mechanical Car Garage',
  'Mechanical Car Service, AC Repair, Washing & Detailing in Gohana',
  '+91 97295 90800',
  '918295669463',
  'Near JK Garden, Gohana-Panipat Road, Gohana, Haryana, India',
  'Gohana',
  'Haryana',
  'Near JK Garden, Gohana-Panipat Road',
  'https://share.google/XlSMpuwk84BXF09yy',
  '[
    {"day": "Monday", "open": "09:00", "close": "19:00", "closed": false},
    {"day": "Tuesday", "open": "09:00", "close": "19:00", "closed": false},
    {"day": "Wednesday", "open": "09:00", "close": "19:00", "closed": false},
    {"day": "Thursday", "open": "09:00", "close": "19:00", "closed": false},
    {"day": "Friday", "open": "09:00", "close": "19:00", "closed": false},
    {"day": "Saturday", "open": "09:00", "close": "19:00", "closed": false},
    {"day": "Sunday", "open": "09:00", "close": "19:00", "closed": false}
  ]'::jsonb,
  '{"instagram": "https://www.instagram.com/mahadevmechanical.gohana/", "facebook": "https://www.facebook.com/p/Mahadev-Mechanical-Car-Garage-Gohana-61595702978904/", "youtube": "https://www.youtube.com/@MahadevGarageGohana", "google_review": "https://share.google/XlSMpuwk84BXF09yy"}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.services (
  name, slug, category, description, full_description,
  price, price_label, duration_label,
  features, process_steps, important_notes,
  image_key, image_alt, published, is_featured, sort_order,
  seo_title, seo_description
)
VALUES
(
  'Full Car Service',
  'full-car-service',
  'Mechanical',
  'Comprehensive scheduled car servicing covering engine oil, oil/air/AC filters, fluid top-ups, engine carbon cleaning, and interior-exterior wash.',
  'Our Full Car Service is structured for routine vehicle upkeep on Gohana and Panipat highway routes. It combines fresh engine oil and filter replacements with preventive fluid checks, Japanese-technology engine carbon cleaning equipment, and a thorough cleaning before handover. Final pricing depends on vehicle segment, oil specification, and any additional worn components identified during inspection.',
  3499,
  'Starting from',
  'Half day (varies by vehicle)',
  '[
    "Engine carbon cleaning using Japanese-technology equipment",
    "Engine oil replacement",
    "Oil, air and AC filter replacement",
    "Brake oil and coolant top-up",
    "Interior and exterior cleaning"
  ]'::jsonb,
  '[
    "Initial walk-around and engine bay inspection",
    "Drain old engine oil and replace oil, air and AC filters",
    "Refill fresh engine oil and top up brake fluid and coolant",
    "Run scheduled engine carbon cleaning cycle",
    "Interior vacuuming, exterior wash and final quality check"
  ]'::jsonb,
  'Starting price applies to standard hatchbacks and compact sedans with standard-grade oil. Synthetic oil, SUV oil capacity, or additional mechanical repairs are quoted after inspection and before work begins.',
  'full-car-service',
  'Mechanic pouring fresh amber engine oil into an open passenger car engine bay at a clean workshop',
  true,
  true,
  10,
  'Full Car Service (₹3,499) in Gohana | Mahadev Mechanical Car Garage',
  'Scheduled full car service in Gohana from ₹3,499: engine oil, oil/air/AC filters, coolant & brake oil top-up, engine carbon cleaning, and wash.'
),
(
  'Car AC Service',
  'car-ac-service',
  'AC & Cooling',
  'Complete automotive air conditioning inspection, leak testing, condenser cleaning, cabin filter check, gas recharge where required, and temperature testing.',
  'North Indian summers along Gohana and Panipat put heavy demand on car air conditioning systems. Our AC service inspects the complete cooling circuit before topping up refrigerant—checking for leaks, clogged condensers, dirty cabin filters, and belt or compressor issues so cooling restores reliably rather than masking a leak.',
  999,
  'Starting from',
  '1.5 to 3 hours',
  '[
    "Cabin filter inspection",
    "AC leak test",
    "Gas recharge where required",
    "Temperature inspection",
    "Condenser cleaning",
    "Compressor and belt inspection"
  ]'::jsonb,
  '[
    "Cabin vent temperature reading and airflow check",
    "Cabin filter removal and dust inspection",
    "AC system pressure and leak test with manifold gauges",
    "External condenser coil cleaning",
    "Refrigerant gas recharge where required and final cooling check"
  ]'::jsonb,
  'Starting price covers inspection and standard AC service. Additional refrigerant quantity, replacement cabin filters, hoses, or compressor repairs are confirmed with you before work proceeds.',
  'car-ac-service',
  'Automotive air conditioning manifold pressure gauges connected to car AC service ports',
  true,
  true,
  20,
  'Car AC Service (₹999) in Gohana | Mahadev Mechanical Car Garage',
  'Car AC service in Gohana starting at ₹999: cabin filter check, leak test, gas recharge where required, condenser cleaning, and compressor inspection.'
),
(
  'Car Washing',
  'car-washing',
  'Wash & Care',
  'Sweet-water foam car wash with thorough exterior cleaning, interior vacuuming, steam cleaning where applicable, and clean microfiber drying.',
  'Regular washing with sweet water helps reduce hard-water mineral spotting on paintwork, glass, and trim. Every wash pairs thick foam pre-soaking with careful exterior cleaning, interior vacuuming, targeted steam cleaning where applicable, and spot-free drying and finishing.',
  150,
  'Starting from',
  '30 to 45 minutes',
  '[
    "Sweet-water wash",
    "Foam wash",
    "Exterior cleaning",
    "Interior vacuum",
    "Steam cleaning where applicable",
    "Drying and finishing"
  ]'::jsonb,
  '[
    "Loose dust rinse with sweet water",
    "Foam application and soft-wash exterior cleaning",
    "Interior floor, seat and dashboard vacuuming",
    "Steam cleaning on applicable interior surfaces",
    "Clean towel drying and final finishing"
  ]'::jsonb,
  'Starting price applies to standard hatchbacks. Larger sedans, SUVs, heavy mud removal, or deep upholstery treatment may carry a revised rate.',
  'car-washing',
  'Dark charcoal hatchback covered in thick snow foam inside a clean car wash bay',
  true,
  true,
  30,
  'Car Washing (₹150) in Gohana | Mahadev Mechanical Car Garage',
  'Sweet-water foam car wash in Gohana from ₹150 with exterior cleaning, interior vacuum, steam cleaning where applicable, and drying.'
),
(
  'Car Detailing',
  'car-detailing',
  'Detailing',
  'Interior detailing, rubbing and polishing, compound treatment, and deep cabin cleaning tailored to vehicle size and paint condition.',
  'Our detailing bay focuses on restoring clean, presentable paint and hygienic cabin surfaces rather than temporary gloss sprays. Services are selected after inspecting swirl marks, light oxidation, staining, and upholstery material so safe cutting compounds and cleaning agents are used for your car.',
  NULL,
  'Price on inspection',
  'Half day to full day',
  '[
    "Interior detailing",
    "Rubbing and polishing",
    "Compound treatment",
    "Deep interior cleaning"
  ]'::jsonb,
  '[
    "Paintwork and cabin condition assessment",
    "Thorough pre-wash and surface preparation",
    "Rubbing, compound treatment and machine polishing as required",
    "Deep interior vacuuming, trim and upholstery cleaning",
    "Final panel and cabin lighting inspection"
  ]'::jsonb,
  'Detailing pricing depends on vehicle size (hatchback, sedan, SUV), paint hardness, swirl severity, and interior condition. Call or visit for an honest quote.',
  'car-detailing',
  'Detailer machine-polishing a glossy dark grey car hood with a dual-action polisher',
  true,
  true,
  40,
  'Car Detailing in Gohana | Mahadev Mechanical Car Garage',
  'Interior detailing, rubbing and polishing, compound treatment, and deep cabin cleaning at Mahadev Mechanical Car Garage, Gohana.'
),
(
  'Engine Carbon Cleaning',
  'engine-carbon-cleaning',
  'Diagnostics',
  'Non-dismantling intake decarbonization using dedicated Japanese-technology equipment as part of preventive engine maintenance.',
  'Over regular stop-and-go driving and idling, soft carbon deposits can gradually accumulate inside the engine air intake, valves, combustion area, and exhaust path. Using dedicated Japanese-technology equipment, our non-dismantling procedure delivers a controlled cleaning stream through the air intake while the engine runs smoothly at operating temperature.\n\nWe treat engine carbon cleaning as a practical maintenance step—not a cure-all. Outcomes depend on vehicle age, fuel quality, driving habits, and existing deposit levels. If a vehicle has worn mechanical parts, sensor faults, or injector damage, we diagnose and explain those separately.',
  NULL,
  'Price on inspection',
  '45 to 60 minutes',
  '[
    "Non-dismantling intake carbon cleaning procedure",
    "Dedicated Japanese-technology cleaning equipment",
    "Pre-service visual engine bay and idle inspection",
    "Controlled cleaning cycle at operating temperature",
    "Post-service idle check and honest maintenance notes"
  ]'::jsonb,
  '[
    "Inspect engine bay, oil level, coolant and warning lights",
    "Bring engine to normal operating temperature",
    "Connect equipment line safely to the air intake path",
    "Run controlled idle decarbonization cycle",
    "Disconnect equipment, verify idle stability and inspect exhaust"
  ]'::jsonb,
  'Engine carbon cleaning does not repair worn mechanical components, failed sensors, or physical injector damage. We do not guarantee specific mileage gains, horsepower increases, or emissions test results, as outcomes vary by vehicle condition.',
  'engine-carbon-cleaning',
  'Compact white and grey engine carbon cleaning machine positioned beside a sedan with open hood',
  true,
  true,
  50,
  'Engine Carbon Cleaning in Gohana | Mahadev Mechanical Car Garage',
  'Non-dismantling engine carbon cleaning using Japanese-technology equipment in Gohana. Honest preventive maintenance explained plainly.'
)
ON CONFLICT (slug) DO NOTHING;
