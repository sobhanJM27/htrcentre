import { v4 as uuidv4 } from "uuid";
import type { SealLevel, SurfaceKind, ThermalSurface } from "@/utils/heatLoss";

export type TemperatureUnit = "C" | "F";

export const surfaceLabels: Record<SurfaceKind, string> = {
  wall: "Wall",
  ceiling: "Ceiling / roof",
  floor: "Floor",
  window: "Window",
  door: "Door",
};

export const sealLabels: Record<SealLevel, string> = {
  unsealed: "Unsealed",
  moderate: "Moderately sealed",
  sealed: "Well sealed",
};

export type ComponentInput = {
  id: string;
  name: string;
  surface: ThermalSurface;
  dimensions?: { width: number; height: number };
  insideReadings?: number[];
  outsideReadings?: number[];
};

export type RoomDetails = {
  width: number;
  length: number;
  height: number;
  temperature: number;
  coolingMinutes: number;
};

export type RoomInput = {
  id: string;
  name: string;
  details?: RoomDetails;
  components: ComponentInput[];
};

export const maxRooms = 50;

export function newRoom(index: number): RoomInput {
  return { id: uuidv4(), name: `Room ${index + 1}`, components: [] };
}

export function toCelsius(value: number, unit: TemperatureUnit) {
  return unit === "F" ? ((value - 32) * 5) / 9 : value;
}

export function fromCelsius(value: number, unit: TemperatureUnit) {
  return unit === "F" ? (value * 9) / 5 + 32 : value;
}

export function displayTemperature(value: number, unit: TemperatureUnit) {
  return Number(fromCelsius(value, unit).toFixed(6));
}

export const formatNumber = new Intl.NumberFormat("en", {
  maximumFractionDigits: 2,
});

export type SavingsSettings = {
  rate: string;
  currency: string;
  efficiency: string;
  annualDegreeDays: string;
};

export const defaultSavingsSettings: SavingsSettings = {
  rate: "0.28",
  currency: "GBP",
  efficiency: "1",
  annualDegreeDays: "",
};

export function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(value);
}
