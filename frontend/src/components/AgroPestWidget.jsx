import { useMemo } from "react";

// Crop Disease & Pest Vulnerability Analysis Model based on Microclimate
export default function AgroPestWidget({ weather, sensor }) {
  const currentTemp = sensor?.temperature ?? weather?.forecast?.current?.temperature_2m ?? 28;
  const currentHum = sensor?.humidity ?? weather?.forecast?.current?.relative_humidity_2m ?? 65;
  const recentRain = sensor?.rain_mm ?? weather?.forecast?.current?.precipitation ?? 0;

  const pestRisks = useMemo(() => {
    const list = [];

    // 1. Fungal Leaf Blight (Alternaria / Phytophthora)
    // Favored by Warm (22-30C) + High Humidity (>75%) + moisture/rain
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
      color: blightRisk > 70 ? "text-rose-400 border-rose-500/30 bg-rose-950/20" : blightRisk > 40 ? "text-amber-400 border-amber-500/30 bg-amber-950/20" : "text-emerald-400 border-emerald-500/30 bg-emerald-950/20",
      treatment: blightRisk > 60 ? "Prophylactic copper oxychloride (2g/L) or Mancozeb spray recommended within 24h." : "Maintain canopy aeration; withhold sprinkler irrigation.",
      icon: "🍄"
    });

    // 2. Powdery & Downy Mildew
    // Favored by moderate temp (18-26C) + high humidity mornings followed by dry afternoons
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
      color: mildewRisk > 70 ? "text-rose-400 border-rose-500/30 bg-rose-950/20" : mildewRisk > 40 ? "text-amber-400 border-amber-500/30 bg-amber-950/20" : "text-emerald-400 border-emerald-500/30 bg-emerald-950/20",
      treatment: mildewRisk > 60 ? "Foliar spray of wettable sulfur (0.2%) or Azoxystrobin." : "Monitor underside of lower leaves for white dusting.",
      icon: "🍃"
    });

    // 3. Aphid & Whitefly Outbreak
    // Favored by dry, warm weather (24-34C) with moderate humidity (<60%)
    let aphidRisk = 25;
    if (currentTemp >= 24 && currentTemp <= 35) aphidRisk += 35;
    if (currentHum < 60) aphidRisk += 30;
    if (recentRain === 0) aphidRisk += 10;
    aphidRisk = Math.min(100, aphidRisk);

    list.push({
      name: "Aphids, Thrips & Whitefly",
      targetCrops: "Cotton, Chilli, Mustard, Vegetables",
      riskScore: aphidRisk,
      category: aphidRisk > 70 ? "HIGH RISK" : aphidRisk > 40 ? "MODERATE" : "LOW RISK",
      color: aphidRisk > 70 ? "text-rose-400 border-rose-500/30 bg-rose-950/20" : aphidRisk > 40 ? "text-amber-400 border-amber-500/30 bg-amber-950/20" : "text-emerald-400 border-emerald-500/30 bg-emerald-950/20",
      treatment: aphidRisk > 60 ? "Deploy yellow sticky traps; neem oil extract (5ml/L) or Imidacloprid." : "Field population currently subdued by natural balance.",
      icon: "🦗"
    });

    // 4. Stem Borer & Armyworm
    // Favored by warm monsoon conditions
    let wormRisk = 20;
    if (currentTemp >= 25 && currentTemp <= 33) wormRisk += 25;
    if (currentHum >= 70) wormRisk += 25;
    if (recentRain > 5) wormRisk += 20;
    wormRisk = Math.min(100, wormRisk);

    list.push({
      name: "Stem Borer & Spodoptera",
      targetCrops: "Paddy (Rice), Maize, Sugarcane",
      riskScore: wormRisk,
      category: wormRisk > 70 ? "HIGH RISK" : wormRisk > 40 ? "MODERATE" : "LOW RISK",
      color: wormRisk > 70 ? "text-rose-400 border-rose-500/30 bg-rose-950/20" : wormRisk > 40 ? "text-amber-400 border-amber-500/30 bg-amber-950/20" : "text-emerald-400 border-emerald-500/30 bg-emerald-950/20",
      treatment: wormRisk > 60 ? "Install pheromone traps (5/acre); apply Chlorantraniliprole 18.5% SC." : "Routine scouting on tillers and leaf whorls.",
      icon: "🐛"
    });

    return list;
  }, [currentTemp, currentHum, recentRain]);

  return (
    <div className="card bg-gradient-to-br from-slate-900/90 via-slate-850 to-slate-900 border-amber-500/20 shadow-xl">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-amber-500/15">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🌱</span>
            <h2 className="text-lg font-bold text-white tracking-wide">Agro Pest & Crop Disease Forecaster</h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time biometric assessment calculated from microclimate temperature ({currentTemp}°C) and relative humidity ({currentHum}%)
          </p>
        </div>
        <span className="heritage-badge hidden sm:inline-block">AI Bioshield</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pestRisks.map((p, idx) => (
          <div key={idx} className={`p-4 rounded-xl border transition-all ${p.color}`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{p.icon}</span>
                <div>
                  <h3 className="font-bold text-white text-sm">{p.name}</h3>
                  <p className="text-[11px] text-slate-400">Affects: {p.targetCrops}</p>
                </div>
              </div>
              <span className="text-xs font-black uppercase px-2 py-0.5 rounded-full bg-slate-900/80 border border-slate-700/50">
                {p.category}
              </span>
            </div>

            {/* Risk Progress Bar */}
            <div className="mt-3">
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Pathogen Favorability</span>
                <span className="font-bold text-white">{p.riskScore}%</span>
              </div>
              <div className="w-full bg-slate-950/70 h-2 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full transition-all duration-700 ${
                    p.riskScore > 70 ? "bg-rose-500" : p.riskScore > 40 ? "bg-amber-500" : "bg-emerald-500"
                  }`}
                  style={{ width: `${p.riskScore}%` }}
                />
              </div>
            </div>

            {/* Recommended agronomic action */}
            <div className="mt-2.5 pt-2 border-t border-slate-800/80">
              <p className="text-[11px] leading-relaxed text-slate-300">
                <span className="font-semibold text-amber-300">Agronomist Action: </span>
                {p.treatment}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
