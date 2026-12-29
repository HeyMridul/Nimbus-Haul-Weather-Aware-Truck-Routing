import { RISK_COLORS } from "../lib/format";

const items = [
  ["low", "Low"],
  ["moderate", "Moderate"],
  ["high", "High"],
  ["severe", "Severe"],
  ["no_travel", "No Travel"],
  ["unknown", "Unknown"],
];

export default function RiskLegend() {
  return (
    <div className="flex flex-wrap gap-2 text-[11px] font-extrabold">
      {items.map(([key, label]) => (
        <span
          key={key}
          className="inline-flex items-center gap-1.5 rounded-full bg-white border-[3px] border-ink px-2 py-1"
        >
          <span className="h-2.5 w-2.5 rounded-full border-2 border-ink" style={{ background: RISK_COLORS[key] }} />
          {label}
        </span>
      ))}
    </div>
  );
}
