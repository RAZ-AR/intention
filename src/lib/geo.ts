/**
 * Privacy-preserving geolocation helpers.
 * Raw GPS coordinates are NEVER stored or returned to clients.
 * Coordinates are quantized to ~1.5-2 km grid cells (~0.015 deg).
 */

const GRID_STEP = 0.015;
const EARTH_RADIUS_KM = 6371;

export function quantizeCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined
): { approxLat: number | null; approxLng: number | null } {
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return { approxLat: null, approxLng: null };
  }

  const approxLat = Math.round(lat / GRID_STEP) * GRID_STEP;
  const approxLng = Math.round(lng / GRID_STEP) * GRID_STEP;
  return {
    approxLat: Number(approxLat.toFixed(4)),
    approxLng: Number(approxLng.toFixed(4)),
  };
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

export type DistanceBucket = "< 2 км" | "2–5 км" | "5–10 км" | "10+ км";

export function formatDistanceBucket(
  fromLat: number | null | undefined,
  fromLng: number | null | undefined,
  toLat: number | null | undefined,
  toLng: number | null | undefined
): DistanceBucket | null {
  if (
    typeof fromLat !== "number" ||
    typeof fromLng !== "number" ||
    typeof toLat !== "number" ||
    typeof toLng !== "number"
  ) {
    return null;
  }

  const km = haversineKm(fromLat, fromLng, toLat, toLng);
  if (km < 2) return "< 2 км";
  if (km < 5) return "2–5 км";
  if (km < 10) return "5–10 км";
  return "10+ км";
}
