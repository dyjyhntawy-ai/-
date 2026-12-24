import { DeliveryCalculation, StoreSettings } from '../types';

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes exact straight-line Haversine distance in kilometers between two coordinates.
 */
export function calculateHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Calculates accurate delivery cost based on shop coordinates, customer pin,
 * road multiplier, distance tiers, and free delivery threshold.
 */
export function calculateDeliveryCost(
  settings: StoreSettings,
  customerLat: number,
  customerLng: number,
  subtotal: number,
): DeliveryCalculation {
  const straightLineKm = calculateHaversineKm(
    settings.shopLat,
    settings.shopLng,
    customerLat,
    customerLng,
  );
  const roadDistanceKm = Math.max(0.3, Math.round(straightLineKm * settings.roadFactor * 10) / 10);

  let baseFee = settings.tier1Fee;
  let tierLabel = `ضمن ${settings.tier1Km} كم`;

  if (roadDistanceKm <= settings.tier1Km) {
    baseFee = settings.tier1Fee;
    tierLabel = `نطاق قريب (حتى ${settings.tier1Km} كم)`;
  } else if (roadDistanceKm <= settings.tier2Km) {
    baseFee = settings.tier2Fee;
    tierLabel = `نطاق متوسط (${settings.tier1Km}–${settings.tier2Km} كم)`;
  } else if (roadDistanceKm <= settings.tier3Km) {
    baseFee = settings.tier3Fee;
    tierLabel = `نطاق بعيد (${settings.tier2Km}–${settings.tier3Km} كم)`;
  } else {
    const extraKm = Math.ceil(roadDistanceKm - settings.tier3Km);
    baseFee = settings.tier3Fee + extraKm * settings.perKmFee;
    tierLabel = `خارج النطاق (${settings.tier3Km} كم + ${extraKm} كم إضافي)`;
  }

  const hasThreshold = settings.freeDeliveryThreshold > 0;
  const isFreeDelivery = hasThreshold && subtotal >= settings.freeDeliveryThreshold;
  const remainingForFree = hasThreshold
    ? Math.max(0, settings.freeDeliveryThreshold - subtotal)
    : 0;

  const estimatedMinutes = Math.min(75, Math.max(18, Math.round(15 + roadDistanceKm * 3.5)));

  return {
    straightLineKm: Math.round(straightLineKm * 10) / 10,
    distanceKm: roadDistanceKm,
    tierLabel,
    baseDeliveryFee: baseFee,
    deliveryFee: isFreeDelivery ? 0 : baseFee,
    isFreeDelivery,
    remainingForFree,
    estimatedMinutes,
  };
}

export function buildGoogleMapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '').trim();
}
