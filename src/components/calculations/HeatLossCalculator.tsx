import { useState, type FormEvent } from "react";
import { v4 as uuidv4 } from "uuid";
import Button from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import Calculator from "@/components/ui/icons/Calculator";
import {
  calculateHeatLoss,
  isOpening,
  type HeatLossResult,
  type SealLevel,
  type ThermalRoom,
  type ThermalSurface,
} from "@/utils/heatLoss";
import { NumberField } from "./HeatLossFields";
import HeatLossRoom, { type RoomFields } from "./HeatLossRoom";
import HeatLossSummary from "./HeatLossResult";

const exampleRoom = {
  name: "Living room",
  floorArea: 30,
  height: 2.7,
  temperature: 21,
  coolingMinutes: 120,
  surfaces: [
    {
      kind: "wall",
      area: 40,
      insideTemperature: 20.5,
      outsideTemperature: 6,
      boundary: "measured",
    },
    {
      kind: "ceiling",
      area: 30,
      insideTemperature: 20.5,
      outsideTemperature: 7,
      boundary: "measured",
    },
    {
      kind: "window",
      area: 1.8,
      insideTemperature: 19,
      outsideTemperature: 7.5,
      boundary: "measured",
      opening: { width: 1.5, height: 1.2, seal: "unsealed" },
    },
  ],
} satisfies ThermalRoom;

function createRoom(defaults?: ThermalRoom): RoomFields {
  return {
    id: uuidv4(),
    defaults,
    surfaces: defaults?.surfaces.map((surface) => ({
      id: uuidv4(),
      kind: surface.kind,
      boundary: surface.boundary,
      defaults: surface,
    })) ?? [{ id: uuidv4(), kind: "wall", boundary: "measured" }],
  };
}

export default function HeatLossCalculator() {
  const [rooms, setRooms] = useState(() => [createRoom()]);
  const [weather, setWeather] = useState<{
    id: string;
    outdoor?: number;
    degreeDays?: number;
  }>({ id: "initial" });
  const [result, setResult] = useState<HeatLossResult | null>(null);
  const [error, setError] = useState("");

  function clearResult() {
    setError("");
    setResult(null);
  }

  function loadExample() {
    setWeather({ id: uuidv4(), outdoor: 4.5, degreeDays: 2300 });
    setRooms([createRoom(exampleRoom)]);
    clearResult();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearResult();
    const data = new FormData(event.currentTarget);
    const number = (key: string) => Number(data.get(key));
    const roomInputs = rooms.map(({ id, surfaces }, index) => ({
      name: String(data.get(`${id}-name`) ?? "").trim() || `Room ${index + 1}`,
      floorArea: number(`${id}-area`),
      height: number(`${id}-height`),
      temperature: number(`${id}-temperature`),
      coolingMinutes: number(`${id}-cooling`),
      surfaces: surfaces.map(({ id, kind, boundary }): ThermalSurface => {
        const width = number(`${id}-width`);
        const height = number(`${id}-height`);
        const opening = isOpening(kind)
          ? { width, height, seal: data.get(`${id}-seal`) as SealLevel }
          : undefined;
        return {
          kind,
          boundary,
          opening,
          area: opening ? width * height : number(`${id}-area`),
          insideTemperature: number(`${id}-inside`),
          outsideTemperature: number(`${id}-outside`),
        };
      }),
    }));

    try {
      setResult(
        calculateHeatLoss(
          roomInputs,
          number("outdoor-temperature"),
          number("degree-days"),
        ),
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Check your measurements and try again.",
      );
    }
  }

  return (
    <section
      id="heat-loss-calculator"
      className="grid w-full max-w-6xl scroll-mt-24 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      aria-label="Home heat loss calculator"
    >
      <Card className="min-w-0">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-border">
          <h2 className="text-xl font-semibold">Home measurements</h2>
          <Button type="button" intent="outline" onClick={loadExample}>
            Load example
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form
            className="grid gap-6"
            onSubmit={handleSubmit}
            onChange={clearResult}
          >
            <div key={weather.id} className="grid gap-3 sm:grid-cols-2">
              <NumberField
                name="outdoor-temperature"
                label="Outdoor air"
                unit="°C"
                min={-273.14}
                defaultValue={weather.outdoor}
              />
              <NumberField
                name="degree-days"
                label="Annual heating degree days"
                unit="°C·day"
                min={0}
                defaultValue={weather.degreeDays}
              />
              <p className="text-sm text-muted-foreground sm:col-span-2">
                Use the outdoor temperature at the time of measurement and the
                annual heating degree days (HDD) for your location.
              </p>
            </div>
            {rooms.map((room, index) => (
              <HeatLossRoom
                key={room.id}
                room={room}
                index={index}
                onChange={(updated) => {
                  setRooms(
                    rooms.map((item) =>
                      item.id === updated.id ? updated : item,
                    ),
                  );
                  clearResult();
                }}
                onRemove={
                  rooms.length > 1
                    ? () => {
                        setRooms(rooms.filter((item) => item.id !== room.id));
                        clearResult();
                      }
                    : undefined
                }
              />
            ))}
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-card-foreground"
              >
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3 border-t border-border pt-5">
              <Button
                type="button"
                intent="outline"
                size="fit"
                onClick={() => {
                  setRooms([...rooms, createRoom()]);
                  clearResult();
                }}
              >
                + Add room
              </Button>
              <Button type="submit" size="fit" className="text-card-foreground">
                <Calculator className="size-5" aria-hidden="true" />
                Calculate heat loss
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <HeatLossSummary result={result} />
    </section>
  );
}
