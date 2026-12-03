import { useId, useRef, useState, type FormEvent } from "react";
import { v4 as uuidv4 } from "uuid";
import Button from "@/components/ui/Button";
import { isOpening, type SealLevel, type SurfaceKind, type ThermalSurface } from "@/utils/heatLoss";
import { actionClass, CalculatedField, fieldClass, NumberField, panelClass } from "./HeatLossFields";
import {
  displayTemperature,
  formatNumber,
  sealLabels,
  surfaceLabels,
  toCelsius,
  type ComponentInput,
  type RoomInput,
  type TemperatureUnit,
} from "./heatLossForm";

const readingNames = ["C1", "C2", "M1", "M2", "C3", "C4"];
const readingWeights = [0.08, 0.08, 0.34, 0.34, 0.08, 0.08];
const componentNameExamples: Record<SurfaceKind, string> = {
  wall: "Wall 1",
  ceiling: "Ceiling",
  floor: "Floor",
  window: "Window 1",
  door: "Door",
};

function averageReadings(values: number[]) {
  const average = values.reduce((total, value, index) => total + value * readingWeights[index], 0);
  return Number(average.toFixed(8));
}

function readTemperature(data: FormData, face: string, unit: TemperatureUnit) {
  const average = data.get(face);
  if (average !== null) return { temperature: toCelsius(Number(average), unit) };

  const readings = readingNames.map((reading) => toCelsius(Number(data.get(`${face}-${reading}`)), unit));
  return { temperature: averageReadings(readings), readings };
}

