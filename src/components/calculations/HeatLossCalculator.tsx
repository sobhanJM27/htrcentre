import { useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import Button from "@/components/ui/Button";
import Calculator from "@/components/ui/icons/Calculator";
import { calculateHeatLoss, isOpening, type HeatLossResult, type ThermalRoom } from "@/utils/heatLoss";
import HeatLossComponents from "./HeatLossComponents";
import { actionClass, panelClass } from "./HeatLossFields";
import HeatLossSummary from "./HeatLossResult";
import HeatLossRoom from "./HeatLossRoom";
import HeatLossSetup, { type SetupInput } from "./HeatLossSetup";
import { formatNumber, maxRooms, newRoom, type RoomInput } from "./heatLossForm";

type Screen =
  | { view: "setup" | "rooms" }
  | { view: "details"; roomId: string }
  | { view: "components"; roomId: string; fromDetails: boolean }
  | { view: "results"; result: HeatLossResult };

const stepNames = ["Setup", "Rooms", "Results"];

function exampleRoom(): RoomInput {
  return {
    ...newRoom(0),
    name: "Living room",
    details: { width: 5, length: 6, height: 2.7, temperature: 21, coolingMinutes: 120 },
    components: [
      {
        id: uuidv4(),
        name: "Exterior wall",
        dimensions: { width: 8, height: 5 },
        surface: { kind: "wall", area: 40, insideTemperature: 20.5, outsideTemperature: 6, boundary: "measured" },
      },
      {
        id: uuidv4(),
        name: "Ceiling",
        dimensions: { width: 5, height: 6 },
        surface: { kind: "ceiling", area: 30, insideTemperature: 20.5, outsideTemperature: 7, boundary: "measured" },
      },
      {
        id: uuidv4(),
        name: "Window",
        dimensions: { width: 1.5, height: 1.2 },
        surface: {
          kind: "window",
          area: 1.5 * 1.2,
          insideTemperature: 19,
          outsideTemperature: 7.5,
          boundary: "measured",
          opening: { width: 1.5, height: 1.2, seal: "unsealed" },
        },
      },
    ],
  };
}

export default function HeatLossCalculator() {
  const [screen, setScreen] = useState<Screen>({ view: "setup" });
  const [setup, setSetup] = useState<SetupInput | null>(null);
  const [setupVersion, setSetupVersion] = useState(0);
  const [rooms, setRooms] = useState<RoomInput[]>([]);
  const [error, setError] = useState("");
  const calculator = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);
  const room = "roomId" in screen ? rooms.find(({ id }) => id === screen.roomId) : undefined;
  const activeStep = screen.view === "setup" ? 0 : screen.view === "results" ? 2 : 1;
  const title = {
    setup: "Project setup",
    rooms: "Rooms",
    details: "Room details",
    components: "Room components",
    results: "Heat loss results",
  }[screen.view];
  const description = {
    setup: "Enter the building and weather information for your heat loss estimate.",
    rooms: "Add room measurements and the surfaces through which heat escapes.",
    details: "Enter the room dimensions and air temperature.",
    components: room?.name,
    results: undefined,
  }[screen.view];

  useEffect(() => {
    if (shouldFocus.current) {
      heading.current?.focus({ preventScroll: true });
      calculator.current?.scrollIntoView({ block: "start" });
      shouldFocus.current = false;
    }
  }, [screen]);

  function navigate(next: Screen) {
    setError("");
    shouldFocus.current = true;
    setScreen(next);
  }

  function back() {
    if (screen.view === "rooms") {
      navigate({ view: "setup" });
    } else if (screen.view === "components" && screen.fromDetails) {
      navigate({ view: "details", roomId: screen.roomId });
    } else {
      navigate({ view: "rooms" });
    }
  }

  function updateRoom(updated: RoomInput) {
    setRooms((current) => current.map((item) => item.id === updated.id ? updated : item));
    setError("");
  }

  function calculate() {
    if (!setup) return;
    const inputs: ThermalRoom[] = [];
    for (const { name, details, components } of rooms) {
      if (!details || !components.length) {
        setError(`${name}: ${details ? "add at least one component." : "complete the room details."}`);
        return;
      }
      inputs.push({
        name,
        floorArea: details.width * details.length,
        height: details.height,
        temperature: details.temperature,
        coolingMinutes: details.coolingMinutes,
        surfaces: components.map(({ surface }) => surface),
      });
    }

    try {
      navigate({ view: "results", result: calculateHeatLoss(inputs, setup.outdoor, setup.degreeDays) });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Check your measurements and try again.");
    }
  }

  return (
    <section
      ref={calculator}
      id="heat-loss-calculator"
      className="mx-auto grid w-full max-w-3xl scroll-mt-24 gap-5 sm:gap-6"
      aria-label="Home heat loss calculator"
    >
      <header className="grid gap-5 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="grid min-h-9 grid-cols-[2.25rem_1fr_2.25rem] items-center gap-2">
          {activeStep > 0 && (
            <button type="button" onClick={back} aria-label="Go back" className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border text-lg leading-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
              <span aria-hidden="true">‹</span>
            </button>
          )}
          <span className="col-start-2 text-center text-sm font-semibold">Home heat loss calculator</span>
        </div>
        <nav aria-label="Calculation steps">
          <ol className="grid grid-cols-3 gap-2">
            {stepNames.map((name, index) => (
              <li key={name} aria-current={index === activeStep ? "step" : undefined} className={`grid gap-1.5 text-xs font-medium sm:text-sm ${index === activeStep ? "text-card-foreground" : "text-muted-foreground"}`}>
                <span aria-hidden="true" className={`h-1 rounded-full ${index <= activeStep ? "bg-[#27835d] dark:bg-primary" : "bg-border"}`} />
                <span>{index + 1}. {name}</span>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <div className="grid gap-2">
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight focus:outline-none sm:text-4xl">{title}</h1>
        {description && <p className="leading-relaxed text-muted-foreground">{description}</p>}
      </div>

      {screen.view === "setup" && (
        <HeatLossSetup
          key={setupVersion}
          initial={setup}
          existingRooms={rooms.length}
          onExample={() => {
            setSetup({ unit: "C", outdoor: 4.5, degreeDays: 2300 });
            setRooms([exampleRoom()]);
            setSetupVersion((version) => version + 1);
          }}
          onContinue={(input, count) => {
            setSetup(input);
            setRooms((current) => [
              ...current,
              ...Array.from({ length: count - current.length }, (_, index) => newRoom(current.length + index)),
            ]);
            navigate({ view: "rooms" });
          }}
        />
      )}

      {screen.view === "rooms" && (
        <div className="grid gap-4">
          {rooms.map((item, index) => {
            const openingCount = item.components.filter(({ surface }) => isOpening(surface.kind)).length;
            return (
              <article key={item.id} className={`${panelClass} grid gap-3`}>
                <div>
                  <h2 className="break-words font-semibold">{index + 1}. {item.name}</h2>
                  {item.details ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {formatNumber.format(item.details.width * item.details.length)} m² · {formatNumber.format(item.details.height)} m height
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">Room measurements needed</p>
                  )}
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.components.length} {item.components.length === 1 ? "component" : "components"} · {openingCount} windows and doors
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" intent="outline" aria-label={`Edit details for ${item.name}`} onClick={() => navigate({ view: "details", roomId: item.id })}>Room details</Button>
                  <Button type="button" size="sm" intent="outline" aria-label={`Manage components for ${item.name}`} onClick={() => navigate({ view: "components", roomId: item.id, fromDetails: false })}>Components</Button>
                  {rooms.length > 1 && <Button type="button" size="sm" intent="outline" aria-label={`Remove ${item.name}`} onClick={() => {
                    setRooms((current) => current.filter(({ id }) => id !== item.id));
                    setError("");
                  }}>Remove</Button>}
                </div>
              </article>
            );
          })}
          {rooms.length < maxRooms && <Button type="button" className="h-12" intent="outline" onClick={() => {
            const item = newRoom(rooms.length);
            setRooms((current) => [...current, item]);
            navigate({ view: "details", roomId: item.id });
          }}>+ Add room</Button>}
          {error && <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-sm font-medium text-card-foreground">{error}</p>}
          <Button type="button" className={actionClass} onClick={calculate}>
            <Calculator className="size-5" aria-hidden="true" />
            Calculate heat loss
          </Button>
        </div>
      )}

      {screen.view === "details" && room && setup && (
        <HeatLossRoom key={room.id} room={room} unit={setup.unit} outdoor={setup.outdoor} onSave={(name, details, openComponents) => {
          updateRoom({ ...room, name, details });
          navigate(openComponents ? { view: "components", roomId: room.id, fromDetails: true } : { view: "rooms" });
        }} />
      )}

      {screen.view === "components" && room && setup && (
        <HeatLossComponents key={room.id} room={room} unit={setup.unit} onChange={(components) => updateRoom({ ...room, components })} onBack={back} />
      )}

      {screen.view === "results" && (
        <HeatLossSummary result={screen.result} rooms={rooms} period={setup?.period} />
      )}
    </section>
  );
}
