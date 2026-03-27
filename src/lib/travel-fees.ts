export interface TravelZone {
  name: string;
  minDistance: number;
  maxDistance: number | null;
  fixedFee: number;
  perKmFee: number | null;
}

export const TRAVEL_ZONES: TravelZone[] = [
  {
    name: 'Zone 1 (0-10 km)',
    minDistance: 0,
    maxDistance: 10,
    fixedFee: 20,
    perKmFee: null,
  },
  {
    name: 'Zone 2 (11-25 km)',
    minDistance: 11,
    maxDistance: 25,
    fixedFee: 35,
    perKmFee: null,
  },
  {
    name: 'Zone 3 (26-50 km)',
    minDistance: 26,
    maxDistance: 50,
    fixedFee: 50,
    perKmFee: null,
  },
  {
    name: 'Au-delà de 50 km',
    minDistance: 51,
    maxDistance: null,
    fixedFee: 50,
    perKmFee: 2,
  },
];

export function calculateTravelFee(distanceKm: number): number {
  if (!distanceKm || distanceKm <= 0) {
    return 0;
  }

  if (distanceKm <= 10) {
    return 20;
  } else if (distanceKm <= 25) {
    return 35;
  } else if (distanceKm <= 50) {
    return 50;
  } else {
    return 50 + ((distanceKm - 50) * 2);
  }
}

export function getTravelZoneForDistance(distanceKm: number): TravelZone | null {
  if (!distanceKm || distanceKm <= 0) {
    return null;
  }

  for (const zone of TRAVEL_ZONES) {
    if (distanceKm >= zone.minDistance && (zone.maxDistance === null || distanceKm <= zone.maxDistance)) {
      return zone;
    }
  }

  return null;
}

export function getTravelZoneDescription(distanceKm: number): string {
  const zone = getTravelZoneForDistance(distanceKm);
  if (!zone) {
    return 'Aucun déplacement';
  }

  const fee = calculateTravelFee(distanceKm);
  return `${zone.name} - ${fee.toFixed(2)} CHF`;
}
