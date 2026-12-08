import { Bike, Bus, Car, Footprints, Plane, TrainFront, type LucideIcon } from 'lucide-react';
import type { TravelMode } from '@tripsplit/shared';

export const MODE_ICONS: Record<TravelMode, LucideIcon> = {
  CAR: Car,
  BUS: Bus,
  TRAIN: TrainFront,
  FLIGHT: Plane,
  BIKE: Bike,
  WALK: Footprints,
};
