import { useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import { isOpening } from "@/utils/heatLoss";
import { actionClass, CalculatedField, fieldClass, NumberField, panelClass } from "./HeatLossFields";
import {
  displayTemperature,
  formatNumber,
  toCelsius,
  type RoomDetails,
  type RoomInput,
  type TemperatureUnit,
} from "./heatLossForm";

type Props = {
  room: RoomInput;
  unit: TemperatureUnit;
  outdoor: number;
  onSave: (name: string, details: RoomDetails, openComponents: boolean) => void;
};

export default function HeatLossRoom({ room, unit, outdoor, onSave }: Props) {
  const [width, setWidth] = useState(String(room.details?.width ?? ""));
  const [length, setLength] = useState(String(room.details?.length ?? ""));
  const [temperature, setTemperature] = useState(
    room.details ? String(displayTemperature(room.details.temperature, unit)) : "",
  );
  const [error, setError] = useState("");
  const floorArea = Number(width) * Number(length);
  const openingCount = room.components.filter(({ surface }) => isOpening(surface.kind)).length;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const details = {
      width: Number(width),
      length: Number(length),
      height: Number(data.get("height")),
      temperature: toCelsius(Number(temperature), unit),
      coolingMinutes: Number(data.get("cooling")),
    };
    if (!Number.isFinite(floorArea * details.height)) {
      setError("Enter smaller room dimensions.");
      return;
    }
    if (details.temperature <= outdoor) {
      setError("Inside air must be warmer than outside air.");
      return;
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const name = String(data.get("name")).trim() || room.name;
    onSave(name, details, submitter?.getAttribute("value") === "components");
  }

  return (
    <form className="grid gap-5" onSubmit={submit} onChange={() => setError("")}>
      <div className={`${panelClass} grid gap-5`}>
        <label className="grid gap-2 text-sm font-medium">
          Room name
          <input name="name" className={fieldClass} placeholder="e.g. Living room" defaultValue={room.details ? room.name : ""} maxLength={80} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField label="Width" unit="m" min={0.01} placeholder="e.g. 5" value={width} onChange={(event) => setWidth(event.target.value)} />
          <NumberField label="Length" unit="m" min={0.01} placeholder="e.g. 6" value={length} onChange={(event) => setLength(event.target.value)} />
          <CalculatedField label="Floor area" unit="m²" value={floorArea > 0 && Number.isFinite(floorArea) ? formatNumber.format(floorArea) : ""} />
          <NumberField name="height" label="Room height" unit="m" min={0.01} placeholder="e.g. 2.7" defaultValue={room.details?.height} />
          <NumberField
            label="Inside air temperature"
            unit={`°${unit}`}
            min={displayTemperature(-273.14, unit)}
            placeholder={`e.g. ${displayTemperature(21, unit)}`}
            value={temperature}
            onChange={(event) => setTemperature(event.target.value)}
          />
          <NumberField name="cooling" label="T90 cooling time" unit="min" min={0.01} placeholder="e.g. 120" defaultValue={room.details?.coolingMinutes} />
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          With the heating off, measure how long it takes for the difference between indoor and outdoor air temperatures to fall to 10% of its starting value.
          {temperature !== "" && toCelsius(Number(temperature), unit) > outdoor && (
            <span className="mt-1 block font-medium text-card-foreground">
              T90 target: {formatNumber.format(displayTemperature(outdoor + (toCelsius(Number(temperature), unit) - outdoor) * 0.1, unit))} °{unit}
            </span>
          )}
        </p>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-2 font-semibold">Room summary</h2>
          <dl className="grid gap-1 text-sm text-muted-foreground">
            <div className="flex justify-between gap-2"><dt>Components</dt><dd>{room.components.length}</dd></div>
            <div className="flex justify-between gap-2"><dt>Windows and doors</dt><dd>{openingCount}</dd></div>
          </dl>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      </div>
      <Button type="submit" value="components" intent="outline" className="h-12">Save and manage components</Button>
      <Button type="submit" className={actionClass}>Save room</Button>
    </form>
  );
}
