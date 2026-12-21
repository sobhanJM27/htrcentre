import { navbarTabs } from "@/constants/navbarTabs";
import NavbarTab from "./NavbarTab";
import { cn } from "@/lib/utils";
import BackDrop from "./BackDrop";
import Close from "./icons/Close";
import type { booleanStateHandleType } from "@/types/stateFnsTypes";
import IconWrapper from "./IconWrapper";
import Image from "./Image";
import Slogan from "./Slogan";

type SidebarProps = {
  open: boolean;
  setOpen: booleanStateHandleType;
};

const Sidebar = ({ open, setOpen }: SidebarProps) => {
  return (
    <>
      <aside
        id="mobile-navigation"
        aria-label="Mobile navigation"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          "fixed top-0 left-0 z-50 flex max-h-dvh w-64 max-w-[85vw] flex-col gap-2 overflow-y-auto rounded-xl border-2 border-sidebar-border bg-sidebar-background text-sidebar-foreground transition-[translate,opacity,visibility] duration-300 motion-reduce:transition-none md:hidden",
          open ? "visible translate-x-0 opacity-100 pointer-events-auto" : "invisible -translate-x-full opacity-0 pointer-events-none",
        )}
      >
        <div className="flex justify-between items-start p-6 border-b border-border">
          <div className="flex flex-col gap-2">
            <Image src="/logo.png" size="2rem" />
            <Slogan />
          </div>
          <button type="button" aria-label="Close navigation" onClick={() => setOpen(false)}>
            <IconWrapper hasHoverEffect={false} className="p-2">
              <Close className="w-5 h-5" />
            </IconWrapper>
          </button>
        </div>
        <ul className="flex flex-col gap-4 p-4">
          {navbarTabs.map((item) => (
            <NavbarTab
              key={item.id}
              url={item.path}
              text={item.name}
              place="sidebar"
              onNavigate={() => setOpen(false)}
            />
          ))}
        </ul>
      </aside>
      <BackDrop open={open} setOpen={setOpen} />
    </>
  );
};

export default Sidebar;
