import type { Metadata, Viewport } from "next";
import "./globals.css";
import PWAControls from "@/components/PWAControls";
import ContextualHelp from "@/components/ContextualHelp";

export const metadata: Metadata = {
  title: "HotelOS — Hospitality, in perfect rhythm",
  description: "A premium hotel operations workspace for reservations, rooms, front desk, housekeeping, guest services, procurement and property administration.",
  applicationName: "HotelOS",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "HotelOS" },
};
export const viewport: Viewport = {
  themeColor: "#7A2E1E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<PWAControls /><ContextualHelp /></body></html>;
}