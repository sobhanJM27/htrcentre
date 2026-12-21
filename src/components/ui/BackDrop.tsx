import type { booleanStateHandleType } from "@/types/stateFnsTypes";
import { cn } from "../../lib/utils";

export type BackdropProps = {
  open: boolean;
  setOpen: booleanStateHandleType;
};

const BackDrop = ({ open, setOpen }: BackdropProps) => {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "fixed inset-0 z-30 bg-black/10 transition-[opacity,visibility] duration-300 motion-reduce:transition-none md:hidden",
        open ? "visible opacity-100 pointer-events-auto" : "invisible opacity-0 pointer-events-none",
      )}
      onClick={() => setOpen(false)}
    ></div>
  );
};

export default BackDrop;
