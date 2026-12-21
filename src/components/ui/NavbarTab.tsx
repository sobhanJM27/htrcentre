import { NavLink } from "react-router-dom";

type Props = {
  url: string;
  text: string;
  place: "navbar" | "sidebar";
  onNavigate?: () => void;
};

const NavbarTab = ({ url, text, place, onNavigate }: Props) => {
  return (
    <li className="font-medium">
      <NavLink
        to={url}
        onClick={onNavigate}
        className={({ isActive }) =>
          `${place === "sidebar" ? "block py-2 " : ""}${isActive
            ? "text-primary border-b-2 border-primary transition duration-300 rounded-sm"
            : "text-muted-foreground border-b-2 border-transparent"}`
        }
      >
        {place === "navbar" ? (
          text
        ) : (
          <>
            <span>{text}</span>
          </>
        )}
      </NavLink>
    </li>
  );
};

export default NavbarTab;
