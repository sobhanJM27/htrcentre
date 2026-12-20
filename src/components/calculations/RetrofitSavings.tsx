import type { RetrofitImpact } from "@/utils/retrofitImpact";
import { fieldClass, NumberField, panelClass } from "./HeatLossFields";
import { formatMoney, formatNumber, type SavingsSettings } from "./heatLossForm";

type EnergyComparison = { before: number; after: number; saved: number };

export default function RetrofitSavings({ impact, energy, annual, period, settings, onChange, moneySaved }: {
  impact: RetrofitImpact;
  energy: EnergyComparison;
  annual: boolean;
  period: boolean;
  settings: SavingsSettings;
  onChange: (settings: SavingsSettings) => void;
  moneySaved?: number;
}) {
  const format = formatNumber.format;
  const unit = annual ? "kWh/year" : "kWh";
  const percent = energy.before > 0 ? 100 * energy.saved / energy.before : 0;
  const rateValid = settings.rate.trim() !== "" && Number.isFinite(Number(settings.rate)) && Number(settings.rate) >= 0;
  const efficiencyValid = settings.efficiency.trim() !== "" && Number.isFinite(Number(settings.efficiency)) && Number(settings.efficiency) > 0;

  return (
    <section id="retrofit-savings" className={`${panelClass} grid scroll-mt-24 gap-5`} aria-label="Retrofit energy savings">
      <div>
        <h2 className="text-xl font-semibold">Energy consumption & savings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Compare your current heating demand with the selected retrofit plan.</p>
      </div>
      {!impact.count && <p className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">Select a product option above to see your estimated savings.</p>}
      <div className="grid gap-4 rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-semibold">{annual ? "Annual heating energy" : "Heating energy for the selected period"}</h3>
        {[
          { label: "Before retrofit", value: energy.before, color: "bg-[#6154db]" },
          { label: "After retrofit", value: energy.after, color: "bg-[#27835d]" },
        ].map(bar => (
          <div key={bar.label} className="grid gap-2">
            <div className="flex flex-wrap justify-between gap-2 text-sm"><span>{bar.label}</span><strong className="tabular-nums">{format(bar.value)} {unit}</strong></div>
            <div className="h-5 overflow-hidden rounded-md bg-muted" aria-hidden="true"><div className={`h-full rounded-md ${bar.color} transition-[width] duration-300`} style={{ width: `${energy.before > 0 ? 100 * bar.value / energy.before : 0}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[#27835d]/30 bg-[#27835d]/5 p-4">
          <p className="text-sm text-muted-foreground">{annual ? "Annual heating energy saved" : "Heating energy saved in period"}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#237b57] dark:text-primary" aria-live="polite">{format(energy.saved)} <span className="text-sm">{unit}</span></p>
          <p className="mt-1 text-sm text-muted-foreground">{format(percent)}% less heating energy</p>
        </div>
        <div className="rounded-lg border border-[#27835d]/30 bg-[#27835d]/5 p-4">
          <p className="text-sm text-muted-foreground">{annual ? "Estimated annual bill savings" : "Estimated bill savings in period"}</p>
          <p className="mt-1 break-words text-2xl font-bold tabular-nums text-[#237b57] dark:text-primary" aria-live="polite">{moneySaved === undefined ? "—" : formatMoney(moneySaved, settings.currency)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{impact.count} selected {impact.count === 1 ? "retrofit" : "retrofits"}</p>
        </div>
      </div>
      <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
        <NumberField label="Energy tariff" unit="/ kWh" min={0} required={false} value={settings.rate} placeholder="e.g. 0.28" onChange={event => onChange({ ...settings, rate: event.target.value })} help="Example rate 0.28. Enter your actual energy bill rate." />
        <label className="grid content-start gap-2 text-sm font-medium">Currency
          <select className={fieldClass} value={settings.currency} onChange={event => onChange({ ...settings, currency: event.target.value })}>
            <option value="GBP">GBP (£)</option><option value="EUR">EUR (€)</option><option value="USD">USD ($)</option>
          </select>
        </label>
        <NumberField label="Heating efficiency / COP" min={0.01} required={false} value={settings.efficiency} placeholder="e.g. 1" onChange={event => onChange({ ...settings, efficiency: event.target.value })} help="Heat delivered per kWh bought (1 for direct electric heating, 0.9 for 90% efficiency)." />
        {period && <NumberField label="Annual heating degree days" unit="°C·day" min={0} required={false} value={settings.annualDegreeDays} placeholder="e.g. 2300" onChange={event => onChange({ ...settings, annualDegreeDays: event.target.value })} help="Enter an annual total to calculate yearly savings from your period measurements." />}
      </div>
      {(!rateValid || !efficiencyValid) && <p role="status" className="text-sm text-muted-foreground">Enter a valid tariff and positive heating efficiency to estimate bill savings.</p>}
      {period && !annual && <p className="text-sm text-muted-foreground">Annual savings require annual heating degree days. The current comparison uses your selected heating period.</p>}
      <p className="text-xs leading-relaxed text-muted-foreground">Bill savings are estimated from heat saved, heating-system efficiency and the energy tariff. Product cost is separate: {format(impact.materialCost)} in catalogue currency.</p>
    </section>
  );
}
