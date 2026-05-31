export const SENSOR_TYPES = [
    "Temperature",
    "CO2",
    "Occupancy",
    "Humidity",
    "Energy",
] as const;

export type SensorType = (typeof SENSOR_TYPES)[number];

export type Sensor = {
    id: string;
    buildingId: string;
    elementGuid: string | null;
    elementLocalId: number;
    type: string;
    name: string;
    targetName: string | null;
    lastValue: number | null;
    lastReadingAt: string | null;
    createdAt: string;
};

// Clamp helper.
function clamp(v: number, min: number, max: number) {
    return Math.max(min, Math.min(max, v));
}

// Produce the next plausible value for a sensor type, drifting from its previous value.
export function nextValue(type: string, prev: number | null): number {
    const r = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
    switch (type) {
        case "Temperature":
            return Math.round(clamp((prev ?? 21) + r(-0.5, 0.5), 16, 30) * 10) / 10;
        case "CO2":
            return Math.round(clamp((prev ?? 600) + r(-50, 50), 350, 1500));
        case "Occupancy":
            // 80% chance to stay, else flip.
            return Math.random() < 0.8 ? (prev ?? 0) : (prev ? 0 : 1);
        case "Humidity":
            return Math.round(clamp((prev ?? 45) + r(-2, 2), 20, 80));
        case "Energy":
            return Math.round(clamp((prev ?? 2) + r(-0.3, 0.3), 0, 10) * 10) / 10;
        default:
            return Math.round(r(0, 100));
    }
}

// Format a reading for display, with units per type.
export function formatReading(type: string, value: number | null): string {
    if (value == null) return "—";
    switch (type) {
        case "Temperature":
            return `${value.toFixed(1)} °C`;
        case "CO2":
            return `${Math.round(value)} ppm`;
        case "Occupancy":
            return value >= 0.5 ? "Occupied" : "Empty";
        case "Humidity":
            return `${Math.round(value)} %`;
        case "Energy":
            return `${value.toFixed(1)} kW`;
        default:
            return String(value);
    }
}

// Map a temperature (°C) to a blue→red color across the 16–30°C range.
// Below 16 clamps to blue; above 30 clamps to red.
export function temperatureToColor(celsius: number): { r: number; g: number; b: number } {
  const min = 16;
  const max = 30;
  const t = Math.max(0, Math.min(1, (celsius - min) / (max - min)));
  // Blue (0,0,1) → Red (1,0,0), interpolated through the red/blue channels.
  return { r: t, g: 0, b: 1 - t };
}