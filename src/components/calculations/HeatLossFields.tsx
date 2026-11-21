import Button from "@/components/ui/Button";
import {
  isOpening,
  type SealLevel,
  type SurfaceKind,
  type ThermalSurface,
} from "@/utils/heatLoss";

export const fieldClass =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-card-foreground focus-visible:outline-2 focus-visible:outline-ring";

const surfaceLabels: Record<SurfaceKind, string> = {
  wall: "Exterior wall",
  ceiling: "Ceiling / roof",
  floor: "Floor",
  window: "Window",
  door: "Exterior door",
};

const sealLabels: Record<SealLevel, string> = {
  unsealed: "Unsealed",
  moderate: "Moderately sealed",
  sealed: "Well sealed",
};

export type SurfaceFields = {
  id: string;
  kind: SurfaceKind;
  boundary: ThermalSurface["boundary"];
  defaults?: ThermalSurface;
};

type NumberFieldProps = {
  name: string;
  label: string;
  unit: string;
  min: number;
  defaultValue?: number;
};

export function NumberField({
  name,
  label,
  unit,
  min,
  defaultValue,
}: NumberFieldProps) {
  return (
    <label className="grid content-start gap-1.5 text-sm font-medium">
      {label}
      <span className="relative block">
        <input
          className={`${fieldClass} pe-18`}
          type="number"
          name={name}
          aria-label={`${label} (${unit})`}
          min={min}
          step="any"
          required
          defaultValue={defaultValue}
        />
        <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">
          {unit}
        </span>
      </span>
    </label>
  );
}

type SurfaceEditorProps = {
  surface: SurfaceFields;
  index: number;
  onChange: (surface: SurfaceFields) => void;
  onRemove?: () => void;
};

export function SurfaceEditor({
  surface,
  index,
  onChange,
  onRemove,
}: SurfaceEditorProps) {
  const { id, kind, boundary, defaults } = surface;

  return (
    <fieldset className="min-w-0 rounded-xl border border-border bg-muted/25 p-4">
      <legend className="px-1.5 text-sm font-semibold">
        Surface {index + 1}
      </legend>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <label className="grid min-w-36 flex-1 gap-1.5 text-sm font-medium">
          Surface type
          <select
            className={fieldClass}
            value={kind}
            onChange={(event) =>
              onChange({
                ...surface,
                kind: event.target.value as SurfaceKind,
                boundary: "measured",
              })
            }
          >
            {Object.entries(surfaceLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {(kind === "floor" || kind === "ceiling") && (
          <label className="grid min-w-36 flex-1 gap-1.5 text-sm font-medium">
            Outside face
            <select
              className={fieldClass}
              value={boundary}
              onChange={(event) =>
                onChange({
                  ...surface,
                  boundary: event.target.value as SurfaceFields["boundary"],
                })
              }
            >
              <option value="measured">Measured</option>
              {kind === "floor" ? (
                <option value="raised">Raised floor</option>
              ) : (
                <option value="exposed">Exposed roof</option>
              )}
            </select>
          </label>
        )}
        {onRemove && (
          <Button
            type="button"
            intent="outline"
            size="sm"
            onClick={onRemove}
            aria-label={`Remove surface ${index + 1}`}
          >
            Remove
          </Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {isOpening(kind) ? (
          <>
            <NumberField
              name={`${id}-width`}
              label="Width"
              unit="m"
              min={0.01}
              defaultValue={defaults?.opening?.width}
            />
            <NumberField
              name={`${id}-height`}
              label="Height"
              unit="m"
              min={0.01}
              defaultValue={defaults?.opening?.height}
            />
            <label className="grid gap-1.5 text-sm font-medium">
              Seal condition
              <select
                name={`${id}-seal`}
                className={fieldClass}
                defaultValue={defaults?.opening?.seal ?? "moderate"}
              >
                {Object.entries(sealLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <NumberField
            name={`${id}-area`}
            label="Net surface area"
            unit="m²"
            min={0.01}
            defaultValue={defaults?.area}
          />
        )}
        <NumberField
          name={`${id}-inside`}
          label="Inside surface"
          unit="°C"
          min={-273.14}
          defaultValue={defaults?.insideTemperature}
        />
        {boundary === "measured" && (
          <NumberField
            name={`${id}-outside`}
            label="Outside surface"
            unit="°C"
            min={-273.14}
            defaultValue={defaults?.outsideTemperature}
          />
        )}
      </div>
    </fieldset>
  );
}
