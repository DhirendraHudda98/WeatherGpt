/**
 * Rule-based alert engine.
 * Receives current Open-Meteo data + latest sensor reading and returns
 * an array of alert objects: { severity, title, message, action }
 * severity: "low" | "medium" | "high" | "severe"
 */
export function generateAlerts({ current, daily, sensor }) {
  const alerts = [];

  const temp = current?.temperature_2m ?? sensor?.temperature;
  const humidity = current?.relative_humidity_2m ?? sensor?.humidity;
  const windSpeed = current?.wind_speed_10m;
  const pressure = sensor?.pressure;
  const sensorRain = sensor?.rain_mm ?? 0;
  const forecastRain = daily?.precipitation_sum?.[0] ?? 0;
  const forecastRainMax = daily?.precipitation_sum
    ? Math.max(...daily.precipitation_sum)
    : 0;

  // Heat alert
  if (temp !== undefined && temp >= 42) {
    alerts.push({
      severity: "severe",
      title: "Extreme Heat Warning",
      message: `Temperature is ${temp}°C — dangerously high.`,
      action: "Avoid all outdoor activity between 11 AM and 5 PM. Keep livestock shaded and hydrated.",
    });
  } else if (temp !== undefined && temp >= 38) {
    alerts.push({
      severity: "high",
      title: "High Heat Alert",
      message: `Temperature is ${temp}°C — above safe outdoor work threshold.`,
      action: "Avoid peak-afternoon outdoor work. Stay hydrated. Do not spray pesticides.",
    });
  }

  // Heavy rainfall
  if (forecastRain >= 20 || sensorRain >= 10) {
    alerts.push({
      severity: sensorRain >= 10 ? "high" : "medium",
      title: "Heavy Rainfall Risk",
      message: `Forecast: ${forecastRain} mm. Sensor recorded: ${sensorRain} mm today.`,
      action: "Avoid outdoor spraying. Check field drainage. Secure loose objects.",
    });
  } else if (forecastRainMax >= 30) {
    alerts.push({
      severity: "high",
      title: "Very Heavy Rainfall Forecast",
      message: `Up to ${forecastRainMax} mm expected this week.`,
      action: "Prepare drainage. Avoid sowing or transplanting. Monitor flood-prone areas.",
    });
  }

  // Wind alert
  if (windSpeed !== undefined && windSpeed >= 60) {
    alerts.push({
      severity: "severe",
      title: "Severe Wind Warning",
      message: `Wind speed: ${windSpeed} km/h.`,
      action: "Do not venture outdoors. Secure all structures. Avoid driving.",
    });
  } else if (windSpeed !== undefined && windSpeed >= 40) {
    alerts.push({
      severity: "high",
      title: "Strong Wind Warning",
      message: `Wind speed: ${windSpeed} km/h — unsafe for spraying.`,
      action: "Secure loose objects and avoid open-field crop spraying.",
    });
  }

  // High humidity + rain
  if (humidity !== undefined && humidity >= 85 && forecastRain > 0) {
    alerts.push({
      severity: "medium",
      title: "High Humidity & Rain Risk",
      message: `Humidity is ${humidity}% with rain forecast.`,
      action: "Fungal disease risk elevated. Avoid applying fungicides before rain. Ensure good crop canopy airflow.",
    });
  }

  // Pressure drop
  if (pressure !== undefined && pressure < 1000) {
    alerts.push({
      severity: "medium",
      title: "Low Atmospheric Pressure",
      message: `Pressure reading: ${pressure} hPa — weather deterioration likely.`,
      action: "Weather may worsen soon. Postpone outdoor activities and check forecasts frequently.",
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      severity: "low",
      title: "No Active Alerts",
      message: "Current conditions appear safe.",
      action: "Normal outdoor activities are fine. Continue to monitor forecasts.",
    });
  }

  return alerts;
}
