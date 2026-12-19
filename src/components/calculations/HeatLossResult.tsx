import { useState } from "react";
import Button from "@/components/ui/Button";
import type { HeatLossResult, SurfaceKind } from "@/utils/heatLoss";
import { actionClass, panelClass } from "./HeatLossFields";
import { formatNumber, surfaceLabels, type RoomInput } from "./heatLossForm";
import type { HeatingPeriod } from "./HeatLossSetup";
import RetrofitRecommendations from "./RetrofitRecommendations";

const paths = [
  { kind: "wall", label: "Walls", color: "#6154db" },
  { kind: "window", label: "Windows", color: "#168bb8" },
  { kind: "ceiling", label: "Ceilings / roofs", color: "#e14b65" },
  { kind: "floor", label: "Floors", color: "#259771" },
  { kind: "door", label: "Doors", color: "#ca802b" },
] satisfies Array<{ kind: SurfaceKind; label: string; color: string }>;

const formatDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default function HeatLossSummary({
  result,
  rooms,
  period,
}: {
  result: HeatLossResult;
  rooms: RoomInput[];
  period?: HeatingPeriod;
}) {
  const [shareMessage, setShareMessage] = useState("");
  const canShare = typeof navigator.share === "function";
  const energyLabel = period ? "Heating energy for this period" : "Estimated annual heating energy";
  const energyUnit = period ? "kWh" : "kWh/year";
  const parts = [
    ...paths.map(({ kind, label, color }) => ({
      label,
      color,
      watts: result.rooms.reduce((total, room) => total + room.surfaceWatts[kind], 0),
    })),
    {
      label: "Air leakage",
      color: "#9b55b9",
      watts: result.rooms.reduce((total, room) => total + room.infiltration, 0),
    },
  ].filter((part) => part.watts > 0);
  const chartTotal = parts.reduce((total, part) => total + part.watts, 0);
  let start = 0;
  const chartSegments = parts.map(({ color, watts }) => {
    const end = start + (watts / chartTotal) * 100;
    const segment = `${color} ${start}% ${end}%`;
    start = end;
    return segment;
  });
  const maxRoomEnergy = Math.max(...result.rooms.map((room) => room.annualEnergy));
  const periodLabel = period ? formatDate.formatRange(new Date(period.start), new Date(period.end)) : undefined;

  async function share() {
    const text = [
      "HTRC heat loss estimate",
      `Current heat loss: ${formatNumber.format(result.totalWatts)} W`,
      `${energyLabel}: ${formatNumber.format(result.annualEnergy)} ${energyUnit}`,
      ...(periodLabel ? [periodLabel] : []),
      "",
      ...result.rooms.map((room) => `${room.name}: ${formatNumber.format(room.totalWatts)} W · ${formatNumber.format(room.annualEnergy)} ${energyUnit}`),
    ].join("\n");

    setShareMessage("");
    try {
      if (canShare) {
        await navigator.share({ title: "HTRC heat loss estimate", text });
      } else {
        await navigator.clipboard.writeText(text);
        setShareMessage("Results copied.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareMessage("Could not share the results from this browser.");
    }
  }

  return (
    <div className="grid gap-5">
      <section className={`${panelClass} grid gap-4 sm:grid-cols-2`} aria-label="Building totals">
        <div>
          <h2 className="text-sm font-medium text-muted-foreground">Current heat loss</h2>
          <p className="mt-1 break-words text-3xl font-bold tabular-nums text-card-foreground">
            {formatNumber.format(result.totalWatts)} <span className="text-base">W</span>
          </p>
        </div>
        <div>
          <h2 className="text-sm font-medium text-muted-foreground">{energyLabel}</h2>
          <p className="mt-1 break-words text-3xl font-bold tabular-nums text-card-foreground">
            {formatNumber.format(result.annualEnergy)} <span className="text-base">{energyUnit}</span>
          </p>
          {periodLabel && <p className="mt-1 text-sm text-muted-foreground">{periodLabel}</p>}
        </div>
      </section>

      <section className={panelClass}>
        <h2 className="text-xl font-semibold">Heat loss analysis</h2>
        {parts.length ? (
          <div className="mt-4 grid items-center gap-6 sm:grid-cols-[11rem_1fr]">
            <div
              aria-hidden="true"
              className="grid aspect-square w-44 place-items-center justify-self-center rounded-full"
              style={{ backgroundImage: `conic-gradient(${chartSegments.join(", ")})` }}
            >
              <div className="grid size-32 place-items-center rounded-full bg-card text-center text-sm font-medium text-muted-foreground">
                <span><strong className="block text-lg text-card-foreground">{formatNumber.format(result.totalWatts)} W</strong>Total loss</span>
              </div>
            </div>
            <dl className="grid gap-2 text-sm">
              {parts.map(({ label, color, watts }) => (
                <div key={label} className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                    {label}
                  </dt>
                  <dd className="text-end font-medium tabular-nums">{formatNumber.format(watts)} W</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No heat loss was estimated from these measurements.</p>
        )}
      </section>

      <section className={`${panelClass} grid gap-4`}>
        <h2 className="text-xl font-semibold">Room-by-room analysis</h2>
        {result.rooms.map((room, index) => (
          <article key={rooms[index].id} className="grid gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="min-w-0 break-words font-semibold">{room.name}</h3>
              <p className="text-sm font-semibold tabular-nums text-[#237b57] dark:text-primary">{formatNumber.format(room.annualEnergy)} {energyUnit}</p>
            </div>
            {maxRoomEnergy > 0 && (
              <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-[#27835d] dark:bg-primary" style={{ width: `${(room.annualEnergy / maxRoomEnergy) * 100}%` }} />
              </div>
            )}
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                { label: "Current loss", value: room.totalWatts },
                { label: "Conduction", value: room.conduction },
                { label: "Radiation", value: room.radiation },
                { label: "Air leakage", value: room.infiltration },
              ].map(({ label, value }) => (
                <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-medium tabular-nums">{formatNumber.format(value)} W</dd></div>
              ))}
            </dl>
            <details className="border-t border-border pt-3">
              <summary className="cursor-pointer text-sm font-medium">Measured components</summary>
              <dl className="mt-3 grid gap-2 text-sm">
                {rooms[index].components.map(({ id, name, surface }) => (
                  <div key={id} className="flex flex-wrap justify-between gap-x-3">
                    <dt className="min-w-0 break-words">{name} <span className="text-muted-foreground">· {surfaceLabels[surface.kind]}</span></dt>
                    <dd className="tabular-nums text-muted-foreground">{formatNumber.format(surface.area)} m²</dd>
                  </div>
                ))}
              </dl>
            </details>
          </article>
        ))}
      </section>
      <p className="text-sm leading-relaxed text-muted-foreground">
        The energy estimate describes heat lost from the measured rooms before accounting for heating-system efficiency.
      </p>
      <RetrofitRecommendations result={result} rooms={rooms} />
      <Button type="button" className={actionClass} onClick={() => void share()}>{canShare ? "Share results" : "Copy results"}</Button>
      {shareMessage && <p role="status" className="text-sm text-muted-foreground">{shareMessage}</p>}
    </div>
  );
}
