import type { Metadata, Viewport } from "next";
import { Google_Sans_Code } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const gsc = Google_Sans_Code({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-gsc" });

export const metadata: Metadata = {
  title: "Hindsight Forge · coding tasks, written in hindsight",
  description: "Turns an unmodified commit of pallets/click into validated Harbor 0.25 coding tasks, and lets you forge new ones live.",
};

export const viewport: Viewport = { colorScheme: "light dark" };

/* Before the first paint: the visitor's saved choice, else the system setting. */
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){document.documentElement.classList.add("dark")}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={gsc.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
