import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import AlertCard from "../src/components/AlertCard.jsx";
import DisasterPanel from "../src/components/DisasterPanel.jsx";

vi.mock("../src/context/WeatherContext.jsx", () => ({
  useWeatherContext: () => ({
    language: "en",
    t: (k) => (k === "listenBtn" ? "Listen" : k),
  }),
}));

describe("AlertCard & DisasterPanel UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders AlertCard with severity badge, message, action, and Listen button", () => {
    render(
      <AlertCard
        alert={{
          title: "Heavy Rainfall",
          severity: "high",
          message: "35 mm expected today.",
          action: "Delay foliar spraying.",
        }}
      />
    );
    expect(screen.getByText("Heavy Rainfall")).toBeInTheDocument();
    expect(screen.getByText("high")).toBeInTheDocument();
    expect(screen.getByText("Delay foliar spraying.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /listen/i })).toBeInTheDocument();
  });

  it("renders DisasterPanel with Dial 112, flood card, Local tab, Affects your area badge, and +more districts", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        nearby: [
          {
            id: "ndma-1",
            source: "NDMA SACHET",
            type: "india-official",
            hazardType: "rain",
            severity: "high",
            title: "Thunderstorm Warning",
            message: "Severe thunderstorm with gusty winds expected over central Punjab.",
            districts: ["Kapurthala", "Jalandhar", "Ludhiana", "Amritsar"],
            distanceKm: 25,
            affectsUserArea: true,
            time: new Date().toISOString(),
            url: "https://sachet.ndma.gov.in/",
          },
        ],
        indiaAlerts: [],
        worldwide: [],
        flood: {
          available: true,
          todayDischarge: 120,
          maxDischarge: 640,
          severity: "moderate",
          summary: "Moderate river discharge (640 m³/s peak).",
          daily: [
            { date: "2026-12-03", discharge: 120 },
            { date: "2026-12-04", discharge: 640 },
          ],
        },
        sources: { usgs: { ok: true }, ndma: { ok: true }, flood: { ok: true } },
        disclaimer: "Automated awareness only.",
        last_updated: new Date().toISOString(),
      }),
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <DisasterPanel city={{ name: "Phagwara", latitude: 31.25, longitude: 75.7, admin1: "Punjab" }} />
      </QueryClientProvider>
    );

    expect(screen.getByRole("link", { name: /dial 112/i })).toHaveAttribute("href", "tel:112");

    await waitFor(() => {
      expect(screen.getByText("Thunderstorm Warning")).toBeInTheDocument();
    });

    expect(screen.getByText("Affects your area")).toBeInTheDocument();
    expect(screen.getByText(/River Discharge & Flood Status/i)).toBeInTheDocument();

    const moreBtn = screen.getByText("+1 more");
    fireEvent.click(moreBtn);
    expect(screen.getByText("Amritsar")).toBeInTheDocument();

    // Clicking the card opens the Disaster Detail Modal with full description
    fireEvent.click(screen.getByText("Thunderstorm Warning"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Severe thunderstorm with gusty winds/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /close disaster details/i }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
