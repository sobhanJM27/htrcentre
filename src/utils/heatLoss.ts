const airFilms = {
  wall: [0.12, 0.03],
  ceiling: [0.1, 0.04],
  floor: [0.15, 0.05],
  window: [0.13, 0.04],
  door: [0.13, 0.04],
} as const;

const leakageWidths = {
  unsealed: 0.0015,
  moderate: 0.0005,
  sealed: 0.0001,
} as const;

export type SurfaceKind = keyof typeof airFilms;
export type SealLevel = keyof typeof leakageWidths;

export function isOpening(kind: SurfaceKind) {
  return kind === "window" || kind === "door";
}

export type ThermalSurface = {
  kind: SurfaceKind;
  area: number;
  insideTemperature: number;
  outsideTemperature: number;
  boundary: "measured" | "raised" | "exposed";
  opening?: { width: number; height: number; seal: SealLevel };
};

export type ThermalRoom = {
  name: string;
  floorArea: number;
  height: number;
  temperature: number;
  coolingMinutes: number;
  surfaces: ThermalSurface[];
};

const kelvinOffset = 273.15;
const radiationConstant = 5.67e-8 * 0.9;
const infiltrationWattsPerDegree = 0.33 * 3600 * 0.6 * Math.sqrt(2 * 1.2 * 4);

function calculateRoomLoss(
  room: ThermalRoom,
  outdoorTemperature: number,
  heatingDegreeDays: number,
) {
  const temperatureDifference = room.temperature - outdoorTemperature;
  if (temperatureDifference <= 0) {
    throw new Error(
      `${room.name}: indoor air must be warmer than outdoor air.`,
    );
  }

  const surfaces = room.surfaces.map((surface, index) => {
    const [insideFilm, defaultOutsideFilm] = airFilms[surface.kind];
    const outsideFilm = surface.boundary === "raised" ? 0 : defaultOutsideFilm;
    const outsideSurfaceTemperature =
      surface.boundary === "measured"
        ? surface.outsideTemperature
        : outdoorTemperature + (surface.boundary === "raised" ? 1.5 : 0);
    const surfaceDifference =
      surface.insideTemperature - outsideSurfaceTemperature;
    const filmDifference = temperatureDifference - surfaceDifference;

    if (
      surface.insideTemperature > room.temperature ||
      outsideSurfaceTemperature < outdoorTemperature ||
      surfaceDifference < 0 ||
      filmDifference <= 0
    ) {
      throw new Error(
        `${room.name}, surface ${index + 1}: enter surface temperatures between the indoor and outdoor air temperatures, with the inside face at least as warm as the outside face and a smaller temperature difference than the air.`,
      );
    }

    // Steps 4–5 of r_value.py, expressed as total resistance including both films.
    const initialResistance =
      ((insideFilm + outsideFilm) * temperatureDifference) / filmDifference;
    return { ...surface, insideFilm, initialResistance };
  });

  const initialConductance = surfaces.reduce(
    (total, surface) => total + surface.area / surface.initialResistance,
    0,
  );
  const roomVolume = room.floorArea * room.height;
  // Step 7: the area terms cancel when deriving the T90 calibration factor.
  const calibration =
    (room.coolingMinutes * 60 * initialConductance) /
    (2.3 * 1.225 * 1005 * roomVolume);
  const indoorKelvin = room.temperature + kelvinOffset;
  let conduction = 0;
  let radiation = 0;
  let infiltration = 0;
  let wattsPerDegree = 0;
  const surfaceWatts: Record<SurfaceKind, number> = {
    wall: 0,
    ceiling: 0,
    floor: 0,
    window: 0,
    door: 0,
  };
  const componentResults: { area: number; deltaT: number; currentRValue: number; conductionWatts: number }[] = [];

  // Steps 6 and 8–9: estimate loss in the current condition.
  for (const surface of surfaces) {
    const resistance = surface.initialResistance * calibration;
    const conductionPerDegree = surface.area / resistance;
    const radiatingArea = radiationConstant * surface.area;
    const indoorFourthPower = indoorKelvin ** 4;
    const surfaceKelvinAtOneDegree =
      indoorKelvin - surface.insideFilm / resistance;
    if (!Number.isFinite(resistance) || surfaceKelvinAtOneDegree <= 0) {
      throw new Error(
        `${room.name}: check the cooling time and surface measurements.`,
      );
    }

    const surfaceConduction = conductionPerDegree * temperatureDifference;
    componentResults.push({
      area: surface.area,
      deltaT: temperatureDifference,
      currentRValue: resistance,
      conductionWatts: surfaceConduction,
    });
    const surfaceRadiation =
      radiatingArea *
      (indoorFourthPower - (surface.insideTemperature + kelvinOffset) ** 4);
    conduction += surfaceConduction;
    radiation += surfaceRadiation;
    surfaceWatts[surface.kind] += surfaceConduction + surfaceRadiation;
    wattsPerDegree +=
      conductionPerDegree +
      radiatingArea * (indoorFourthPower - surfaceKelvinAtOneDegree ** 4);

    if (surface.opening) {
      const { width, height, seal } = surface.opening;
      const infiltrationPerDegree =
        infiltrationWattsPerDegree * 2 * (width + height) * leakageWidths[seal];
      infiltration += infiltrationPerDegree * temperatureDifference;
      wattsPerDegree += infiltrationPerDegree;
    }
  }

  const totalWatts = conduction + radiation + infiltration;
  const annualEnergy = (wattsPerDegree * heatingDegreeDays * 24) / 1000;
  if (
    !Number.isFinite(totalWatts) ||
    !Number.isFinite(annualEnergy) ||
    wattsPerDegree < 0
  ) {
    throw new Error(
      `${room.name}: check the cooling time and surface measurements.`,
    );
  }

  return {
    name: room.name,
    conduction,
    radiation,
    infiltration,
    totalWatts,
    annualEnergy,
    wattsPerDegree,
    surfaceWatts,
    componentResults,
  };
}

export function calculateHeatLoss(
  rooms: ThermalRoom[],
  outdoorTemperature: number,
  heatingDegreeDays: number,
) {
  const roomResults = rooms.map((room) =>
    calculateRoomLoss(room, outdoorTemperature, heatingDegreeDays),
  );
  const totalWatts = roomResults.reduce(
    (total, room) => total + room.totalWatts,
    0,
  );
  const annualEnergy = roomResults.reduce(
    (total, room) => total + room.annualEnergy,
    0,
  );
  if (!Number.isFinite(totalWatts) || !Number.isFinite(annualEnergy)) {
    throw new Error(
      "Check your measurements. The total exceeds the calculation range.",
    );
  }
  return { rooms: roomResults, totalWatts, annualEnergy, heatingDegreeDays };
}

export type HeatLossResult = ReturnType<typeof calculateHeatLoss>;
