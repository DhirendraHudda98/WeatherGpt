import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import DisasterPanel from "../src/components/DisasterPanel.jsx";

vi.mock("../src/context/WeatherContext.jsx", () => ({
  useWeatherContext: () => ({
    t: (key) => {
      const map = {
        disasterDisclaimer: "Awareness only — NOT an official warning. Call 112 in an emergency.",
        nearCityLabel: "Near",
        regionMonitorLabel: "India & Indian Ocean Monitor",
        pastMinorLabel: "Past week and minor events",
        noNearbyDisasters: "No significant disaster alerts within range of this city.",
      };
      return map[key] || key;
    },
  }),
}));

const sampleCity = { name: "New Delhi", latitude: 28.6139, longitude: 77.209 };

describe("DisasterPanel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders loading skeleton while fetching", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<DisasterPanel city={sampleCity} />);
    expect(screen.getByLabelText("Loading disaster alerts")).toBeInTheDocument();
  });

  it("renders error state with Retry button when API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "Disaster feeds unavailable offline" }),
      }))
    );
    render(<DisasterPanel city={sampleCity} />);
    await waitFor(() => {
      expect(screen.getByText("Disaster feeds unavailable offline")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("renders empty nearby state and official links", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          events: [],
          nearby: [],
          summary: { total: 0, byType: {}, bySeverity: {} },
          sources: { usgs: { ok: true }, gdacs: { ok: true } },
          offline: false,
        }),
      }))
    );
    render(<DisasterPanel city={sampleCity} />);
    await waitFor(() => {
      expect(screen.getByText("No significant disaster alerts within range of this city.")).toBeInTheDocument();
    });
    expect(screen.getByText(/NOT an official warning/i)).toBeInTheDocument();
  });

  it("renders offline notice and populated nearby + region events", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          offline: true,
          last_updated: "2026-12-03T10:00:00Z",
          sources: { usgs: { ok: false }, gdacs: { ok: false } },
          summary: { total: 2, byType: { earthquake: 1, tsunami: 0, cyclone: 0, flood: 0, volcano: 0, drought: 0, wildfire: 0 } },
          nearby: [
            {
              id: "eq-1",
              type: "earthquake",
              severity: "high",
              title: "M6.1 Earthquake — Delhi NCR",
              message: "Magnitude 6.1 earthquake near Delhi.",
              action: "Drop, Cover and Hold On.",
              distanceKm: 42,
              ageHours: 1,
              source: "USGS",
            },
          ],
          events: [
            {
              id: "eq-1",
              type: "earthquake",
              severity: "high",
              title: "M6.1 Earthquake — Delhi NCR",
              message: "Magnitude 6.1 earthquake near Delhi.",
              action: "Drop, Cover and Hold On.",
              ageHours: 1,
              source: "USGS",
            },
            {
              id: "eq-minor",
              type: "earthquake",
              severity: "low",
              title: "M4.5 Earthquake — Assam",
              message: "Minor tremor.",
              ageHours: 5,
              source: "USGS",
              url: "https://earthquake.usgs.gov/",
            },
          ],
        }),
      }))
    );

    render(<DisasterPanel city={sampleCity} />);
    await waitFor(() => {
      expect(screen.getByText(/Offline Mode — showing cached disaster snapshot/i)).toBeInTheDocument();
    });
    expect(screen.getByText("Near New Delhi (1)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Past week and minor events/i }));
    expect(screen.getByText("M4.5 Earthquake — Assam")).toBeInTheDocument();
  });
});