function TemperatureReadings({
  face,
  unit,
  initialAverage,
  initialReadings,
}: {
  face: "inside" | "outside";
  unit: TemperatureUnit;
  initialAverage?: number;
  initialReadings?: number[];
}) {
  const id = useId();
  const [useAverage, setUseAverage] = useState(initialAverage !== undefined && !initialReadings);
  const [average, setAverage] = useState(
    initialAverage === undefined ? "" : String(displayTemperature(initialAverage, unit)),
  );
  const [readings, setReadings] = useState(
    readingNames.map((_, index) =>
      initialReadings ? String(displayTemperature(initialReadings[index], unit)) : "",
    ),
  );
  const complete = readings.every((reading) => reading !== "");
  const label = face === "inside" ? "Inside surface temperature" : "Outside surface temperature";
  const minimum = displayTemperature(-273.14, unit);
  const averageExample = displayTemperature(face === "inside" ? 20 : 5, unit);

  return (
    <fieldset className="grid gap-3 rounded-lg border border-border bg-card p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input type="checkbox" className="size-4 accent-[#237b57]" checked={useAverage} onChange={(event) => setUseAverage(event.target.checked)} />
        Enter a measured average
      </label>
      {useAverage ? (
        <NumberField label={`Average ${face} temperature`} name={face} unit={`°${unit}`} min={minimum} placeholder={`e.g. ${averageExample}`} value={average} onChange={(event) => setAverage(event.target.value)} />
      ) : (
        <>
          <p id={id} className="text-sm leading-relaxed text-muted-foreground">
            Enter four corner readings and two middle readings. Middle readings carry more weight.
          </p>
          <div className="grid grid-cols-2 gap-3" aria-describedby={id}>
            {readingNames.map((reading, index) => (
              <NumberField
                key={reading}
                label={reading.startsWith("C") ? `Corner ${reading[1]}` : `Middle ${reading[1]}`}
                name={`${face}-${reading}`}
                min={minimum}
                placeholder={reading}
                value={readings[index]}
                onChange={(event) => {
                  const value = event.target.value;
                  setReadings(readings.map((item, position) => position === index ? value : item));
                }}
              />
            ))}
          </div>
          <CalculatedField label={`Average ${face} temperature`} unit={`°${unit}`} value={complete ? formatNumber.format(averageReadings(readings.map(Number))) : ""} />
        </>
      )}
    </fieldset>
  );
}

function ComponentEditor({
  component,
  unit,
  onSave,
}: {
  component?: ComponentInput;
  unit: TemperatureUnit;
  onSave: (value: ComponentInput) => void;
}) {
  const surface = component?.surface;
  const [kind, setKind] = useState<SurfaceKind>(surface?.kind ?? "wall");
  const [boundary, setBoundary] = useState<ThermalSurface["boundary"]>(surface?.boundary ?? "measured");
  const [useNetArea, setUseNetArea] = useState(Boolean(component && !component.dimensions));
  const [width, setWidth] = useState(String(component?.dimensions?.width ?? ""));
  const [height, setHeight] = useState(String(component?.dimensions?.height ?? ""));
  const [netArea, setNetArea] = useState(String(surface?.area ?? ""));
  const [seal, setSeal] = useState<SealLevel>(surface?.opening?.seal ?? "moderate");
  const [error, setError] = useState("");
  const opening = isOpening(kind);
  const area = Number(width) * Number(height);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const dimensions = opening || !useNetArea ? { width: Number(width), height: Number(height) } : undefined;
    const surfaceArea = dimensions ? area : Number(netArea);
    if (!Number.isFinite(surfaceArea) || surfaceArea <= 0) {
      setError("Check the component dimensions or net area.");
      return;
    }
    const inside = readTemperature(data, "inside", unit);
    const outside = boundary === "measured" ? readTemperature(data, "outside", unit) : { temperature: 0 };
    if (boundary === "measured" && inside.temperature < outside.temperature) {
      setError("The inside surface must be at least as warm as the outside surface.");
      return;
    }
    onSave({
      id: component?.id ?? uuidv4(),
      name: String(data.get("name")).trim() || surfaceLabels[kind],
      dimensions,
      insideReadings: inside.readings,
      outsideReadings: outside.readings,
      surface: {
        kind,
        area: surfaceArea,
        boundary,
        insideTemperature: inside.temperature,
        outsideTemperature: outside.temperature,
        opening: opening && dimensions ? { ...dimensions, seal } : undefined,
      },
    });
  }

  return (
    <form className={`${panelClass} grid gap-5`} onSubmit={submit} onChange={() => setError("")}>
      <h2 className="text-lg font-semibold">{component ? "Edit component" : "Add new component"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">
          Component type
          <select
            className={fieldClass}
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as SurfaceKind);
              setBoundary("measured");
            }}
          >
            {Object.entries(surfaceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Name
          <input name="name" className={fieldClass} placeholder={`e.g. ${componentNameExamples[kind]}`} defaultValue={component?.name} maxLength={80} />
        </label>
      </div>
      {!opening && (
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="size-4 accent-[#237b57]" checked={useNetArea} onChange={(event) => setUseNetArea(event.target.checked)} />
          Enter net area directly
        </label>
      )}
      {!opening && useNetArea ? (
        <NumberField label="Net area" unit="m²" min={0.01} placeholder="e.g. 7.5" value={netArea} onChange={(event) => setNetArea(event.target.value)} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField label="Width" unit="m" min={0.01} placeholder={kind === "window" ? "e.g. 1.5" : "e.g. 2.5"} value={width} onChange={(event) => setWidth(event.target.value)} />
          <NumberField label={kind === "ceiling" || kind === "floor" ? "Length" : "Height"} unit="m" min={0.01} placeholder={kind === "window" ? "e.g. 1.2" : "e.g. 3.0"} value={height} onChange={(event) => setHeight(event.target.value)} />
          <CalculatedField label="Component area" unit="m²" value={area > 0 && Number.isFinite(area) ? formatNumber.format(area) : ""} />
        </div>
      )}
      {opening && (
        <label className="grid gap-2 text-sm font-medium">
          Seal level
          <select className={fieldClass} value={seal} onChange={(event) => setSeal(event.target.value as SealLevel)}>
            {Object.entries(sealLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
      {(kind === "floor" || kind === "ceiling") && (
        <label className="grid gap-2 text-sm font-medium">
          Boundary condition
          <select className={fieldClass} value={boundary} onChange={(event) => setBoundary(event.target.value as ThermalSurface["boundary"])}>
            <option value="measured">Measured outside surface</option>
            {kind === "floor" ? <option value="raised">Raised floor</option> : <option value="exposed">Exposed roof</option>}
          </select>
        </label>
      )}
      <TemperatureReadings face="inside" unit={unit} initialAverage={surface?.insideTemperature} initialReadings={component?.insideReadings} />
      <fieldset hidden={boundary !== "measured"} disabled={boundary !== "measured"} className="min-w-0">
        <TemperatureReadings face="outside" unit={unit} initialAverage={surface?.boundary === "measured" ? surface.outsideTemperature : undefined} initialReadings={component?.outsideReadings} />
      </fieldset>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <Button className={actionClass} type="submit">{component ? "Save component" : "Add component"}</Button>
    </form>
  );
}

export default function HeatLossComponents({
  room,
  unit,
  onChange,
  onBack,
}: {
  room: RoomInput;
  unit: TemperatureUnit;
  onChange: (components: ComponentInput[]) => void;
  onBack: () => void;
}) {
  const [editorId, setEditorId] = useState<string | null>(room.components.length ? null : "new");
  const [notice, setNotice] = useState("");
  const listHeading = useRef<HTMLHeadingElement>(null);
  const editorHeading = useRef<HTMLDivElement>(null);
  const component = room.components.find(({ id }) => id === editorId);

  function openEditor(id: string) {
    setNotice("");
    setEditorId(id);
    editorHeading.current?.focus();
  }

  return (
    <div className="grid gap-5">
      <p className="text-sm leading-relaxed text-muted-foreground">Add surfaces facing outside or an unheated space. Exclude windows and doors from the wall area.</p>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 ref={listHeading} tabIndex={-1} className="text-lg font-semibold focus:outline-none">Components list</h2>
          {editorId === null && <Button type="button" intent="outline" onClick={() => openEditor("new")}>+ New component</Button>}
        </div>
        <p role="status" className={notice ? "text-sm font-medium text-[#237b57] dark:text-primary" : "sr-only"}>{notice}</p>
        {room.components.map(({ id, name, surface }) => (
          <div key={id} className={`${panelClass} flex flex-wrap items-center justify-between gap-3 py-3 sm:py-4`}>
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{name}</h3>
              <p className="text-sm text-muted-foreground">{surfaceLabels[surface.kind]} · {formatNumber.format(surface.area)} m²</p>
            </div>
            <div className="flex gap-2">
              <Button type="button" intent="outline" size="sm" onClick={() => openEditor(id)} aria-label={`Edit ${name}`}>Edit</Button>
              <Button type="button" intent="outline" size="sm" aria-label={`Remove ${name}`} onClick={() => {
                if (editorId === id) setEditorId(null);
                onChange(room.components.filter((item) => item.id !== id));
                setNotice(`${name} removed.`);
                listHeading.current?.focus();
              }}>Remove</Button>
            </div>
          </div>
        ))}
        {!room.components.length && <p className="text-sm text-muted-foreground">No components added yet.</p>}
      </div>
      <div ref={editorHeading} tabIndex={-1} className="focus:outline-none">
        {editorId !== null && (
          <ComponentEditor key={editorId} component={component} unit={unit} onSave={(value) => {
            onChange(component
              ? room.components.map((item) => item.id === value.id ? value : item)
              : [...room.components, value]);
            setNotice(`${value.name} ${component ? "saved" : "added"}.`);
            setEditorId(null);
            listHeading.current?.focus();
          }} />
        )}
      </div>
      <Button type="button" className={actionClass} onClick={onBack}>Done with components</Button>
    </div>
  );
}
