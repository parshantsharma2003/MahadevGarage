/**
 * Verified baseline business information for Mahadev Mechanical Car Garage.
 *
 * Only verified details from the project specification are stored here.
 * Phone, WhatsApp, email, opening hours, social links, and customer reviews
 * stay empty until configured by the owner in Supabase (business_settings /
 * customer_reviews tables via /admin/settings).
 */

export const DEFAULT_SITE_SETTINGS = {
  business_name: 'Mahadev Mechanical Car Garage',
  tagline: 'Mechanical Car Service, AC Repair, Washing & Detailing in Gohana',
  phone: '+91 97295 90800',
  whatsapp: '918295669463',
  email: '',
  address: 'Near JK Garden, Gohana-Panipat Road, Gohana, Haryana, India',
  city: 'Gohana',
  state: 'Haryana',
  postal_code: '',
  landmark: 'Near JK Garden, Gohana-Panipat Road',
  maps_url: 'https://share.google/XlSMpuwk84BXF09yy',
  maps_embed_url: '',
  opening_hours: [
    { day: 'Monday', open: '09:00', close: '19:00', closed: false },
    { day: 'Tuesday', open: '09:00', close: '19:00', closed: false },
    { day: 'Wednesday', open: '09:00', close: '19:00', closed: false },
    { day: 'Thursday', open: '09:00', close: '19:00', closed: false },
    { day: 'Friday', open: '09:00', close: '19:00', closed: false },
    { day: 'Saturday', open: '09:00', close: '19:00', closed: false },
    { day: 'Sunday', open: '09:00', close: '19:00', closed: false },
  ],
  social_links: {
    instagram: 'https://www.instagram.com/mahadevmechanical.gohana/',
    facebook: 'https://www.facebook.com/p/Mahadev-Mechanical-Car-Garage-Gohana-61595702978904/',
    youtube: 'https://www.youtube.com/@MahadevGarageGohana',
    google_review: 'https://share.google/XlSMpuwk84BXF09yy',
  },
};

export const SERVICE_CATEGORIES = [
  'Mechanical',
  'AC & Cooling',
  'Wash & Care',
  'Detailing',
  'Body & Paint',
  'Diagnostics',
  'Other',
];

export const GALLERY_CATEGORIES = [
  'Workshop',
  'Mechanical',
  'AC Service',
  'Car Wash',
  'Detailing',
  'Denting & Painting',
  'Carbon Cleaning',
];

export const DAMAGE_TYPES = [
  'Minor dent',
  'Major dent',
  'Scratches / scuff',
  'Bumper damage',
  'Door / fender damage',
  'Accident damage',
  'Partial panel painting',
  'Full car painting / repainting',
  'Other',
];

export function getServiceUrl(slug) {
  if (slug === 'car-denting-painting') return '/car-denting-painting-gohana';
  return `/services/${slug}`;
}

