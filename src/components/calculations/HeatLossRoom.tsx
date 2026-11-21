import { v4 as uuidv4 } from "uuid";
import Button from "@/components/ui/Button";
import {
  fieldClass,
  NumberField,
  SurfaceEditor,
  type SurfaceFields,
} from "./HeatLossFields";
import type { ThermalRoom } from "@/utils/heatLoss";

export type RoomFields = {
  id: string;
  surfaces: SurfaceFields[];
  defaults?: ThermalRoom;
};

type Props = {
  room: RoomFields;
  index: number;
  onChange: (room: RoomFields) => void;
  onRemove?: () => void;
};

export default function HeatLossRoom({
  room,
  index,
  onChange,
  onRemove,
}: Props) {
  const { id, surfaces, defaults } = room;

  return (
    <fieldset className="grid min-w-0 gap-4 border-t border-border pt-5">
      <legend className="pe-3 text-lg font-semibold">Room {index + 1}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium">
          Room name
          <input
            name={`${id}-name`}
            className={fieldClass}
            placeholder={`Room ${index + 1}`}
            defaultValue={defaults?.name}
            maxLength={80}
          />
        </label>
        <NumberField
          name={`${id}-temperature`}
          label="Indoor air"
          unit="°C"
          min={-273.14}
          defaultValue={defaults?.temperature}
        />
        <NumberField
          name={`${id}-area`}
          label="Floor area"
          unit="m²"
          min={0.01}
          defaultValue={defaults?.floorArea}
        />
        <NumberField
          name={`${id}-height`}
          label="Ceiling height"
          unit="m"
          min={0.01}
          defaultValue={defaults?.height}
        />
        <NumberField
          name={`${id}-cooling`}
          label="Cooling time (T90)"
          unit="min"
          min={0.01}
          defaultValue={defaults?.coolingMinutes}
        />
        <p className="self-end text-sm leading-relaxed text-muted-foreground">
          With heating off, measure how long it takes for the indoor–outdoor
          temperature difference to fall to 10% of its starting value.
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        Add each exposed surface. Exclude the window and door areas from the
        wall area.
      </p>
      <div className="grid gap-3">
        {surfaces.map((surface, surfaceIndex) => (
          <SurfaceEditor
            key={surface.id}
            surface={surface}
            index={surfaceIndex}
            onChange={(updated) =>
              onChange({
                ...room,
                surfaces: surfaces.map((item) =>
                  item.id === updated.id ? updated : item,
                ),
              })
            }
            onRemove={
              surfaces.length > 1
                ? () =>
                    onChange({
                      ...room,
                      surfaces: surfaces.filter(
                        (item) => item.id !== surface.id,
                      ),
                    })
                : undefined
            }
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          intent="outline"
          onClick={() =>
            onChange({
              ...room,
              surfaces: [
                ...surfaces,
                { id: uuidv4(), kind: "wall", boundary: "measured" },
              ],
            })
          }
        >
          + Add surface
        </Button>
        {onRemove && (
          <Button
            type="button"
            intent="outline"
            onClick={onRemove}
            aria-label={`Remove room ${index + 1}`}
          >
            Remove room
          </Button>
        )}
      </div>
    </fieldset>
  );
}
