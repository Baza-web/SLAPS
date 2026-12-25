import {
  SquaresFourIcon,
  UsersIcon,
  IdentificationCardIcon,
  UsersThreeIcon,
  KanbanIcon,
  CalendarCheckIcon,
  WalletIcon,
  ReceiptIcon,
  MoneyIcon,
  HandshakeIcon,
  GlobeHemisphereWestIcon,
  CrownIcon,
  MapPinLineIcon,
  SlidersHorizontalIcon,
  UserGearIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { SessionPayload } from "@/lib/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: SquaresFourIcon },
  { href: "/team", label: "Our Team", icon: IdentificationCardIcon },
  { href: "/presidency", label: "Presidency", icon: CrownIcon },
  { href: "/members", label: "Members", icon: UsersIcon },
  { href: "/groups", label: "Groups", icon: UsersThreeIcon },
  { href: "/projects", label: "Projects & Tasks", icon: KanbanIcon },
  { href: "/events", label: "Events", icon: CalendarCheckIcon },
  { href: "/attendance", label: "Attendance", icon: MapPinLineIcon },
  { href: "/dues", label: "Dues", icon: ReceiptIcon },
  { href: "/accounts", label: "Accounts", icon: WalletIcon },
  { href: "/expenses", label: "Expenses", icon: MoneyIcon },
  { href: "/federation", label: "ASA Federation", icon: HandshakeIcon },
] as const;

const ADMIN_NAV = [
  { href: "/hierarchy", label: "Hierarchy", icon: SlidersHorizontalIcon },
  { href: "/users", label: "Staff Accounts", icon: UserGearIcon },
] as const;

const SUPER_ADMIN_NAV = [
  { href: "/platform", label: "Platform", icon: GlobeHemisphereWestIcon },
] as const;

/** The pages this person may open, in menu order. The side menu and the phone menu both use it. */
export function navFor(role: SessionPayload["role"]) {
  return [
    ...NAV,
    ...(role === "ADMIN" || role === "SUPER_ADMIN" ? ADMIN_NAV : []),
    ...(role === "SUPER_ADMIN" ? SUPER_ADMIN_NAV : []),
  ];
}
