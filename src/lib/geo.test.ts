import { describe, it, expect } from "vitest";
import { formatDistanceBucket, quantizeCoordinates } from "./geo";

describe("privacy geolocation", () => {
  it("quantizes raw coordinates to ~1.5-2 km grid cells", () => {
    const a = quantizeCoordinates(55.7558, 37.6173);
    const b = quantizeCoordinates(55.7561, 37.6179);
    expect(a.approxLat).toBe(b.approxLat);
    expect(a.approxLng).toBe(b.approxLng);
    expect(a.approxLat).not.toBe(55.7558);
  });

  it("returns safe rounded distance buckets", () => {
    expect(formatDistanceBucket(55.755, 37.615, 55.76, 37.62)).toBe("< 2 км");
    expect(formatDistanceBucket(55.755, 37.615, 55.785, 37.615)).toBe("2–5 км");
    expect(formatDistanceBucket(55.755, 37.615, 55.82, 37.615)).toBe("5–10 км");
    expect(formatDistanceBucket(55.755, 37.615, 55.9, 37.615)).toBe("10+ км");
  });
});
