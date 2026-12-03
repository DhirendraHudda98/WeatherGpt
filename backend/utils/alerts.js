/**
 * Rule-based alert engine.
 * Generates smart weather and agro alerts based on forecast and current meteorological data.
 * Severity mapping:
 * - "low" -> Green: Safe / normal
 * - "moderate" -> Yellow: Moderate risk
 * - "high" -> Orange: High risk
 * - "severe" -> Red: Severe risk
 */
export function generateAlerts({ current, daily, hourly, airQuality }) {
  const alerts = [];

  const temp = current?.temperature_2m ?? daily?.temperature_2m_max?.[0];
  const apparentTemp = current?.apparent_temperature;
  const maxTemp = daily?.temperature_2m_max?.[0] ?? temp;
  const minTemp = daily?.temperature_2m_min?.[0];
  const humidity = current?.relative_humidity_2m;
  const windSpeed = current?.wind_speed_10m ?? daily?.wind_speed_10m_max?.[0];
  const uvIndex = current?.uv_index ?? daily?.uv_index_max?.[0];
  const rainNow = current?.precipitation ?? 0;
  const todayRain = daily?.precipitation_sum?.[0] ?? rainNow;
  const tomorrowRain = daily?.precipitation_sum?.[1] ?? 0;
  const totalWeeklyRain = daily?.precipitation_sum
    ? daily.precipitation_sum.reduce((sum, v) => sum + (v || 0), 0)
    : todayRain;
  const maxWeeklyRain = daily?.precipitation_sum ? Math.max(...daily.precipitation_sum) : todayRain;
  const et0Today = daily?.et0_fao_evapotranspiration?.[0];

  const currentCode = current?.weather_code;
  const next24hCodes = hourly?.weather_code ? hourly.weather_code.slice(0, 24) : [];

  // 1. Thunderstorm & Lightning Hazard (WMO 95, 96, 99)
  const hasThunderNow = [95, 96, 99].includes(currentCode);
  const hasThunderSoon = next24hCodes.some((c) => [95, 96, 99].includes(c));
  if (hasThunderNow || hasThunderSoon) {
    alerts.push({
      id: "thunderstorm-lightning",
      severity: "severe",
      color: "red",
      title: "Thunderstorm & Lightning Hazard",
      message: hasThunderNow
        ? "Active thunderstorm conditions detected in your area."
        : "Thunderstorm or hailstorm activity forecast within the next 24 hours.",
      action:
        "Stop open-field work immediately, stay away from isolated trees/metal poles, and disconnect electric irrigation pumps.",
    });
  }

  // 2. Extreme / High Heat & Apparent Heat Stress
  if (temp !== undefined && temp >= 42) {
    alerts.push({
      id: "extreme-heat",
      severity: "severe",
      color: "red",
      title: "Severe Heat Hazard",
      message: `Current temperature is ${temp}°C (dangerous heat wave).`,
      action: "Halt all outdoor farming and field labor. Provide abundant shaded water for livestock and crops.",
    });
  } else if (apparentTemp !== undefined && apparentTemp >= 41) {
    alerts.push({
      id: "apparent-heat-stress",
      severity: "high",
      color: "orange",
      title: "High Heat-Index Stress Alert",
      message: `Feels-like temperature is ${apparentTemp}°C due to combined heat and humidity.`,
      action: "High heatstroke risk for field workers and cattle. Schedule heavy work before 10 AM or after 5 PM.",
    });
  } else if ((temp !== undefined && temp >= 38) || (maxTemp !== undefined && maxTemp >= 38)) {
    alerts.push({
      id: "high-heat",
      severity: "high",
      color: "orange",
      title: "High Heat Risk",
      message: `Expected peak temperature reaches ${maxTemp ?? temp}°C.`,
      action: "Avoid peak-afternoon outdoor work (12 PM – 4 PM), stay hydrated, and pause foliar pesticide spraying.",
    });
  }

  // 3. Frost / Cold Wave Warning
  if ((minTemp !== undefined && minTemp <= 4) || (temp !== undefined && temp <= 4)) {
    alerts.push({
      id: "frost-cold-wave",
      severity: "high",
      color: "orange",
      title: "Frost & Cold Wave Warning",
      message: `Minimum temperature drops to ${minTemp ?? temp}°C — ground frost risk for tender crops.`,
      action: "Apply light evening irrigation or protective mulch/smoke cover for potato, mustard, and vegetable seedlings.",
    });
  }

  // 4. Dense Fog & Low Visibility Transport Advisory (WMO 45, 48)
  const hasFogNow = [45, 48].includes(currentCode);
  const hasMorningFog = next24hCodes.slice(4, 10).some((c) => [45, 48].includes(c));
  if (hasFogNow || hasMorningFog) {
    alerts.push({
      id: "dense-fog",
      severity: "moderate",
      color: "yellow",
      title: "Dense Fog & Visibility Advisory",
      message: hasFogNow
        ? "Foggy conditions are reducing visibility."
        : "Morning fog expected between 4 AM and 10 AM.",
      action: "Drive slowly during early Mandi transport; delay foliar spraying until morning dew evaporates.",
    });
  }

  // 5. Heavy Rainfall / Flood Risk
  if (todayRain >= 30 || tomorrowRain >= 30 || rainNow >= 15) {
    alerts.push({
      id: "severe-rain",
      severity: "severe",
      color: "red",
      title: "Torrential Rain & Inundation Warning",
      message: `Expected rainfall of ${Math.max(todayRain, tomorrowRain)} mm with immediate flash flood potential.`,
      action: "Clear blocked field drainage paths immediately. Suspend all tractor and harvesting operations.",
    });
  } else if (todayRain >= 20 || tomorrowRain >= 20) {
    alerts.push({
      id: "heavy-rain",
      severity: "high",
      color: "orange",
      title: "Heavy Rainfall Risk",
      message: `Daily precipitation forecast exceeds ${Math.max(todayRain, tomorrowRain)} mm.`,
      action: "Avoid outdoor spraying and check drainage channels. Defer pesticide applications to prevent chemical runoff.",
    });
  } else if (maxWeeklyRain >= 25) {
    alerts.push({
      id: "moderate-rain",
      severity: "moderate",
      color: "yellow",
      title: "Significant Rain Approaching",
      message: `Up to ${maxWeeklyRain} mm rain projected later in the weekly forecast.`,
      action: "Plan field harvests before rainy days and protect exposed harvested grain.",
    });
  }

  // 6. Dry-Spell & High Evapotranspiration Stress
  if ((totalWeeklyRain < 2 && maxTemp !== undefined && maxTemp >= 35) || (et0Today !== undefined && et0Today >= 6)) {
    alerts.push({
      id: "dry-spell-et0",
      severity: "moderate",
      color: "yellow",
      title: "Dry-Spell & High Evaporation Stress",
      message:
        et0Today !== undefined && et0Today >= 6
          ? `High evapotranspiration rate (${et0Today.toFixed(1)} mm/day) with minimal rain.`
          : `Dry 7-day outlook (${totalWeeklyRain.toFixed(1)} mm rain) under warm ${maxTemp}°C conditions.`,
      action: "Switch to drip or early-morning/evening irrigation to minimize soil moisture loss.",
    });
  }

  // 7. Strong Wind Warning
  if (windSpeed !== undefined && windSpeed >= 60) {
    alerts.push({
      id: "severe-wind",
      severity: "severe",
      color: "red",
      title: "Damaging Gale Warning",
      message: `Wind gusts exceeding ${windSpeed} km/h. Structural and crop lodging hazard.`,
      action: "Stay indoors away from trees and power lines. Stake and support vulnerable tall crops.",
    });
  } else if (windSpeed !== undefined && windSpeed >= 40) {
    alerts.push({
      id: "strong-wind",
      severity: "high",
      color: "orange",
      title: "Strong Wind Warning",
      message: `Wind speed measured at ${windSpeed} km/h — strong drift hazard.`,
      action: "Secure loose objects and avoid open-field crop spraying to prevent drift and wastage.",
    });
  }

  // 8. High Humidity & Fungal Disease Risk
  if (humidity !== undefined && humidity >= 85 && (todayRain > 0 || tomorrowRain > 0 || rainNow > 0)) {
    alerts.push({
      id: "humidity-fungal",
      severity: "high",
      color: "orange",
      title: "High Humidity & Rain Risk",
      message: `Relative humidity at ${humidity}% with wet soil conditions.`,
      action: "Fungal and bacterial blight risk increases significantly for crops. Inspect leaf under-surfaces for mildew.",
    });
  } else if (humidity !== undefined && humidity >= 80) {
    alerts.push({
      id: "moderate-humidity",
      severity: "moderate",
      color: "yellow",
      title: "Elevated Humidity Advisory",
      message: `Relative humidity is elevated at ${humidity}%.`,
      action: "Ensure crop canopy ventilation and monitor grain storage for dampness.",
    });
  }

  // 9. Very High UV Index
  if (uvIndex !== undefined && uvIndex >= 8) {
    alerts.push({
      id: "high-uv",
      severity: "high",
      color: "orange",
      title: "Very High UV Index Warning",
      message: `Solar UV Index is ${uvIndex} (Very High).`,
      action: "Use broad-spectrum sunscreen, wear protective wide-brim hats, and seek shade during midday hours.",
    });
  } else if (uvIndex !== undefined && uvIndex >= 6) {
    alerts.push({
      id: "moderate-uv",
      severity: "moderate",
      color: "yellow",
      title: "Moderate UV Radiation",
      message: `Solar UV Index is ${uvIndex}.`,
      action: "Wear sunglasses and sunscreen if spending extended hours outdoors.",
    });
  }

  // 10. Air Quality Hazard (if AQI data present)
  const aqi = airQuality?.current?.us_aqi ?? airQuality?.current?.european_aqi;
  const pm25 = airQuality?.current?.pm2_5;
  if (aqi !== undefined && aqi > 200) {
    alerts.push({
      id: "severe-aqi",
      severity: "severe",
      color: "red",
      title: "Hazardous Air Quality Warning",
      message: `AQI index is ${aqi} with PM2.5 at ${pm25 ?? "N/A"} µg/m³.`,
      action: "Limit all outdoor physical activity. Sensitive individuals, children, and elderly must wear N95 masks.",
    });
  } else if (aqi !== undefined && aqi > 150) {
    alerts.push({
      id: "high-aqi",
      severity: "high",
      color: "orange",
      title: "Unhealthy Air Quality Advisory",
      message: `AQI index is ${aqi}.`,
      action: "Wear masks outdoors and avoid strenuous outdoor exercise.",
    });
  }

  // 11. Green fallback if no active hazard
  if (alerts.length === 0) {
    alerts.push({
      id: "all-clear",
      severity: "low",
      color: "green",
      title: "Optimal Weather Conditions",
      message: "No adverse meteorological alerts detected. Temperature, wind, and precipitation are within normal bounds.",
      action: "Safe for regular agro-operations, field spraying, irrigation scheduling, and outdoor activities.",
    });
  }

  return alerts;
}
