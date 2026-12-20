import type { RoomInput } from "@/components/calculations/heatLossForm";
import type { HeatLossResult, SurfaceKind } from "./heatLoss";
import type { RetrofitOption } from "./retrofit";

export type RetrofitSelections = Record<string, RetrofitOption>;

export function calculateRetrofitImpact(result: HeatLossResult, rooms: RoomInput[], selections: RetrofitSelections) {
  const savedByKind: Record<SurfaceKind, number> = { wall: 0, ceiling: 0, floor: 0, window: 0, door: 0 };
  let savedWattsPerDegree = 0;
  let materialCost = 0;
  let count = 0;

  rooms.forEach((room, roomIndex) => {
    room.components.forEach((component, componentIndex) => {
      const option = selections[component.id];
      if (!option) return;
      const measurement = result.rooms[roomIndex].componentResults[componentIndex];
      const after = measurement.area * measurement.deltaT / option.rNew;
      const saved = Math.max(0, measurement.conductionWatts - after);
      savedByKind[component.surface.kind] += saved;
      savedWattsPerDegree += saved / measurement.deltaT;
      materialCost += option.totalCost;
      count++;
    });
  });

  const wattsSaved = Object.values(savedByKind).reduce((sum, watts) => sum + watts, 0);
  const beforeWattsPerDegree = result.rooms.reduce((sum, room) => sum + room.wattsPerDegree, 0);

  return {
    count,
    materialCost,
    savedByKind,
    wattsSaved,
    beforeWatts: result.totalWatts,
    afterWatts: Math.max(0, result.totalWatts - wattsSaved),
    beforeWattsPerDegree,
    afterWattsPerDegree: Math.max(0, beforeWattsPerDegree - savedWattsPerDegree),
  };
}

export type RetrofitImpact = ReturnType<typeof calculateRetrofitImpact>;

export function heatingEnergyComparison(impact: RetrofitImpact, degreeDays: number) {
  const before = impact.beforeWattsPerDegree * degreeDays * 24 / 1000;
  const after = impact.afterWattsPerDegree * degreeDays * 24 / 1000;
  return { before, after, saved: Math.max(0, before - after) };
}