export const ENQUIRY_STATUSES = [
  { value: 'New', label: 'New' },
  { value: 'Contacted', label: 'Contacted' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Cancelled', label: 'Cancelled' },
];

export function getEnquiryStatusBadge(status) {
  const label = ENQUIRY_STATUSES.find((s) => s.value === status)?.label || status || 'New';
  switch (status) {
    case 'New':
      return { label, cls: 'bg-brand-subtle text-brand border-brand' };
    case 'Contacted':
      return { label, cls: 'bg-[#fefce8] text-[#854d0e] border-[#fde047]' };
    case 'In Progress':
      return { label, cls: 'bg-[#eff6ff] text-[#1d4ed8] border-[#93c5fd]' };
    case 'Completed':
      return { label, cls: 'bg-[#f1f8f4] text-[#14532d] border-[#86efac]' };
    case 'Cancelled':
      return { label, cls: 'bg-surface text-ink-muted border-border-strong' };
    default:
      return { label, cls: 'bg-surface text-ink border-border-strong' };
  }
}

export const DEFAULT_SERVICES = [
  {
    id: null,
    slug: 'full-car-service',
    name: 'Full Car Service',
    category: 'Mechanical',
    description:
      'Comprehensive scheduled car servicing covering engine oil, oil/air/AC filters, fluid top-ups, engine carbon cleaning, and interior-exterior wash.',
    full_description:
      'Our Full Car Service is structured for routine vehicle upkeep on Gohana and Panipat highway routes. It combines fresh engine oil and filter replacements with preventive fluid checks, Japanese-technology engine carbon cleaning equipment, and a thorough cleaning before handover. Final pricing depends on vehicle segment, oil specification, and any additional worn components identified during inspection.',
    price: 3499,
    price_label: 'Starting from',
    duration_label: 'Half day (varies by vehicle)',
    features: [
      'Engine carbon cleaning using Japanese-technology equipment',
      'Engine oil replacement',
      'Oil, air and AC filter replacement',
      'Brake oil and coolant top-up',
      'Interior and exterior cleaning',
    ],
    process_steps: [
      'Initial walk-around and engine bay inspection',
      'Drain old engine oil and replace oil, air and AC filters',
      'Refill fresh engine oil and top up brake fluid and coolant',
      'Run scheduled engine carbon cleaning cycle',
      'Interior vacuuming, exterior wash and final quality check',
    ],
    important_notes:
      'Starting price applies to standard hatchbacks and compact sedans with standard-grade oil. Synthetic oil, SUV oil capacity, or additional mechanical repairs are quoted after inspection and before work begins.',
    image_key: 'full-car-service',
    image_url: null,
    image_alt:
      'Mechanic pouring fresh amber engine oil into an open passenger car engine bay at a clean workshop',
    seo_title: 'Full Car Service (₹3,499) in Gohana | Mahadev Mechanical Car Garage',
    seo_description:
      'Scheduled full car service in Gohana from ₹3,499: engine oil, oil/air/AC filters, coolant & brake oil top-up, engine carbon cleaning, and wash.',
    is_featured: true,
    published: true,
    sort_order: 10,
  },
  {
    id: null,
    slug: 'car-ac-service',
    name: 'Car AC Service',
    category: 'AC & Cooling',
    description:
      'Complete automotive air conditioning inspection, leak testing, condenser cleaning, cabin filter check, gas recharge where required, and temperature testing.',
    full_description:
      'North Indian summers along Gohana and Panipat put heavy demand on car air conditioning systems. Our AC service inspects the complete cooling circuit before topping up refrigerant—checking for leaks, clogged condensers, dirty cabin filters, and belt or compressor issues so cooling is restored reliably rather than masking a leak.',
    price: 999,
    price_label: 'Starting from',
    duration_label: '1.5 to 3 hours',
    features: [
      'Cabin filter inspection',
      'AC leak test',
      'Gas recharge where required',
      'Temperature inspection',
      'Condenser cleaning',
      'Compressor and belt inspection',
    ],
    process_steps: [
      'Cabin vent temperature reading and airflow check',
      'Cabin filter removal and dust inspection',
      'AC system pressure and leak test with manifold gauges',
      'External condenser coil cleaning',
      'Refrigerant gas recharge where required and final cooling check',
    ],
    important_notes:
      'Starting price covers inspection and standard AC service. Additional refrigerant quantity, replacement cabin filters, hoses, or compressor repairs are confirmed with you before work proceeds.',
    image_key: 'car-ac-service',
    image_url: null,
    image_alt:
      'Automotive air conditioning manifold pressure gauges connected to car AC service ports',
    seo_title: 'Car AC Service (₹999) in Gohana | Mahadev Mechanical Car Garage',
    seo_description:
      'Car AC service in Gohana starting at ₹999: cabin filter check, leak test, gas recharge where required, condenser cleaning, and compressor inspection.',
    is_featured: true,
    published: true,
    sort_order: 20,
  },
  {
    id: null,
    slug: 'car-washing',
    name: 'Car Washing',
    category: 'Wash & Care',
    description:
      'Sweet-water foam car wash with thorough exterior cleaning, interior vacuuming, steam cleaning where applicable, and clean microfiber drying.',
    full_description:
      'Regular washing with sweet water helps reduce hard-water mineral spotting on paintwork, glass, and trim. Every wash pairs thick foam pre-soaking with careful exterior cleaning, interior vacuuming, targeted steam cleaning where applicable, and spot-free drying and finishing.',
    price: 150,
    price_label: 'Starting from',
    duration_label: '30 to 45 minutes',
    features: [
      'Sweet-water wash',
      'Foam wash',
      'Exterior cleaning',
      'Interior vacuum',
      'Steam cleaning where applicable',
      'Drying and finishing',
    ],
    process_steps: [
      'Loose dust rinse with sweet water',
      'Foam application and soft-wash exterior cleaning',
      'Interior floor, seat and dashboard vacuuming',
      'Steam cleaning on applicable interior surfaces',
      'Clean towel drying and final finishing',
    ],
    important_notes:
      'Starting price applies to standard hatchbacks. Larger sedans, SUVs, heavy mud removal, or deep upholstery treatment may carry a revised rate.',
    image_key: 'car-washing',
    image_url: null,
    image_alt: 'Dark charcoal hatchback covered in thick snow foam inside a clean car wash bay',
    seo_title: 'Car Washing (₹150) in Gohana | Mahadev Mechanical Car Garage',
    seo_description:
      'Sweet-water foam car wash in Gohana from ₹150 with exterior cleaning, interior vacuum, steam cleaning where applicable, and drying.',
    is_featured: true,
    published: true,
    sort_order: 30,
  },
  {
    id: null,
    slug: 'car-denting-painting',
    name: 'Car Denting & Painting',
    category: 'Body & Paint',
    description:
      'Minor and major dent repair, accident damage repair, body panel and bumper work, scratch removal, partial or full car painting, and paint matching.',
    full_description:
      'Whether your car has a small parking crease, deep bumper scuff, rusted door edge, or collision damage along a fender or quarter panel, our body and paint team handles structured denting, surface preparation, paint matching, and finishing without guesswork.\n\nBecause every dent, scratch, and accident repair differs in panel depth, paint shade, and replacement needs, we never invent flat fixed prices online. Visit us near JK Garden on Gohana-Panipat Road—or submit optional damage photos—for a free, straightforward estimate before work starts.',
    price: null,
    price_label: 'Price: Get a Free Estimate',
    duration_label: 'Confirmed after inspection',
    features: [
      'Minor and major dent repair',
      'Accident damage repair',
      'Car body panel repair',
      'Scratch removal',
      'Full car painting',
      'Partial panel painting',
      'Bumper denting and painting',
      'Door and fender repair',
      'Car repainting',
      'Paint matching and finishing',
    ],
    process_steps: [
      'Visual inspection of dents, scratches, alignment and damaged panels',
      'Free estimate covering repair versus panel replacement options',
      'Denting, reshaping, filling, sanding and primer preparation',
      'Colour matching, partial or full panel painting and clear-coat finishing',
      'Final panel fitment, shade check and handover',
    ],
    important_notes:
      'Pricing is quoted after inspecting actual damage, panel count, paint shade, and any replacement body parts required. We do not publish fixed denting or painting rates online so estimates stay honest and vehicle-specific.',
    image_key: 'denting-painting-main',
    image_url: null,
    image_alt:
      'Technician preparing and sanding a silver passenger car door and fender panel inside a clean bodyshop bay',
    seo_title: 'Car Denting & Painting in Gohana | Free Estimate',
    seo_description:
      'Car dent repair, accident repair, scratch removal, bumper work, full and partial car painting near JK Garden, Gohana-Panipat Road. Get a free estimate.',
    is_featured: true,
    published: true,
    sort_order: 35,
  },
  {
    id: null,
    slug: 'car-detailing',
    name: 'Car Detailing',
    category: 'Detailing',
    description:
      'Interior detailing, rubbing and polishing, compound treatment, and deep cabin cleaning tailored to vehicle size and paint condition.',
    full_description:
      'Our detailing bay focuses on restoring clean, presentable paint and hygienic cabin surfaces rather than temporary gloss sprays. Services are selected after inspecting swirl marks, light oxidation, staining, and upholstery material so appropriate compounds and cleaning agents are used for your vehicle.',
    price: null,
    price_label: 'Price on inspection',
    duration_label: 'Half day to full day',
    features: [
      'Interior detailing',
      'Rubbing and polishing',
      'Compound treatment',
      'Deep interior cleaning',
    ],
    process_steps: [
      'Paintwork and cabin condition assessment',
      'Thorough pre-wash and surface preparation',
      'Rubbing, compound treatment and machine polishing as required',
      'Deep interior vacuuming, trim and upholstery cleaning',
      'Final panel and cabin lighting inspection',
    ],
    important_notes:
      'Detailing pricing depends on vehicle size (hatchback, sedan, SUV), paint condition, swirl severity, and interior cleanliness. Visit the workshop or send an enquiry for an estimate.',
    image_key: 'car-detailing',
    image_url: null,
    image_alt: 'Detailer machine-polishing a glossy dark grey car hood with a dual-action polisher',
    seo_title: 'Car Detailing in Gohana | Mahadev Mechanical Car Garage',
    seo_description:
      'Interior detailing, rubbing and polishing, compound treatment, and deep cabin cleaning at Mahadev Mechanical Car Garage, Gohana.',
    is_featured: true,
    published: true,
    sort_order: 40,
  },
  {
    id: null,
    slug: 'engine-carbon-cleaning',
    name: 'Engine Carbon Cleaning',
    category: 'Diagnostics',
    description:
      'Non-dismantling intake decarbonization using dedicated Japanese-technology equipment as part of preventive engine maintenance.',
    full_description:
      'Over regular stop-and-go driving and idling, soft carbon deposits can gradually accumulate inside the engine air intake, valves, combustion area, and exhaust path. Using dedicated Japanese-technology equipment, our non-dismantling procedure delivers a controlled cleaning stream through the air intake while the engine runs smoothly at operating temperature.\n\nWe treat engine carbon cleaning as a practical maintenance step—not a cure-all. Outcomes depend on vehicle age, fuel quality, driving habits, and existing deposit levels. If a vehicle has worn mechanical parts, sensor faults, or injector damage, we diagnose and explain those separately.',
    price: null,
    price_label: 'Price on inspection',
    duration_label: '45 to 60 minutes',
    features: [
      'Non-dismantling intake carbon cleaning procedure',
      'Dedicated Japanese-technology cleaning equipment',
      'Pre-service visual engine bay and idle inspection',
      'Controlled cleaning cycle at operating temperature',
      'Post-service idle check and honest maintenance notes',
    ],
    process_steps: [
      'Inspect engine bay, oil level, coolant and warning lights',
      'Bring engine to normal operating temperature',
      'Connect equipment line safely to the air intake path',
      'Run controlled idle decarbonization cycle',
      'Disconnect equipment, verify idle stability and inspect exhaust',
    ],
    important_notes:
      'Engine carbon cleaning does not repair worn mechanical components, failed sensors, or physical injector damage. We do not guarantee specific mileage gains, horsepower increases, or emissions test results, as outcomes vary by vehicle condition.',
    image_key: 'engine-carbon-cleaning',
    image_url: null,
    image_alt:
      'Compact white and grey engine carbon cleaning machine positioned beside a sedan with open hood',
    seo_title: 'Engine Carbon Cleaning in Gohana | Mahadev Mechanical Car Garage',
    seo_description:
      'Non-dismantling engine carbon cleaning using Japanese-technology equipment in Gohana. Honest preventive maintenance explained plainly.',
    is_featured: true,
    published: true,
    sort_order: 50,
  },
];

export const BASELINE_GALLERY_ITEMS = [
  {
    id: 'local-hero-workshop',
    title: 'Main Mechanical Service Bay',
    alt_text: 'Clean daylight mechanical car garage bay with a silver sedan on a hydraulic lift',
    description: 'Temporary preview image — organized inspection and mechanical bay layout.',
    category: 'Workshop',
    image_key: 'hero-workshop',
  },
  {
    id: 'local-full-service',
    title: 'Engine Oil & Filter Service',
    alt_text: 'Mechanic pouring fresh amber engine oil into an open passenger car engine bay',
    description: 'Temporary preview image — fresh oil refill and filter replacement.',
    category: 'Mechanical',
    image_key: 'full-car-service',
  },
  {
    id: 'local-ac-service',
    title: 'AC Pressure & Leak Testing',
    alt_text: 'Automotive AC manifold pressure gauges connected under a car hood',
    description: 'Temporary preview image — manifold gauge diagnostics and pressure testing.',
    category: 'AC Service',
    image_key: 'car-ac-service',
  },
  {
    id: 'local-car-wash',
    title: 'Sweet-Water Foam Wash',
    alt_text: 'Dark grey hatchback covered in white snow foam inside the wash bay',
    description: 'Temporary preview image — sweet-water rinse and thick foam wash.',
    category: 'Car Wash',
    image_key: 'car-washing',
  },
  {
    id: 'local-detailing',
    title: 'Machine Rubbing & Polishing',
    alt_text: 'Detailer using a dual-action rotary polisher on a dark grey car hood',
    description: 'Temporary preview image — compound treatment and machine polishing.',
    category: 'Detailing',
    image_key: 'car-detailing',
  },
  {
    id: 'local-carbon-cleaning',
    title: 'Engine Carbon Cleaning Equipment',
    alt_text: 'White and grey engine carbon cleaning unit beside an open-hood silver sedan',
    description: 'Temporary preview image — intake decarbonization equipment setup.',
    category: 'Carbon Cleaning',
    image_key: 'engine-carbon-cleaning',
  },
  {
    id: 'local-interior-cleaning',
    title: 'Deep Interior Vacuum & Finishing',
    alt_text: 'Spotless freshly vacuumed dark grey passenger car cabin interior',
    description: 'Temporary preview image — interior vacuum and surface finishing.',
    category: 'Detailing',
    image_key: 'interior-cleaning',
  },
  {
    id: 'local-exterior',
    title: 'Workshop Forecourt',
    alt_text: 'Daytime exterior view of a clean independent mechanical car garage with open steel bays',
    description: 'Temporary preview image — roadside workshop bay layout.',
    category: 'Workshop',
    image_key: 'workshop-exterior',
  },
  {
    id: 'local-denting-main',
    title: 'Body Panel Denting & Surface Prep',
    alt_text: 'Technician inspecting and sanding a primed silver passenger car front door and fender panel',
    description: 'Temporary preview image — panel reshaping and primer preparation.',
    category: 'Denting & Painting',
    image_key: 'denting-painting-main',
  },
  {
    id: 'local-bumper-repair',
    title: 'Bumper Denting & Filler Smoothing',
    alt_text: 'Close-up of gloved hands smoothing primer filler on a car bumper on a workshop stand',
    description: 'Temporary preview image — bumper denting and surface smoothing before paint.',
    category: 'Denting & Painting',
    image_key: 'denting-bumper-repair',
  },
  {
    id: 'local-painting-bay',
    title: 'Panel Masking & Paint Finishing',
    alt_text: 'Dark grey sedan masked around the front fender and bumper for partial panel painting',
    description: 'Temporary preview image — masked panel preparation for colour-matched paintwork.',
    category: 'Denting & Painting',
    image_key: 'painting-finish-bay',
  },
];

export const NEARBY_AREAS = [
  'Gohana',
  'Rohtak',
  'Panipat',
  'Sonipat',
  'Jind',
  'Safidon',
];
