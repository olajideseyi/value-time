import type { Metadata, Viewport } from "next";
import "./globals.css";
import { InstallAppButton, ReminderEngine } from "@/components/app-capabilities";

export const metadata: Metadata = {
  title: "Value Time — Make every moment count",
  description: "Run your business, organise projects and teams, manage clients, and plan your time in one workspace.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#101a2c",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><ReminderEngine />{children}<InstallAppButton /></body></html>;
}
