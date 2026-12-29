import { useMemo, useState } from "react";
import { Loader2, Navigation, TriangleAlert } from "lucide-react";
import LocationInput from "../components/LocationInput.jsx";
import RouteCards from "../components/RouteCards.jsx";
import RouteMap from "../components/RouteMap.jsx";
import RiskLegend from "../components/RiskLegend.jsx";
import { planRoute } from "../api";
import { defaultDepartureLocal, localToIso } from "../lib/format";
import { savePlan } from "../lib/planStore";

export default function PlannerPage() {
  const [origin, setOrigin] = useState("Chicago, IL");
  const [destination, setDestination] = useState("Detroit, MI");
  const [departure, setDeparture] = useState(defaultDepartureLocal());
  const [loadLb, setLoadLb] = useState(28000);
  const [interval, setInterval] = useState(25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [heatEnabled, setHeatEnabled] = useState(true);
  const [heatHour, setHeatHour] = useState(0);
  const [heatMetric, setHeatMetric] = useState("wind_mph");
  const [activeLocation, setActiveLocation] = useState(null);

  const selected = useMemo(
    () => plan?.routes?.find((r) => r.id === selectedId) || plan?.routes?.[0],
    [plan, selectedId]
  );

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await planRoute({
        origin,
        destination,
        departure: localToIso(departure),
        load_lb: Number(loadLb),
        interval_miles: Number(interval),
      });
      setPlan(result);
      setSelectedId(result.recommended_route_id || result.routes?.[0]?.id);
      savePlan(result, { origin, destination, departure, loadLb, interval });
    } catch (err) {
      const message = err.response?.data?.error || err.message || "Unable to plan routes.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex-1 min-h-0 min-w-0 grid grid-cols-1 xl:grid-cols-[minmax(280px,380px)_1fr] gap-3 sm:gap-4 p-3 sm:p-4 overflow-y-auto xl:overflow-hidden">
      <section className="min-w-0 xl:overflow-y-auto scrollbar-thin space-y-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl">Hop in the cab</h1>
          <p className="text-sm font-bold text-ink/70">
            Pick a trip, then watch the 3D truck roll the safest weather route.
          </p>
        </div>

        <form onSubmit={onSubmit} className="comic-card p-3 sm:p-4 flex flex-col gap-4 bg-[#fff7ed]">
          <LocationInput
            label="Origin"
            value={origin}
            onChange={setOrigin}
            placeholder="City or address"
            active={activeLocation === "origin"}
            onActivate={(next) => setActiveLocation(next ? "origin" : null)}
          />
          <LocationInput
            label="Destination"
            value={destination}
            onChange={setDestination}
            placeholder="City or address"
            active={activeLocation === "destination"}
            onActivate={(next) => setActiveLocation(next ? "destination" : null)}
          />
          <label className="block min-w-0">
            <span className="text-xs font-extrabold uppercase tracking-wide">Departure</span>
            <input
              type="datetime-local"
              className="mt-1 w-full min-w-0 max-w-full rounded-2xl border-[3px] border-ink bg-white px-3 py-2.5 text-base sm:text-sm outline-none"
              value={departure}
              onChange={(e) => setDeparture(e.target.value)}
              required
            />
          </label>
          <label className="block min-w-0">
            <span className="text-xs font-extrabold uppercase tracking-wide">Truck load (lb)</span>
            <input
              type="number"
              min="0"
              max="120000"
              className="mt-1 w-full min-w-0 rounded-2xl border-[3px] border-ink bg-white px-3 py-2.5 text-base sm:text-sm outline-none"
              value={loadLb}
              onChange={(e) => setLoadLb(e.target.value)}
              required
            />
          </label>
          <fieldset>
            <legend className="text-xs font-extrabold uppercase tracking-wide">Weather checkpoint interval</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[10, 25, 50].map((miles) => (
                <button
                  key={miles}
                  type="button"
                  onClick={() => setInterval(miles)}
                  className={`rounded-2xl py-2 text-sm font-extrabold border-[3px] border-ink ${
                    interval === miles ? "bg-coral text-white shadow-comic-sm" : "bg-white"
                  }`}
                >
                  {miles} mi
                </button>
              ))}
            </div>
          </fieldset>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-sun border-[3px] border-ink shadow-comic font-extrabold py-3 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? <Loader2 className="animate-spin" size={18} /> : <Navigation size={18} />}
            {loading ? "Rolling the weather dice…" : "Calculate Routes"}
          </button>
          {error && (
            <p className="text-sm text-rose-700 flex gap-2 font-bold">
              <TriangleAlert size={16} /> {error}
            </p>
          )}
        </form>

        <RouteCards
          routes={plan?.routes}
          selectedId={selected?.id}
          onSelect={setSelectedId}
          recommendedId={plan?.recommended_route_id}
          allUnsafe={plan?.all_routes_unsafe}
        />

        {plan?.recommendation_note && (
          <p className="text-xs font-bold text-ink/70">{plan.recommendation_note}</p>
        )}
      </section>

      <section className="min-w-0 min-h-0 flex flex-col gap-3">
        <div className="relative h-[42vh] min-h-[240px] sm:h-[48vh] sm:min-h-[320px] xl:flex-1 xl:h-auto xl:min-h-[360px]">
          <div className="absolute inset-0 comic-card overflow-hidden bg-sky-100">
            {loading && (
              <div className="absolute inset-0 z-[500] grid place-items-center bg-sky-300/50 backdrop-blur-sm p-4">
                <div className="comic-card bg-sun px-4 sm:px-6 py-4 text-sm font-extrabold flex items-center gap-3">
                  <Loader2 className="animate-spin shrink-0" />
                  Sampling checkpoints and fetching forecasts…
                </div>
              </div>
            )}
            <RouteMap
              plan={plan}
              selectedId={selected?.id}
              heatEnabled={heatEnabled}
              heatHour={heatHour}
              heatMetric={heatMetric}
            />
          </div>
        </div>

        <div className="comic-card p-3 sm:p-4 space-y-3 bg-[#fff7ed]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-base sm:text-lg">Corridor weather heatmap</p>
              <p className="text-[11px] font-bold text-ink/70">
                {plan?.heatmap?.note ||
                  "0–48 hour forecast along the trip corridor. Heat between sample points is a visual approximation."}
              </p>
            </div>
            <label className="text-xs font-extrabold flex items-center gap-2 shrink-0">
              <input
                type="checkbox"
                checked={heatEnabled}
                onChange={(e) => setHeatEnabled(e.target.checked)}
              />
              Show heat layer
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              ["wind_mph", "Wind"],
              ["rain_in_hr", "Rainfall"],
              ["snow_in_hr", "Snowfall"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setHeatMetric(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-[3px] border-ink ${
                  heatMetric === key ? "bg-coral text-white" : "bg-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="block text-xs font-extrabold">
            Forecast hour: +{heatHour}h from now
            <input
              type="range"
              min="0"
              max="48"
              value={heatHour}
              onChange={(e) => setHeatHour(Number(e.target.value))}
              className="w-full mt-2"
            />
          </label>
          <RiskLegend />
        </div>
      </section>
    </div>
  );
}
