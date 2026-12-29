import { ShieldAlert, ShieldCheck, Star } from "lucide-react";
import { formatDuration } from "../lib/format";

export default function RouteCards({ routes, selectedId, onSelect, recommendedId, allUnsafe }) {
  if (!routes?.length) {
    return (
      <div className="comic-card p-6 text-sm font-bold text-ink/70 bg-white/80">
        Plan a trip to compare up to three live driving routes. A cartoon truck will drive the one you pick.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {allUnsafe && (
        <div className="rounded-2xl border-[3px] border-ink bg-rose-200 px-3 py-2 text-xs font-extrabold flex gap-2">
          <ShieldAlert size={16} />
          All available routes include No Travel conditions.
        </div>
      )}
      {routes.map((route) => {
        const selected = route.id === selectedId;
        const recommended = route.id === recommendedId;
        return (
          <button
            key={route.id}
            type="button"
            onClick={() => onSelect(route.id)}
            className={`w-full text-left rounded-3xl border-[3px] border-ink p-4 transition shadow-comic ${
              selected ? "bg-sun -translate-y-0.5" : "bg-white hover:-translate-y-0.5"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full border-[3px] border-ink" style={{ background: route.color }} />
                  <p className="font-display text-lg">{route.name}</p>
                </div>
                <p className="text-xs font-bold text-ink/70 mt-1">
                  {route.distance_miles} mi · {formatDuration(route.duration_minutes)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                {recommended && (
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-coral text-white border-[3px] border-ink font-extrabold">
                    <Star size={12} /> Recommended
                  </span>
                )}
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full border-[3px] border-ink font-extrabold ${
                    route.safety_status === "unsafe" ? "bg-rose-300" : "bg-grass"
                  }`}
                >
                  {route.safety_status === "unsafe" ? "Unsafe" : "Travel permitted"}
                </span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <Stat label="Severe mi" value={route.severe_miles} />
              <Stat label="High mi" value={route.high_miles} />
              <Stat
                label="Avg risk"
                value={route.average_risk == null ? "n/a" : route.average_risk.toFixed(2)}
              />
            </div>
          </button>
        );
      })}
      <p className="text-[11px] font-bold text-ink/60 flex items-center gap-1">
        <ShieldCheck size={12} /> Ranked by Severe miles → High miles → average risk → time.
      </p>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-sky-100 border-[3px] border-ink px-2 py-2">
      <p className="text-ink/60 font-bold">{label}</p>
      <p className="font-extrabold">{value}</p>
    </div>
  );
}
