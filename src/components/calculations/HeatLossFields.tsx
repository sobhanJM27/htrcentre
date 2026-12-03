import { useId, type ComponentProps } from "react";

export const fieldClass =
  "h-12 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-base text-card-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring";

export const panelClass =
  "min-w-0 rounded-xl border border-border bg-muted/40 p-4 sm:p-6";

export const actionClass =
  "h-12 w-full bg-none bg-[#237b57] text-white hover:bg-[#196347] before:hidden disabled:cursor-not-allowed disabled:opacity-55";

type Props = Omit<ComponentProps<"input">, "className" | "type"> & {
  label: string;
  unit?: string;
  help?: string;
};

export function NumberField({ label, unit, help, ...props }: Props) {
  const helpId = useId();

  return (
    <label className="grid min-w-0 content-start gap-2 text-sm font-medium">
      {label}
      <span className="relative block">
        <input
          className={unit ? `${fieldClass} pe-20` : fieldClass}
          type="number"
          inputMode="decimal"
          step="any"
          required
          aria-describedby={help ? helpId : undefined}
          {...props}
        />
        {unit && (
          <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">
            {unit}
          </span>
        )}
      </span>
      {help && <span id={helpId} className="font-normal leading-relaxed text-muted-foreground">{help}</span>}
    </label>
  );
}

export function CalculatedField({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  const id = useId();

  return (
    <div className="grid gap-2 text-sm">
      <span id={id} className="font-medium">{label}</span>
      <output
        aria-labelledby={id}
        aria-live="off"
        className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted px-3 text-base tabular-nums text-muted-foreground"
      >
        {value || "—"}
        <span className="text-xs">{unit}</span>
      </output>
    </div>
  );
}
