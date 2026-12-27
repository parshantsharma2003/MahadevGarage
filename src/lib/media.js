import heroWorkshop from '../assets/images/hero-workshop.jpg';
import workshopExterior from '../assets/images/workshop-exterior.jpg';
import fullCarService from '../assets/images/full-car-service.jpg';
import carAcService from '../assets/images/car-ac-service.jpg';
import carWashing from '../assets/images/car-washing.jpg';
import carDetailing from '../assets/images/car-detailing.jpg';
import engineCarbonCleaning from '../assets/images/engine-carbon-cleaning.jpg';
import interiorCleaning from '../assets/images/interior-cleaning.jpg';
import dentingPaintingMain from '../assets/images/denting-painting-main.jpg';
import dentingBumperRepair from '../assets/images/denting-bumper-repair.jpg';
import paintingFinishBay from '../assets/images/painting-finish-bay.jpg';

export const IMAGE_MAP = {
  'hero-workshop': heroWorkshop,
  'workshop-exterior': workshopExterior,
  'full-car-service': fullCarService,
  'car-ac-service': carAcService,
  'car-washing': carWashing,
  'car-detailing': carDetailing,
  'engine-carbon-cleaning': engineCarbonCleaning,
  'interior-cleaning': interiorCleaning,
  'denting-painting-main': dentingPaintingMain,
  'denting-bumper-repair': dentingBumperRepair,
  'painting-finish-bay': paintingFinishBay,
};

export const IMAGE_KEY_OPTIONS = [
  { value: 'full-car-service', label: 'Engine Oil & Mechanical Service' },
  { value: 'car-ac-service', label: 'Car AC Manifold & Gauges' },
  { value: 'car-washing', label: 'Foam Car Washing Bay' },
  { value: 'car-detailing', label: 'Paint Rubbing & Polishing' },
  { value: 'denting-painting-main', label: 'Car Denting & Painting Panel Prep' },
  { value: 'denting-bumper-repair', label: 'Bumper Denting & Repair' },
  { value: 'painting-finish-bay', label: 'Panel Masking & Paint Finishing' },
  { value: 'engine-carbon-cleaning', label: 'Engine Carbon Cleaning Equipment' },
  { value: 'interior-cleaning', label: 'Deep Interior Cabin Cleaning' },
  { value: 'hero-workshop', label: 'Main Mechanical Bay' },
  { value: 'workshop-exterior', label: 'Workshop Exterior Forecourt' },
];

export function resolveLocalImage(key) {
  return IMAGE_MAP[key] || fullCarService;
}
