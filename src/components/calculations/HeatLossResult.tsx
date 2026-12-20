import { useState } from "react";
import Button from "@/components/ui/Button";
import type { HeatLossResult, SurfaceKind } from "@/utils/heatLoss";
import { actionClass, panelClass } from "./HeatLossFields";
import { defaultSavingsSettings, formatMoney, formatNumber, surfaceLabels, type RoomInput } from "./heatLossForm";
import type { HeatingPeriod } from "./HeatLossSetup";
import RetrofitRecommendations from "./RetrofitRecommendations";
import { calculateRetrofitImpact, heatingEnergyComparison, type RetrofitSelections } from "@/utils/retrofitImpact";
import type { RetrofitOption } from "@/utils/retrofit";
import RetrofitSavings from "./RetrofitSavings";

const paths = [
  { kind: "wall", label: "Walls", color: "#6154db" },
  { kind: "window", label: "Windows", color: "#168bb8" },
  { kind: "ceiling", label: "Ceilings / roofs", color: "#e14b65" },
  { kind: "floor", label: "Floors", color: "#259771" },
  { kind: "door", label: "Doors", color: "#ca802b" },
] satisfies Array<{ kind: SurfaceKind; label: string; color: string }>;

const formatDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

type HeatLossPart = { label: string; color: string; before: number; after: number };

