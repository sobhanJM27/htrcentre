import { useId, useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import { fetchHeatLossWeather, locateDevice, locatePostcode } from "@/utils/heatLossWeather";
import { actionClass, fieldClass, NumberField, panelClass } from "./HeatLossFields";
import { displayTemperature, maxRooms, toCelsius, type TemperatureUnit } from "./heatLossForm";

export type HeatingPeriod = { start: string; end: string };

export type SetupInput = {
  unit: TemperatureUnit;
  outdoor: number;
  degreeDays: number;
  period?: HeatingPeriod;
  lookup?: HeatingPeriod & { country: string; postcode: string };
};

const countries = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const countryOptions = letters
  .flatMap((first) => letters.map((second) => first + second))
  .flatMap((code) => {
    const name = countries.of(code);
    return name ? [{ code, name }] : [];
  })
  .sort((a, b) => a.name.localeCompare(b.name));

export default function HeatLossSetup({
  initial,
  existingRooms,
  onContinue,
  onExample,
}: {
  initial: SetupInput | null;
  existingRooms: number;
  onContinue: (setup: SetupInput, roomCount: number) => void;
  onExample: () => void;
}) {
  const dateId = useId();
  const [count, setCount] = useState(String(existingRooms || 1));
  const [unit, setUnit] = useState<TemperatureUnit>(initial?.unit ?? "C");
  const [outdoor, setOutdoor] = useState(
    initial ? String(displayTemperature(initial.outdoor, initial.unit)) : "",
  );
  const [degreeDays, setDegreeDays] = useState(initial ? String(initial.degreeDays) : "");
  const [country, setCountry] = useState(initial?.lookup?.country ?? "GB");
  const [postcode, setPostcode] = useState(initial?.lookup?.postcode ?? "");
  const [start, setStart] = useState(initial?.lookup?.start ?? "");
  const [end, setEnd] = useState(initial?.lookup?.end ?? "");
  const [period, setPeriod] = useState(initial?.period);
  const [weatherMessage, setWeatherMessage] = useState("");
  const [weatherError, setWeatherError] = useState("");
  const [busy, setBusy] = useState(false);
  const lastDay = new Date();
  lastDay.setDate(lastDay.getDate() - 1);
  const latestDate = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, "0")}-${String(lastDay.getDate()).padStart(2, "0")}`;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onContinue({
      unit,
      outdoor: toCelsius(Number(outdoor), unit),
      degreeDays: Number(degreeDays),
      period,
      lookup: { country, postcode, start, end },
    }, Number(count));
  }

  function changeUnit(next: TemperatureUnit) {
    if (outdoor !== "") {
      setOutdoor(String(displayTemperature(toCelsius(Number(outdoor), unit), next)));
    }
    setUnit(next);
  }

  async function autofill(useDevice: boolean) {
    setWeatherError("");
    setWeatherMessage("");
    if (!start || !end || start > end || end > latestDate) {
      setWeatherError("Select a start and end date for a past heating period.");
      return;
    }
    if (!useDevice && !postcode.trim()) {
      setWeatherError("Enter a postcode or town to look up weather data.");
      return;
    }
    setBusy(true);
    try {
      const location = useDevice ? await locateDevice() : await locatePostcode(postcode.trim(), country);
      const weather = await fetchHeatLossWeather(location, start, end);
      setOutdoor(String(displayTemperature(weather.outdoor, unit)));
      setDegreeDays(String(weather.degreeDays));
      setPeriod({ start, end });
      setWeatherMessage(`Filled from Open-Meteo for ${location.name}. Use your measured outdoor temperature if you have it.`);
    } catch (error) {
      const message = error instanceof Error && error.name === "Error"
        ? error.message
        : "Could not load weather data. Enter your measurements manually.";
      setWeatherError(message);
    } finally {
      setBusy(false);
    }
  }

  function changePeriodDate(value: string, setDate: (date: string) => void) {
    setDate(value);
    if (period) setDegreeDays("");
    setPeriod(undefined);
    setWeatherMessage("");
  }

  return (
    <form className="grid gap-5" onSubmit={submit}>
      <fieldset disabled={busy} className={`${panelClass} grid gap-6`}>
        <div className="grid gap-4">
          <h2 className="text-lg font-semibold">General settings</h2>
          <label className="grid gap-2 text-sm font-medium">
            Temperature unit
            <select className={fieldClass} value={unit} onChange={(event) => changeUnit(event.target.value as TemperatureUnit)}>
              <option value="C">Celsius (°C)</option>
              <option value="F">Fahrenheit (°F)</option>
            </select>
          </label>
          <NumberField
            label="Number of rooms"
            min={Math.max(existingRooms, 1)}
            max={maxRooms}
            step={1}
            inputMode="numeric"
            placeholder="e.g. 1"
            value={count}
            onChange={(event) => setCount(event.target.value)}
            help={existingRooms > 1 ? "To reduce the number of rooms, remove them in the Rooms step." : undefined}
          />
        </div>
        <div className="grid gap-4 border-t border-border pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Building weather</h2>
            <Button type="button" intent="outline" size="sm" onClick={onExample}>Load example</Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              label="Outside temperature"
              unit={`°${unit}`}
              min={displayTemperature(-273.14, unit)}
              placeholder={`e.g. ${displayTemperature(4.5, unit)}`}
              value={outdoor}
              onChange={(event) => setOutdoor(event.target.value)}
              help="Use the outside air temperature at the time of measurement."
            />
            <NumberField
              label="Heating degree days"
              unit="°C·day"
              min={0}
              placeholder="e.g. 2300"
              value={degreeDays}
              onChange={(event) => setDegreeDays(event.target.value)}
              help={period ? "For the selected heating period." : "Enter the annual total or use weather autofill below."}
            />
          </div>
          <details className="rounded-lg border border-border bg-card p-4" open={period ? true : undefined}>
            <summary className="cursor-pointer font-semibold">Weather autofill</summary>
            <div className="mt-4 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium">
                  Country
                  <select className={fieldClass} value={country} onChange={(event) => setCountry(event.target.value)}>
                    {countryOptions.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Postal code or town
                  <input className={fieldClass} placeholder="e.g. 10001" value={postcode} maxLength={100} onChange={(event) => setPostcode(event.target.value)} />
                </label>
                <div className="grid gap-2 text-sm">
                  <label className="font-medium" htmlFor={`${dateId}-start`}>Heating start date</label>
                  <input className={fieldClass} id={`${dateId}-start`} type="date" value={start} aria-describedby={start ? undefined : `${dateId}-start-example`} onChange={(event) => changePeriodDate(event.target.value, setStart)} />
                  {!start && <span id={`${dateId}-start-example`} className="text-muted-foreground">e.g. 2024-11-01</span>}
                </div>
                <div className="grid gap-2 text-sm">
                  <label className="font-medium" htmlFor={`${dateId}-end`}>Heating end date</label>
                  <input className={fieldClass} id={`${dateId}-end`} type="date" value={end} aria-describedby={end ? undefined : `${dateId}-end-example`} onChange={(event) => changePeriodDate(event.target.value, setEnd)} />
                  {!end && <span id={`${dateId}-end-example`} className="text-muted-foreground">e.g. 2025-03-31</span>}
                </div>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Autofill uses your postcode or approximate device location to look up weather from{" "}
                <a className="underline underline-offset-2" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>.
                {" "}Heating degree days use a 21 °C base for the selected dates.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" intent="outline" onClick={() => void autofill(true)}>Use my location</Button>
                <Button type="button" intent="outline" onClick={() => void autofill(false)}>Autofill</Button>
              </div>
              <div role="status" className="text-sm text-muted-foreground">{busy ? "Looking up weather…" : weatherMessage}</div>
              {weatherError && <p role="alert" className="text-sm text-destructive">{weatherError}</p>}
            </div>
          </details>
        </div>
      </fieldset>
      <Button type="submit" className={actionClass} disabled={busy}>Continue to rooms</Button>
    </form>
  );
}
