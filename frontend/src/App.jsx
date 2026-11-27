import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import Dashboard from "./pages/Dashboard.jsx";
import Forecast from "./pages/Forecast.jsx";
import SensorPage from "./pages/SensorPage.jsx";
import Assistant from "./pages/Assistant.jsx";
import AlertsPage from "./pages/AlertsPage.jsx";

function NavItem({ to, label, emoji }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 ${
          isActive
            ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-950/40 font-bold"
            : "text-slate-400 hover:text-amber-200 hover:bg-slate-800/60"
        }`
      }
    >
      <span>{emoji}</span> {label}
    </NavLink>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen text-slate-100 flex flex-col">
        {/* Heritage Navbar */}
        <nav className="border-b border-amber-500/20 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">🌾</span>
              <div>
                <span className="text-xl font-heritage font-bold tracking-wider text-amber-400">
                  WeatherGPT
                </span>
                <span className="hidden sm:inline-block text-[10px] uppercase font-bold tracking-widest text-emerald-400 ml-2 px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-700/40">
                  Agro-Intelligence
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <NavItem to="/" label="Dashboard" emoji="🏠" />
              <NavItem to="/forecast" label="Forecast" emoji="📅" />
              <NavItem to="/sensor" label="IoT Sensor" emoji="📡" />
              <NavItem to="/assistant" label="AI Assistant" emoji="🤖" />
              <NavItem to="/alerts" label="Alerts" emoji="⚠️" />
            </div>
          </div>
        </nav>

        {/* Main View */}
        <main className="max-w-7xl mx-auto px-4 py-6 flex-1 w-full">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/forecast" element={<Forecast />} />
            <Route path="/sensor" element={<SensorPage />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/alerts" element={<AlertsPage />} />
          </Routes>
        </main>

        {/* Footer */}
        <footer className="py-6 text-center text-xs text-slate-500 border-t border-amber-500/10 mt-12 bg-slate-950/40">
          <p className="flex items-center justify-center gap-2 font-medium">
            <span>🌾 WeatherGPT</span>
            <span>·</span>
            <span>Empowering Smart Indian Agriculture & Meteorological Insights</span>
            <span>·</span>
            <span className="text-amber-400/80">Open-Meteo Verified</span>
          </p>
        </footer>
      </div>
    </BrowserRouter>
  );
}
