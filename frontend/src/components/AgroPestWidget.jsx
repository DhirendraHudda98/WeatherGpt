import React, { useMemo } from "react";

// Crop Disease & Pest Vulnerability Analysis Model based on Meteorological Data
export default function AgroPestWidget({ forecast }) {
  const current = forecast?.current;
  const currentTemp = current?.temperature_2m ?? 28;
  const currentHum = current?.relative_humidity_2m ?? 65;
  const recentRain = current?.precipitation ?? 0;

  const pestRisks = useMemo(() => {
    const list = [];

    // 1. Fungal Leaf Blight (Alternaria / Phytophthora)
    let blightRisk = 20;
    if (currentHum > 75) blightRisk += 40;
    if (currentHum > 85) blightRisk += 15;
    if (currentTemp >= 20 && currentTemp <= 32) blightRisk += 20;
    if (recentRain > 0) blightRisk += 15;
    blightRisk = Math.min(100, blightRisk);

    list.push({
      name: "Fungal Leaf Blight",
      targetCrops: "Tomato, Potato, Wheat, Rice",
      riskScore: blightRisk,
      category: blightRisk > 70 ? "HIGH RISK" : blightRisk > 40 ? "MODERATE" : "LOW RISK",
      color:
        blightRisk > 70
          ? "text-rose-400 border-rose-500/40 bg-rose-950/30"
          : blightRisk > 40
          ? "text-amber-400 border-amber-500/40 bg-amber-950/30"
          : "text-emerald-400 border-emerald-500/40 bg-emerald-950/30",
      treatment:
        blightRisk > 60
          ? "Prophylactic copper oxychloride (2g/L) or Mancozeb spray recommended within 24h."
          : "Maintain canopy aeration; withhold unnecessary sprinkler irrigation.",
      icon: "🍄",
    });

    // 2. Powdery & Downy Mildew
    let mildewRisk = 15;
    if (currentTemp >= 16 && currentTemp <= 27) mildewRisk += 35;
    if (currentHum >= 65) mildewRisk += 30;
    if (currentHum >= 80) mildewRisk += 20;
    mildewRisk = Math.min(100, mildewRisk);

    list.push({
      name: "Powdery / Downy Mildew",
      targetCrops: "Mustard, Grapes, Cucurbits, Peas",
      riskScore: mildewRisk,
      category: mildewRisk > 70 ? "HIGH RISK" : mildewRisk > 40 ? "MODERATE" : "LOW RISK",
      color:
        mildewRisk > 70
          ? "text-rose-400 border-rose-500/40 bg-rose-950/30"
          : mildewRisk > 40
          ? "text-amber-400 border-amber-500/40 bg-amber-950/30"
          : "text-emerald-400 border-emerald-500/40 bg-emerald-950/30",
      treatment:
        mildewRisk > 60
          ? "Foliar spray of wettable sulfur (0.2%) or Azoxystrobin."
          : "Monitor underside of lower leaves for white dusting.",
      icon: "🍃",
    });

    // 3. Aphid & Sucking Pest Pressure
    let aphidRisk = 20;
    if (currentTemp >= 22 && currentTemp <= 32) aphidRisk += 35;
    if (currentHum < 60) aphidRisk += 25;
    if (recentRain === 0) aphidRisk += 20;
    aphidRisk = Math.min(100, aphidRisk);

    list.push({
      name: "Aphids & Whiteflies",
      targetCrops: "Cotton, Mustard, Chili, Vegetables",
      riskScore: aphidRisk,
      category: aphidRisk > 70 ? "HIGH RISK" : aphidRisk > 40 ? "MODERATE" : "LOW RISK",
      color:
        aphidRisk > 70
          ? "text-rose-400 border-rose-500/40 bg-rose-950/30"
          : aphidRisk > 40
          ? "text-amber-400 border-amber-500/40 bg-amber-950/30"
          : "text-emerald-400 border-emerald-500/40 bg-emerald-950/30",
      treatment:
        aphidRisk > 60
          ? "Apply neem oil (5ml/L) or Imidacloprid (0.5ml/L) during calm evening hours."
          : "Install yellow sticky traps (10 traps/acre) for population surveillance.",
      icon: "🐛",
    });

    return list;
  }, [currentTemp, currentHum, recentRain]);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <span>🛡️</span>
            <span>Agro-Bioshield & Pest Risk Model</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Predictive disease risk computed from temperature ({currentTemp}°C) and humidity ({currentHum}%)
          </p>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-amber-300 font-semibold border border-slate-700">
          Algorithmic Bioshield
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {pestRisks.map((item) => (
          <div
            key={item.name}
            className={`border rounded-2xl p-4 flex flex-col justify-between transition-all ${item.color}`}
          >
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-2xl">{item.icon}</span>
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-slate-950/60 border border-current">
                  {item.category} ({item.riskScore}%)
                </span>
              </div>
              <h4 className="font-bold text-slate-100 text-sm">{item.name}</h4>
              <p className="text-[11px] text-slate-300 mt-0.5">
                <span className="text-slate-400">Target crops:</span> {item.targetCrops}
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-700/40 text-xs text-slate-200">
              <span className="font-semibold text-amber-300">Action: </span>
              {item.treatment}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
