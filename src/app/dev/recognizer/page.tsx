import type { Metadata } from "next";
import { Scheherazade_New } from "next/font/google";
import { notFound } from "next/navigation";
import RecognizerDebug from "./recognizer-debug";

// Arabic face from DESIGN-SYSTEM, loaded here so the debug page also checks how harakat render.
const arabic = Scheherazade_New({ weight: ["400", "700"], subsets: ["arabic"], display: "swap" });

export const metadata: Metadata = { title: "Debug pengenal suara" };

/** Development-only page for trying the recognizer by voice. */
export default function RecognizerDebugPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <RecognizerDebug arabicClassName={arabic.className} />;
}
