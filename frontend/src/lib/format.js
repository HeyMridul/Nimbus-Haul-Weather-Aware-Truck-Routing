export const RISK_COLORS = {
  low: "#22c55e",
  moderate: "#eab308",
  high: "#f97316",
  severe: "#ef4444",
  no_travel: "#7f1d1d",
  unknown: "#64748b",
};

export function formatDuration(minutes) {
  if (minutes == null) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h <= 0) return `${m} min`;
  return `${h}h ${m}m`;
}

export function formatEta(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function defaultDepartureLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - (d.getMinutes() % 15) + 15);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function localToIso(localValue) {
  const d = new Date(localValue);
  return d.toISOString();
}

export function riskLabel(risk) {
  return {
    low: "Low",
    moderate: "Moderate",
    high: "High",
    severe: "Severe",
    no_travel: "No Travel",
    unknown: "Unknown",
  }[risk] || risk;
}
