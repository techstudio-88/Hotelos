import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HotelOS — Hospitality, in perfect rhythm",
  description: "A premium hotel operations workspace for reservations, rooms, front desk, housekeeping, guest services, procurement and property administration.",
  applicationName: "HotelOS",
  icons: { icon: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "HotelOS" },
};
export const viewport: Viewport = {
  themeColor: "#111f2c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}