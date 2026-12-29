export function haversineMeters(lat1, lon1, lat2, lon2) {
  const r = 6371000;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

export function bearingDegrees(lat1, lon1, lat2, lon2) {
  const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.cos(((lon2 - lon1) * Math.PI) / 180);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** coords: array of [lat, lng]. t in [0, 1] along the polyline. */
export function pointAlongRoute(coords, t) {
  if (!coords?.length) return null;
  if (coords.length === 1) {
    return { lat: coords[0][0], lon: coords[0][1], heading: 0 };
  }
  const distances = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i += 1) {
    total += haversineMeters(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
    distances.push(total);
  }
  if (total === 0) {
    return { lat: coords[0][0], lon: coords[0][1], heading: 0 };
  }
  const target = Math.min(1, Math.max(0, t)) * total;
  for (let i = 1; i < distances.length; i += 1) {
    if (distances[i] >= target) {
      const span = distances[i] - distances[i - 1] || 1;
      const ratio = (target - distances[i - 1]) / span;
      const lat = coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * ratio;
      const lon = coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * ratio;
      return {
        lat,
        lon,
        heading: bearingDegrees(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]),
      };
    }
  }
  const last = coords[coords.length - 1];
  const prev = coords[coords.length - 2];
  return {
    lat: last[0],
    lon: last[1],
    heading: bearingDegrees(prev[0], prev[1], last[0], last[1]),
  };
}

export function heatIntensity(sample, metric) {
  if (!sample) return 0;
  const value = sample[metric];
  if (value == null) return 0;
  if (metric === "wind_mph") return Math.min(1, value / 55);
  if (metric === "rain_in_hr") return Math.min(1, value / 1.0);
  if (metric === "snow_in_hr") return Math.min(1, value / 3.0);
  return 0;
}
