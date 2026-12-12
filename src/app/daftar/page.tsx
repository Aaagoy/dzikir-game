import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Daftar | Jariyah" };

/** Placeholder until registration lands (Rencana 3). */
export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center px-4 py-10">
      <Card className="flex flex-col gap-4">
        <h1 className="text-xl font-bold theme-arcade:font-pixel theme-arcade:text-lg">Daftar</h1>
        <p className="text-base">
          Pendaftaran segera hadir. Progresmu aman tersimpan di perangkat ini sebagai tamu.
        </p>
        <Link href="/main" className={buttonClasses("secondary", "self-start")}>
          <ArrowLeft aria-hidden="true" className="size-5" />
          Kembali ke peta level
        </Link>
      </Card>
    </main>
  );
}
