import { useEffect, useState } from "react";
import { fetchHealth } from "../api";
import { Loader2, Radio } from "lucide-react";

export default function StatusPage() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch((err) => setError(err.message || "Could not reach the API."));
  }, []);

  return (
    <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-6 overflow-y-auto">
      <div>
        <h1 className="font-display text-3xl flex items-center gap-2">
          <Radio className="text-coral" /> Weather & API status
        </h1>
        <p className="text-sm font-bold text-ink/70">Live probes of routing, forecast, and geocoding services.</p>
      </div>
      {error && <p className="font-extrabold text-rose-700">{error}</p>}
      {!health && !error && (
        <p className="flex items-center gap-2 font-bold">
          <Loader2 className="animate-spin" /> Checking services…
        </p>
      )}
      {health && (
        <div className="grid sm:grid-cols-2 gap-4">
          {Object.entries(health.services).map(([name, info]) => (
            <div key={name} className="comic-card p-4 bg-[#fff7ed] tilt-panel">
              <div className="flex items-center justify-between">
                <p className="font-display text-lg capitalize">{name.replace("_", " ")}</p>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full border-[3px] border-ink font-extrabold ${
                    info.ok ? "bg-grass" : "bg-rose-300"
                  }`}
                >
                  {info.ok ? "Online" : "Issue"}
                </span>
              </div>
              <p className="text-xs font-bold text-ink/60 mt-2">{info.detail}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
