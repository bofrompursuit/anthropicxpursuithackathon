import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pigeon of Generosity",
  description: "A deadpan NYC pigeon matches you with a real Queens nonprofit and hands you one volunteer quest.",
  icons: { icon: "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🪶</text></svg>" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#3A3F47" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