function HeatLossDonut({ parts, stage }: { parts: HeatLossPart[]; stage: "before" | "after" }) {
  const total = parts.reduce((sum, part) => sum + part[stage], 0);
  let start = 0;
  const segments: string[] = [];
  for (const part of parts) {
    if (part[stage] <= 0) continue;
    const end = start + part[stage] / total * 100;
    segments.push(`${part.color} ${start}% ${end}%`);
    start = end;
  }
  return (
    <div className="grid justify-items-center gap-2">
      <h3 className="text-sm font-semibold">{stage === "before" ? "Before retrofit" : "After retrofit"}</h3>
      <div className="grid aspect-square w-40 place-items-center rounded-full bg-muted sm:w-44" style={segments.length ? { backgroundImage: `conic-gradient(${segments.join(", ")})` } : undefined}>
        <div className="grid size-28 place-items-center rounded-full bg-card text-center text-sm font-medium text-muted-foreground sm:size-32">
          <span><strong className="block text-lg text-card-foreground tabular-nums">{formatNumber.format(total)} W</strong>Total loss</span>
        </div>
      </div>
    </div>
  );
}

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
  const [selections, setSelections] = useState<RetrofitSelections>({});
  const [savingsSettings, setSavingsSettings] = useState(defaultSavingsSettings);
  const impact = calculateRetrofitImpact(result, rooms, selections);
  const annualDegreeDays = Number(savingsSettings.annualDegreeDays);
  const hasAnnualDegreeDays = savingsSettings.annualDegreeDays.trim() !== "" && Number.isFinite(annualDegreeDays) && annualDegreeDays >= 0;
  const annual = !period || hasAnnualDegreeDays;
  const comparison = heatingEnergyComparison(impact, period && hasAnnualDegreeDays ? annualDegreeDays : result.heatingDegreeDays);
  const rate = Number(savingsSettings.rate);
  const efficiency = Number(savingsSettings.efficiency);
  const money = comparison.saved / efficiency * rate;
  const moneySaved = savingsSettings.rate.trim() !== "" && rate >= 0 && efficiency > 0 && Number.isFinite(rate) && Number.isFinite(efficiency) && Number.isFinite(money) ? money : undefined;
  const reduction = impact.beforeWatts > 0 ? 100 * impact.wattsSaved / impact.beforeWatts : 0;
  const canShare = typeof navigator.share === "function";
  const energyLabel = period ? "Heating energy for this period" : "Estimated annual heating energy";
  const energyUnit = period ? "kWh" : "kWh/year";
  const parts: HeatLossPart[] = [
    ...paths.map(({ kind, label, color }) => {
      const before = result.rooms.reduce((total, room) => total + room.surfaceWatts[kind], 0);
      return { label, color, before, after: Math.max(0, before - impact.savedByKind[kind]) };
    }),
    {
      label: "Air leakage",
      color: "#9b55b9",
      before: result.rooms.reduce((total, room) => total + room.infiltration, 0),
      after: result.rooms.reduce((total, room) => total + room.infiltration, 0),
    },
  ].filter((part) => part.before > 0);
  const maxRoomEnergy = Math.max(...result.rooms.map((room) => room.annualEnergy));
  const periodLabel = period ? formatDate.formatRange(new Date(period.start), new Date(period.end)) : undefined;

  function selectRetrofit(componentId: string, option: RetrofitOption | undefined) {
    setSelections(current => {
      const next = { ...current };
      if (option) next[componentId] = option;
      else delete next[componentId];
      return next;
    });
  }

  async function share() {
    const text = [
      "HTRC heat loss estimate",
      `Current heat loss: ${formatNumber.format(result.totalWatts)} W`,
      `${energyLabel}: ${formatNumber.format(result.annualEnergy)} ${energyUnit}`,
      ...(periodLabel ? [periodLabel] : []),
      "",
      ...result.rooms.map((room) => `${room.name}: ${formatNumber.format(room.totalWatts)} W · ${formatNumber.format(room.annualEnergy)} ${energyUnit}`),
      ...(impact.count ? [
        "",
        `Selected retrofits: ${impact.count}`,
        `Heat loss after retrofit: ${formatNumber.format(impact.afterWatts)} W`,
        `Heat loss saved: ${formatNumber.format(impact.wattsSaved)} W (${formatNumber.format(reduction)}%)`,
        `${annual ? "Annual heating energy saved" : "Heating energy saved in period"}: ${formatNumber.format(comparison.saved)} ${annual ? "kWh/year" : "kWh"}`,
        ...(moneySaved === undefined ? [] : [`Estimated ${annual ? "annual" : "period"} bill savings: ${formatMoney(moneySaved, savingsSettings.currency)}`]),
      ] : []),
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
          <div className="mt-4 grid gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <HeatLossDonut parts={parts} stage="before" />
              <HeatLossDonut parts={parts} stage="after" />
            </div>
            <div className="rounded-lg border border-[#27835d]/30 bg-[#27835d]/5 p-3 text-center" aria-live="polite">
              <p className="text-sm text-muted-foreground">Estimated reduction in total heat loss</p>
              <p className="text-xl font-semibold text-[#237b57] dark:text-primary tabular-nums">{formatNumber.format(impact.wattsSaved)} W · {formatNumber.format(reduction)}%</p>
            </div>
            <table className="w-full text-sm">
              <thead className="text-muted-foreground"><tr><th scope="col" className="py-2 text-start font-medium">Source</th><th scope="col" className="py-2 text-end font-medium">Before (W)</th><th scope="col" className="py-2 text-end font-medium">After (W)</th></tr></thead>
              <tbody>{parts.map(({ label, color, before, after }) => (
                <tr key={label} className="border-t border-border">
                  <th scope="row" className="py-2 text-start font-normal"><span className="inline-flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />{label}</span></th>
                  <td className="py-2 text-end tabular-nums">{formatNumber.format(before)}</td>
                  <td className="py-2 text-end tabular-nums">{formatNumber.format(after)}</td>
                </tr>
              ))}</tbody>
            </table>
            <p className="text-xs text-muted-foreground">Retrofit estimates update conduction using the selected products’ R-values. Measured radiation and air leakage are held constant.</p>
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
      <RetrofitRecommendations result={result} rooms={rooms} selections={selections} onSelect={selectRetrofit} />
      <RetrofitSavings impact={impact} energy={comparison} annual={annual} period={Boolean(period)} settings={savingsSettings} onChange={setSavingsSettings} moneySaved={moneySaved} />
      <Button type="button" className={actionClass} onClick={() => void share()}>{canShare ? "Share results" : "Copy results"}</Button>
      {shareMessage && <p role="status" className="text-sm text-muted-foreground">{shareMessage}</p>}
    </div>
  );
}
