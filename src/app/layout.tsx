import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Scheherazade_New, Silkscreen } from "next/font/google";
import { AuthProvider } from "@/lib/firebase/auth-provider";
import { THEME_BOOT_SCRIPT } from "@/lib/theme/boot-script";
import { ThemeProvider } from "@/lib/theme/theme-provider";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ variable: "--font-plus-jakarta-sans", subsets: ["latin"], display: "swap" });

// Arabic lafal (DESIGN-SYSTEM §4): used with lang="ar" dir="rtl" and line-height 1.6.
const arabic = Scheherazade_New({
  variable: "--font-scheherazade-new",
  weight: ["400", "700"],
  subsets: ["arabic"],
  display: "swap",
});

// Arcade titles and HUD only, so it is not preloaded on every page.
const pixel = Silkscreen({
  variable: "--font-silkscreen",
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Jariyah: dzikir dengan suara",
  description: "Game dzikir dengan suara. Gratis, untuk siapa saja.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script sets data-theme/data-variant before hydration, so the server markup differs on purpose.
    <html
      lang="id"
      suppressHydrationWarning
      className={`${sans.variable} ${arabic.variable} ${pixel.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {/* AuthProvider signs a first visitor in as a guest in the background; no page waits for it to render. */}
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
