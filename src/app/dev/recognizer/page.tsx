import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RecognizerDebug from "./recognizer-debug";

export const metadata: Metadata = { title: "Debug pengenal suara" };

/** Development-only page for trying the recognizer by voice. */
export default function RecognizerDebugPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <RecognizerDebug />;
}
