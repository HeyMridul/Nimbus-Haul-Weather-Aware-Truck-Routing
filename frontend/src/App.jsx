import { NavLink, Route, Routes } from "react-router-dom";
import { CloudSun, Gauge, MapPinned, Radio } from "lucide-react";
import PlannerPage from "./pages/PlannerPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import StatusPage from "./pages/StatusPage.jsx";

const nav = [
  { to: "/", label: "Route Planner", icon: MapPinned },
  { to: "/dashboard", label: "Dashboard", icon: Gauge },
  { to: "/status", label: "Weather Status", icon: Radio },
];

export default function App() {
  return (
    <div className="min-h-dvh h-dvh flex flex-col lg:flex-row overflow-x-hidden overflow-y-auto lg:overflow-hidden">
      <aside className="hidden lg:flex w-72 shrink-0 flex-col m-4 comic-card bg-[#fff7ed] tilt-panel overflow-hidden">
        <div className="px-5 py-6 border-b-[3px] border-ink bg-sun relative">
          <div className="cloud absolute -right-2 top-2 text-3xl">☁️</div>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-coral border-[3px] border-ink grid place-items-center shadow-comic-sm">
              <CloudSun size={22} />
            </div>
            <div className="min-w-0">
              <p className="font-display text-2xl leading-none">Nimbus Haul</p>
              <p className="text-sm font-bold text-ink/70">Cartoon 3D weather routing</p>
            </div>
          </div>
        </div>
        <nav className="p-3 space-y-2">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold border-[3px] border-ink transition ${
                  isActive ? "bg-coral text-white shadow-comic-sm" : "bg-white hover:-translate-y-0.5"
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto p-4 text-xs font-bold text-ink/60">
          Free maps · Open-Meteo · OSRM · Nominatim
        </div>
      </aside>

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-40 mx-3 mt-3 comic-card bg-sun">
          <div className="flex items-center gap-3 px-3 py-3">
            <div className="h-9 w-9 shrink-0 rounded-xl bg-coral border-[3px] border-ink grid place-items-center">
              <CloudSun size={18} />
            </div>
            <span className="font-display text-lg truncate">Nimbus Haul</span>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-3 pb-3">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `shrink-0 px-3 py-1.5 rounded-xl border-[3px] border-ink text-xs font-extrabold ${
                    isActive ? "bg-coral text-white" : "bg-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>
        <Routes>
          <Route path="/" element={<PlannerPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/status" element={<StatusPage />} />
        </Routes>
      </div>
    </div>
  );
}
