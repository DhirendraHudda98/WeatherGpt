import React from "react";
import ReactDOM from "react-dom/client";
import "leaflet/dist/leaflet.css";
import { registerSW } from "virtual:pwa-register";
import { toast } from "sonner";
import App from "./App.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

const updateSW = registerSW({
  onNeedRefresh() {
    toast("Update available", {
      description: "A new version of WeatherGPT is ready.",
      action: {
        label: "Reload",
        onClick: () => updateSW(true),
      },
      duration: 10000,
    });
  },
});
