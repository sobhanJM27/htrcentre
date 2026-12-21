import type { booleanStateHandleType } from "@/types/stateFnsTypes";
import ThemeToggle from "../ThemeToggle";
import Hamburger from "./icons/Hamburger";

export type MobileNavProps = {
  open: boolean;
  setOpen: booleanStateHandleType;
};

const MobileNav = ({ open, setOpen }: MobileNavProps) => {
  return (
    <nav className="flex md:hidden justify-between items-center">
      <div className="z-40">
        <ThemeToggle />
      </div>
      <span className="font-semibold text-lg text-background dark:text-foreground">
        HTRCentre
      </span>
      <button
        type="button"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen((prev) => !prev)}
        className="relative z-100 touch-manipulation cursor-pointer p-2 -m-2"
      >
        <Hamburger className="w-6 h-6 text-muted-foreground dark:text-foreground" />
      </button>
    </nav>
  );
};

export default MobileNav;
