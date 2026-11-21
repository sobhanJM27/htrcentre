import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import type { HeatLossResult } from "@/utils/heatLoss";

const numberFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

export default function HeatLossSummary({
  result,
}: {
  result: HeatLossResult | null;
}) {
  return (
    <Card className="self-start border-primary/35 lg:sticky lg:top-24">
      <CardHeader className="border-b border-primary/20 bg-primary/10">
        <h2 className="text-xl font-semibold">Heat loss estimate</h2>
      </CardHeader>
      <CardContent className="grid gap-5 pt-5">
        <div role="status" aria-atomic="true">
          {result ? (
            <dl className="grid gap-4">
              <div>
                <dt className="text-muted-foreground">Current heat loss</dt>
                <dd className="break-words text-3xl font-bold tabular-nums">
                  {numberFormat.format(result.totalWatts)}{" "}
                  <span className="text-base font-medium">W</span>
                </dd>
              </div>
              <div className="border-t border-border pt-4">
                <dt className="text-muted-foreground">
                  Estimated annual heating energy
                </dt>
                <dd className="break-words text-2xl font-semibold tabular-nums">
                  {numberFormat.format(result.annualEnergy)}{" "}
                  <span className="text-sm font-medium">kWh/year</span>
                </dd>
              </div>
            </dl>
          ) : (
            <p className="leading-relaxed text-muted-foreground">
              Enter your measurements and select Calculate heat loss to see the
              estimate.
            </p>
          )}
        </div>
        {result && (
          <div className="grid gap-2">
            <h3 className="font-semibold">Room breakdown</h3>
            {result.rooms.map((room, index) => (
              <details
                key={index}
                className="rounded-lg border border-border px-3 py-2"
              >
                <summary className="cursor-pointer break-words">
                  {room.name}{" "}
                  <span className="text-muted-foreground">
                    · {numberFormat.format(room.totalWatts)} W
                  </span>
                </summary>
                <dl className="mt-2 grid gap-1.5 text-muted-foreground">
                  {[
                    { label: "Conduction", value: room.conduction },
                    { label: "Radiation", value: room.radiation },
                    { label: "Air leakage", value: room.infiltration },
                  ].map(({ label, value }) => (
                    <div
                      key={label}
                      className="flex flex-wrap justify-between gap-x-3"
                    >
                      <dt>{label}</dt>
                      <dd>{numberFormat.format(value)} W</dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))}
          </div>
        )}
        <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
          The model uses measured surface temperatures, room cooldown time and
          heating degree days. The annual figure estimates heat lost from the
          rooms before accounting for heating-system efficiency.
        </p>
      </CardContent>
    </Card>
  );
}
