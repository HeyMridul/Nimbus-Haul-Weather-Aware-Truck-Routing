import { useEffect, useMemo, useRef, useState } from "react";
import { Layer, Map, Marker, NavigationControl, Popup, Source } from "@vis.gl/react-maplibre";
import { LngLatBounds } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Pause, Play, Video } from "lucide-react";
import CartoonTruck from "./CartoonTruck.jsx";
import { RISK_COLORS, formatEta, riskLabel } from "../lib/format";
import { heatIntensity, pointAlongRoute } from "../lib/geo";

const MAP_STYLE = "https://tiles.openfreemap.org/styles/bright";

function intensityFor(point, hour, metric) {
  const sample = point.hourly?.find((h) => h.hour_offset === hour);
  return heatIntensity(sample, metric);
}

function getMap(ref) {
  const current = ref.current;
  if (!current) return null;
  return typeof current.getMap === "function" ? current.getMap() : current;
}

export default function RouteMap({
  plan,
  selectedId,
  heatEnabled,
  heatHour,
  heatMetric,
}) {
  const mapRef = useRef(null);
  const [popup, setPopup] = useState(null);
  const [playing, setPlaying] = useState(true);
  const [follow, setFollow] = useState(true);
  const [progress, setProgress] = useState(0);

  const routes = plan?.routes || [];
  const selected = routes.find((r) => r.id === selectedId) || routes[0];
  const coords = selected?.geometry_latlng || [];
  const truck = useMemo(() => pointAlongRoute(coords, progress), [coords, progress]);

  useEffect(() => {
    setProgress(0);
  }, [selected?.id]);

  useEffect(() => {
    if (!playing || coords.length < 2) return undefined;
    let frame;
    let last = performance.now();
    const loopSeconds = Math.max(28, Math.min(90, (selected?.distance_miles || 40) * 0.35));
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      setProgress((p) => (p + dt / loopSeconds) % 1);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, coords.length, selected?.distance_miles]);

  useEffect(() => {
    const map = getMap(mapRef);
    if (!follow || !truck || !map || coords.length < 2) return;
    map.easeTo({
      center: [truck.lon, truck.lat],
      bearing: truck.heading,
      pitch: 62,
      duration: 140,
      essential: true,
    });
  }, [follow, truck, coords.length]);

  useEffect(() => {
    const map = getMap(mapRef);
    if (!map || !plan) return undefined;
    const bounds = new LngLatBounds();
    plan.routes?.forEach((route) => {
      route.geometry_latlng?.forEach(([lat, lon]) => bounds.extend([lon, lat]));
    });
    if (plan.origin) bounds.extend([plan.origin.lon, plan.origin.lat]);
    if (plan.destination) bounds.extend([plan.destination.lon, plan.destination.lat]);
    if (bounds.isEmpty()) return undefined;
    setFollow(false);
    map.fitBounds(bounds, { padding: 80, duration: 900, pitch: 58, bearing: -12 });
    const timer = setTimeout(() => setFollow(true), 1000);
    return () => clearTimeout(timer);
  }, [plan]);

  const routeGeojson = useMemo(
    () => ({
      type: "FeatureCollection",
      features: routes.map((route) => ({
        type: "Feature",
        properties: {
          color: route.color,
          selected: route.id === selected?.id ? 1 : 0,
        },
        geometry: {
          type: "LineString",
          coordinates: (route.geometry_latlng || []).map(([lat, lon]) => [lon, lat]),
        },
      })),
    }),
    [routes, selected?.id]
  );

  const heatGeojson = useMemo(
    () => ({
      type: "FeatureCollection",
      features: (plan?.heatmap?.points || []).map((point) => ({
        type: "Feature",
        properties: { intensity: intensityFor(point, heatHour, heatMetric) },
        geometry: { type: "Point", coordinates: [point.lon, point.lat] },
      })),
    }),
    [plan?.heatmap?.points, heatHour, heatMetric]
  );

  function onMapLoad(event) {
    const map = event.target;
    if (map.getLayer("3d-buildings")) return;
    const layers = map.getStyle().layers || [];
    const labelLayerId = layers.find(
      (layer) => layer.type === "symbol" && layer.layout?.["text-field"]
    )?.id;
    if (!map.getSource("openmaptiles")) return;
    try {
      map.addLayer(
        {
          id: "3d-buildings",
          source: "openmaptiles",
          "source-layer": "building",
          type: "fill-extrusion",
          minzoom: 11,
          paint: {
            "fill-extrusion-color": [
              "interpolate",
              ["linear"],
              ["coalesce", ["get", "render_height"], ["get", "height"], 12],
              0,
              "#fde68a",
              40,
              "#fdba74",
              80,
              "#fb7185",
            ],
            "fill-extrusion-height": [
              "coalesce",
              ["get", "render_height"],
              ["get", "height"],
              14,
            ],
            "fill-extrusion-base": [
              "coalesce",
              ["get", "render_min_height"],
              ["get", "min_height"],
              0,
            ],
            "fill-extrusion-opacity": 0.92,
          },
        },
        labelLayerId
      );
    } catch {
      // Style variants may omit the building source-layer.
    }
  }

  return (
    <div className="relative h-full w-full">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: -98.35,
          latitude: 39.5,
          zoom: 4.2,
          pitch: 62,
          bearing: -18,
        }}
        onLoad={onMapLoad}
        onDragStart={() => setFollow(false)}
        onRotateStart={() => setFollow(false)}
        mapStyle={MAP_STYLE}
        style={{ width: "100%", height: "100%" }}
        canvasContextAttributes={{ antialias: true }}
        attributionControl
      >
        <NavigationControl position="top-right" visualizePitch />

        {heatEnabled && (
          <Source id="weather-heat" type="geojson" data={heatGeojson}>
            <Layer
              id="weather-heat-layer"
              type="heatmap"
              paint={{
                "heatmap-weight": ["get", "intensity"],
                "heatmap-intensity": 1.15,
                "heatmap-radius": 28,
                "heatmap-opacity": 0.72,
                "heatmap-color": [
                  "interpolate",
                  ["linear"],
                  ["heatmap-density"],
                  0,
                  "rgba(0,0,0,0)",
                  0.2,
                  "#4ade80",
                  0.45,
                  "#facc15",
                  0.7,
                  "#fb923c",
                  0.9,
                  "#f43f5e",
                  1,
                  "#7f1d1d",
                ],
              }}
            />
          </Source>
        )}

        <Source id="routes" type="geojson" data={routeGeojson}>
          <Layer
            id="routes-casing"
            type="line"
            paint={{
              "line-color": "#1a1033",
              "line-width": ["case", ["==", ["get", "selected"], 1], 14, 8],
              "line-opacity": 0.9,
            }}
            layout={{ "line-cap": "round", "line-join": "round" }}
          />
          <Layer
            id="routes-fill"
            type="line"
            paint={{
              "line-color": ["get", "color"],
              "line-width": ["case", ["==", ["get", "selected"], 1], 8, 4],
              "line-opacity": ["case", ["==", ["get", "selected"], 1], 1, 0.55],
            }}
            layout={{ "line-cap": "round", "line-join": "round" }}
          />
        </Source>

        {plan?.origin && (
          <Marker longitude={plan.origin.lon} latitude={plan.origin.lat} anchor="center">
            <Pin label="A" color="#38bdf8" />
          </Marker>
        )}
        {plan?.destination && (
          <Marker longitude={plan.destination.lon} latitude={plan.destination.lat} anchor="center">
            <Pin label="B" color="#fb7185" />
          </Marker>
        )}

        {selected?.checkpoints?.map((cp) => (
          <Marker
            key={`${selected.id}-${cp.index}`}
            longitude={cp.lon}
            latitude={cp.lat}
            anchor="center"
            onClick={(event) => {
              event.originalEvent.stopPropagation();
              setPopup(cp);
            }}
          >
            <button
              type="button"
              className="h-4 w-4 rounded-full border-[3px] border-ink"
              style={{ background: RISK_COLORS[cp.overall_risk] || RISK_COLORS.unknown }}
              aria-label={`Checkpoint ${cp.index}`}
            />
          </Marker>
        ))}

        {truck && coords.length > 1 && (
          <Marker longitude={truck.lon} latitude={truck.lat} anchor="center">
            <CartoonTruck heading={truck.heading} />
          </Marker>
        )}

        {popup && (
          <Popup
            longitude={popup.lon}
            latitude={popup.lat}
            anchor="bottom"
            onClose={() => setPopup(null)}
            closeOnClick={false}
          >
            <div className="min-w-48 text-sm">
              <p className="font-display font-semibold mb-1">
                Checkpoint {popup.index} · {riskLabel(popup.overall_risk)}
              </p>
              <p>ETA: {formatEta(popup.eta_iso)}</p>
              <p>{popup.miles_from_origin} mi from origin</p>
              <p>
                Wind: {popup.wind_mph ?? "n/a"} mph ({riskLabel(popup.wind_risk)})
              </p>
              <p>
                Rain: {popup.rain_in_hr ?? "n/a"} in/hr ({riskLabel(popup.rain_risk)})
              </p>
              <p>
                Snow: {popup.snow_in_hr ?? "n/a"} in/hr ({riskLabel(popup.snow_risk)})
              </p>
            </div>
          </Popup>
        )}
      </Map>

      {coords.length > 1 && (
        <div className="absolute bottom-3 left-3 right-14 z-10 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="comic-card !rounded-2xl px-3 py-2 text-xs font-extrabold flex items-center gap-1 bg-sun"
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? "Pause truck" : "Drive truck"}
          </button>
          <button
            type="button"
            onClick={() => setFollow((v) => !v)}
            className={`comic-card !rounded-2xl px-3 py-2 text-xs font-extrabold flex items-center gap-1 ${
              follow ? "bg-coral text-white" : "bg-white"
            }`}
          >
            <Video size={14} /> {follow ? "Following" : "Free camera"}
          </button>
        </div>
      )}
    </div>
  );
}

function Pin({ label, color }) {
  return (
    <div
      className="h-8 w-8 rounded-full border-[3px] border-ink grid place-items-center font-display font-bold text-ink shadow-comic-sm"
      style={{ background: color }}
    >
      {label}
    </div>
  );
}
