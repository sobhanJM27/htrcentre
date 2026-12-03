type Coordinates = { latitude: number; longitude: number };

async function weatherJson<T>(endpoint: string, params: Record<string, string>) {
  const response = await fetch(`${endpoint}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Weather data is unavailable for this request.");
  return (await response.json()) as T;
}

export async function locatePostcode(postcode: string, countryCode: string) {
  const { results } = await weatherJson<{
    results?: Array<Coordinates & { name: string; country?: string }>;
  }>("https://geocoding-api.open-meteo.com/v1/search", {
    name: postcode,
    countryCode,
    count: "1",
  });
  const place = results?.[0];
  if (!place) throw new Error("Could not find that postcode or town in the selected country.");
  return { ...place, name: [place.name, place.country].filter(Boolean).join(", ") };
}

export function locateDevice(): Promise<Coordinates & { name: string }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is unavailable. Try a postcode or town instead."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({
        latitude: Number(coords.latitude.toFixed(2)),
        longitude: Number(coords.longitude.toFixed(2)),
        name: "Your location",
      }),
      () => reject(new Error("Could not access your location. Try a postcode or town instead.")),
      { timeout: 10000 },
    );
  });
}

export async function fetchHeatLossWeather(
  location: Coordinates,
  start: string,
  end: string,
) {
  const coordinates = {
    latitude: String(location.latitude),
    longitude: String(location.longitude),
  };
  const [history, forecast] = await Promise.all([
    weatherJson<{ daily?: { temperature_2m_mean?: Array<number | null> } }>(
      "https://archive-api.open-meteo.com/v1/archive",
      { ...coordinates, start_date: start, end_date: end, daily: "temperature_2m_mean", timezone: "auto" },
    ),
    weatherJson<{ current?: { temperature_2m?: number } }>(
      "https://api.open-meteo.com/v1/forecast",
      { ...coordinates, current: "temperature_2m", forecast_days: "1" },
    ),
  ]);
  const temperatures = history.daily?.temperature_2m_mean;
  const dayCount = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
  if (
    temperatures?.length !== dayCount ||
    temperatures.some((temperature) => temperature === null || !Number.isFinite(temperature)) ||
    typeof forecast.current?.temperature_2m !== "number" ||
    !Number.isFinite(forecast.current.temperature_2m)
  ) {
    throw new Error("Weather data is incomplete. Choose an earlier heating period or enter measurements manually.");
  }

  const degreeDays = temperatures.reduce<number>(
    (total, temperature) => total + Math.max(0, 21 - Number(temperature)),
    0,
  );
  return {
    outdoor: forecast.current.temperature_2m,
    degreeDays: Number(degreeDays.toFixed(2)),
  };
}
