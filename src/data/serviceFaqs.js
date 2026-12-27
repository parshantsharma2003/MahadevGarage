/**
 * Genuinely helpful, service-specific common customer questions for each core service.
 *
 * Rules:
 * - Zero fabricated warranties, ratings, fuel-saving percentages, or unsupported claims.
 * - Distinct content per service tailored to drivers in Gohana, Haryana.
 */

export const SERVICE_FAQS = {
  'full-car-service': [
    {
      q: 'What is included in the ₹3,499 Full Car Service in Gohana?',
      a: 'The starting package covers engine oil replacement, oil/air/AC filter changes, brake oil and coolant top-ups, a scheduled engine carbon cleaning cycle using Japanese-technology equipment, and interior-exterior cleaning.',
    },
    {
      q: 'Why can the final price differ from ₹3,499?',
      a: '₹3,499 is the starting price for standard hatchbacks and compact sedans using standard-grade engine oil. Larger oil capacities for SUVs/diesels, synthetic oil upgrades, or worn parts identified during inspection are quoted and confirmed with you before work starts.',
    },
    {
      q: 'How long does a full car service usually take?',
      a: 'Plan for roughly half a day depending on vehicle condition, workload in the bay, and whether additional mechanical work is approved after inspection.',
    },
    {
      q: 'Should I also get my car AC inspected during a full service?',
      a: 'Yes, combining a cabin filter and AC cooling check before peak Haryana summer heat is practical. See our Car AC Service page for what is inspected separately.',
    },
  ],
  'car-ac-service': [
    {
      q: 'What does the ₹999 Car AC Service cover?',
      a: 'It includes cabin filter inspection, AC pressure and leak testing with manifold gauges, condenser cleaning, compressor and belt inspection, vent temperature reading, and gas recharge where required.',
    },
    {
      q: 'Will you recharge AC gas if there is a leak?',
      a: 'No. We check system pressure and inspect for leaks before recommending refrigerant recharge so you do not lose gas again quickly.',
    },
    {
      q: 'Why does car AC cooling drop in Gohana summer traffic?',
      a: 'Common reasons include a dust-clogged cabin filter, debris covering the front condenser coil, low refrigerant from a slow leak, or a slipping belt. Each of these is inspected systematically.',
    },
    {
      q: 'Are extra parts or full refrigerant refills included in ₹999?',
      a: '₹999 is the starting service charge. Additional refrigerant quantity, a new cabin filter, hoses, or compressor repairs are priced and confirmed with you first.',
    },
  ],
  'car-washing': [
    {
      q: 'What is included in the ₹150 car washing service?',
      a: 'Our starting wash includes a sweet-water rinse, thick foam wash, exterior cleaning, interior vacuuming, targeted steam cleaning where applicable, and drying and finishing.',
    },
    {
      q: 'Why does Mahadev Mechanical Car Garage use sweet water for washing?',
      a: 'Hard borewell water leaves mineral spots on paint, glass, and black trim as it dries. Using sweet water helps achieve a cleaner rinse and reduces white water marks.',
    },
    {
      q: 'Does ₹150 cover SUVs and heavily muddy vehicles?',
      a: '₹150 is the starting price for standard hatchbacks. Larger sedans, SUVs, heavy highway mud removal, or deep upholstery stain work may carry a revised charge confirmed at the bay.',
    },
    {
      q: 'How is car washing different from car detailing?',
      a: 'A wash maintains regular exterior and cabin cleanliness in about 30 to 45 minutes. If you want swirl reduction, rubbing, polishing, compound treatment, or deep interior restoration, see our Car Detailing page.',
    },
  ],
  'car-detailing': [
    {
      q: 'Why is Car Detailing priced on inspection instead of a flat rate?',
      a: 'Detailing effort varies sharply with vehicle size (hatchback, sedan, SUV), paint swirl marks, oxidation, stains, and cabin condition. Inspecting the vehicle first lets us give an honest, accurate estimate.',
    },
    {
      q: 'What treatments are available in Car Detailing?',
      a: 'Services include interior detailing, deep interior cleaning, rubbing and polishing, and compound treatment matched to your paint condition.',
    },
    {
      q: 'How much time should I set aside for detailing?',
      a: 'Depending on whether you choose interior-only cleaning or full exterior compound treatment plus polishing, plan for half a day to a full day.',
    },
    {
      q: 'Will rubbing and polishing remove deep scratches down to metal?',
      a: 'No. Compound treatment and polishing reduce light swirl marks, mild oxidation, and superficial clear-coat scuffs. Deep scratches that penetrate the paint layer require body-shop painting.',
    },
  ],
  'engine-carbon-cleaning': [
    {
      q: 'How does non-dismantling engine carbon cleaning work?',
      a: 'Once the engine reaches normal operating temperature, dedicated Japanese-technology equipment feeds a controlled gas stream through the air intake while the engine idles, helping loosen soft carbon deposits without opening the engine block.',
    },
    {
      q: 'Do you guarantee a specific mileage increase or horsepower gain?',
      a: 'No. Engine carbon cleaning is a preventive maintenance process. Results depend on vehicle age, fuel quality, driving habits, and existing deposit buildup, so we do not promise fixed fuel-saving or power numbers.',
    },
    {
      q: 'Can engine carbon cleaning fix mechanical wear or sensor faults?',
      a: 'No. It does not repair worn piston rings, failing sensors, leaking injectors, or mechanical damage. Any diagnostic warning lights or mechanical issues should be inspected separately.',
    },
    {
      q: 'Is engine carbon cleaning already part of the Full Car Service?',
      a: 'Yes. Scheduled Full Car Service (starting at ₹3,499) includes engine carbon cleaning alongside engine oil, filter changes, fluid top-ups, and cleaning.',
    },
  ],
  'car-denting-painting': [
    {
      q: 'Why do you offer a free estimate instead of fixed denting and painting prices?',
      a: 'Every dent, scratch, and collision repair depends on panel depth, location (bumper, door, fender), paint shade, and whether a panel can be repaired or needs replacement. Inspecting the car—or reviewing your damage photos—lets us quote fairly before any work begins.',
    },
    {
      q: 'Can you paint just one damaged panel instead of the whole car?',
      a: 'Yes. We provide partial panel painting, bumper denting and painting, and door/fender repair with colour matching and finishing, as well as full car painting and repainting when multiple panels or faded paint need restoration.',
    },
    {
      q: 'Do you handle accident car repair and major dents in Gohana?',
      a: 'Yes. We carry out minor and major dent repair, accident damage repair, and car body panel repair at our workshop near JK Garden on Gohana-Panipat Road. Bring the vehicle in for an assessment and honest repair plan.',
    },
    {
      q: 'Can I send photos of car scratches or dents before visiting?',
      a: 'Yes. Use the Request a Quote form on this page to upload optional damage photos privately, or send photos directly to our WhatsApp number (8295669463) for an initial discussion.',
    },
    {
      q: 'How is car scratch removal different from rubbing and polishing?',
      a: 'Light clear-coat marks often improve with machine rubbing and compound treatment under Car Detailing. Deep scratches that cut through the colour coat or primer usually require sanding, filler prep, and partial panel repainting.',
    },
  ],
};

export function getServiceFaqs(slug) {
  return SERVICE_FAQS[slug] || [];
}
