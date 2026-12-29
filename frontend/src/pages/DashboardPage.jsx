import { loadPlan } from "../lib/planStore";
import { formatDuration, formatEta } from "../lib/format";
import { CloudRain, Clock3, Route, Weight } from "lucide-react";

export default function DashboardPage() {
  const stored = loadPlan();
  const plan = stored?.plan;

  if (!plan) {
    return (
      <div className="p-8 font-bold text-ink/70">
        No trip analyzed yet. Use Route Planner to generate live routes and weather risk.
      </div>
    );
  }

  const recommended = plan.routes.find((r) => r.id === plan.recommended_route_id);

  return (
    <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-6 overflow-y-auto">
      <div>
        <h1 className="font-display text-3xl">Trip dashboard</h1>
        <p className="text-sm font-bold text-ink/70">
          {plan.origin.label} → {plan.destination.label}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card icon={Route} label="Routes found" value={plan.routes.length} />
        <Card icon={Weight} label="Load" value={`${plan.load_lb.toLocaleString()} lb`} />
        <Card icon={Clock3} label="Departure" value={formatEta(plan.departure)} />
        <Card icon={CloudRain} label="Checkpoint interval" value={`${plan.interval_miles} miles`} />
      </div>

      <div className="comic-card p-5 bg-[#fff7ed]">
        <h2 className="font-display text-xl mb-2">Recommendation</h2>
        <p className="text-sm font-bold">{plan.recommendation_note}</p>
        {recommended && (
          <p className="mt-3 text-sm font-extrabold">
            {recommended.distance_miles} miles · {formatDuration(recommended.duration_minutes)} ·
            Severe {recommended.severe_miles} mi · High {recommended.high_miles} mi
          </p>
        )}
      </div>

      <div className="overflow-x-auto comic-card bg-white">
        <table className="w-full min-w-[640px] text-sm font-bold">
          <thead className="bg-sun text-left">
            <tr>
              <th className="px-4 py-3">Route</th>
              <th className="px-4 py-3">Distance</th>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Severe mi</th>
              <th className="px-4 py-3">High mi</th>
              <th className="px-4 py-3">Avg risk</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {plan.routes.map((route) => (
              <tr key={route.id} className="border-t-[3px] border-ink/10">
                <td className="px-4 py-3">{route.name}</td>
                <td className="px-4 py-3">{route.distance_miles} mi</td>
                <td className="px-4 py-3">{formatDuration(route.duration_minutes)}</td>
                <td className="px-4 py-3">{route.severe_miles}</td>
                <td className="px-4 py-3">{route.high_miles}</td>
                <td className="px-4 py-3">{route.average_risk ?? "n/a"}</td>
                <td className="px-4 py-3 capitalize">{route.safety_status.replace("_", " ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Card({ icon: Icon, label, value }) {
  return (
    <div className="comic-card p-4 bg-white tilt-panel">
      <div className="flex items-center gap-2 text-ink/60 text-xs uppercase font-extrabold">
        <Icon size={14} className="text-coral" /> {label}
      </div>
      <p className="mt-2 font-display text-2xl">{value}</p>
    </div>
  );
}
