import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ComponentShowcase from "./showcase";

export const metadata: Metadata = { title: "Dev: komponen game" };

/** Development-only page that renders every game component in every state, for visual checks per theme. */
export default function ComponentShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ComponentShowcase />;
}
