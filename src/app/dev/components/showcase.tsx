"use client";

import { useState, type ReactNode } from "react";
import { getLevel } from "@/content/levels";
import type { Level } from "@/content/types";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toast } from "@/components/ui/toast";
import { Character } from "@/components/game/character";
import { Counter } from "@/components/game/counter";
import { DzikirDisplay } from "@/components/game/dzikir-display";
import { FinishMarker } from "@/components/game/finish-marker";
import { FunfactCard } from "@/components/game/funfact-card";
import { HUD } from "@/components/game/hud";
import { LevelMap } from "@/components/game/level-map";
import { MicIndicator } from "@/components/game/mic-indicator";
import { ModelDownloadDialog } from "@/components/game/model-download-dialog";
import { ProgressTrack } from "@/components/game/progress-track";
import { SkyDecor } from "@/components/game/sky-decor";
import { ThemePicker } from "@/components/game/theme-picker";
import { TrialGate } from "@/components/game/trial-gate";
import { EMPTY_STREAK } from "@/lib/game/streak";
import type { MicState } from "@/lib/speech/engine-client";

const MIC_STATES: MicState[] = ["idle", "downloading", "loading-model", "listening", "paused", "denied", "unsupported", "error", "mic-lost"];

function level(id: number): Level {
  const l = getLevel(id);
  if (!l) throw new Error(`no level ${id}`);
  return l;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

export default function ComponentShowcase() {
  const lv1 = level(1);
  const lv3 = level(3);
  const lv5 = level(5);
  const [done, setDone] = useState(12);
  const [segDone, setSegDone] = useState(3);
  const [dialog, setDialog] = useState(false);
  const [rms, setRms] = useState(0.08);
  const total = lv1.steps[0].repeat;

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-10 px-4 py-6">
      <Section title="ThemePicker">
        <ThemePicker />
      </Section>

      <Section title="Layar main (rakitan)">
        <div className="relative flex min-h-[640px] flex-col overflow-hidden rounded-card border-(length:--border-width) border-surface-border">
          <SkyDecor />
          <div className="relative flex flex-1 flex-col gap-6 pb-16">
            <HUD title={`Lv 1 · ${lv1.title}`} backHref="/dev/components" streak={4} />
            <div className="px-4 pt-16">
              <ProgressTrack index={done} total={total} />
            </div>
            <div className="px-4">
              <DzikirDisplay step={lv1.steps[0]} done={done} />
            </div>
            <Counter done={done} total={total} finished={done >= total} />
            <div className="flex justify-center gap-3 px-4">
              <MicIndicator state="listening" rms={rms} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setDone((d) => Math.min(total, d + 1))}>+1</Button>
          <Button variant="secondary" onClick={() => setDone(total)}>Selesai</Button>
          <Button variant="ghost" onClick={() => setDone(0)}>Nol</Button>
          <Button variant="ghost" onClick={() => setRms((r) => (r > 0.15 ? 0 : r + 0.06))}>rms {rms.toFixed(2)}</Button>
        </div>
      </Section>

      <Section title="HUD tanpa streak / streak 0">
        <HUD title="Peta level" backHref="/dev/components" />
        <HUD title={`Lv 20 · ${level(20).title}`} backHref="/dev/components" streak={0} />
      </Section>

      <Section title="ProgressTrack 0, 1/3, penuh">
        <ProgressTrack index={0} total={33} />
        <ProgressTrack index={11} total={33} />
        <ProgressTrack index={33} total={33} />
      </Section>

      <Section title="Character + FinishMarker per tema (tetap)">
        <div className="grid grid-cols-3 gap-2">
          {(["fajar", "malam", "arcade"] as const).map((t) => (
            <div key={t} data-theme={t} data-variant="day" className="flex flex-col items-center gap-2 rounded-card bg-linear-to-b from-sky-top to-sky-bottom p-3">
              <Character theme={t} />
              <FinishMarker theme={t} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="DzikirDisplay multi-bagian (label)">
        <DzikirDisplay step={lv3.steps[1] ?? lv3.steps[0]} done={2} stepLabel={`Bagian 2 dari ${lv3.steps.length} · ${lv3.title}`} />
      </Section>

      <Section title="DzikirDisplay bersegmen (Ayat Kursi)">
        <DzikirDisplay step={lv5.steps[0]} done={segDone} />
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setSegDone((d) => Math.min(lv5.steps[0].segments!.length, d + 1))}>Penggalan +1</Button>
          <Button variant="ghost" onClick={() => setSegDone(0)}>Awal</Button>
        </div>
      </Section>

      <Section title="Counter: 100 berjalan, selesai">
        <Counter done={57} total={100} finished={false} />
        <Counter done={33} total={33} finished />
      </Section>

      <Section title="MicIndicator, 9 state">
        <div className="flex flex-col items-start gap-2">
          {MIC_STATES.map((s) => (
            <MicIndicator key={s} state={s} rms={0.12} progress={{ loaded: 29, total: 69 }} />
          ))}
        </div>
      </Section>

      <Section title="Button">
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">Mulai</Button>
          <Button variant="secondary">Jeda</Button>
          <Button variant="ghost">Nanti saja</Button>
          <Button variant="primary" disabled>Nonaktif</Button>
          <Button variant="primary" loading>Memuat</Button>
          <a href="#" className={buttonClasses("secondary")}>Link tombol</a>
        </div>
      </Section>

      <Section title="Card, Toast">
        <Card>Kartu biasa</Card>
        <Card highlighted>Kartu disorot</Card>
        <Toast kind="info">Model sedang disiapkan.</Toast>
        <Toast kind="success" onClose={() => {}}>Progres tersimpan.</Toast>
        <Toast kind="error" onClose={() => {}}>Gagal mengirim. Periksa koneksi lalu coba lagi.</Toast>
      </Section>

      <Section title="FunfactCard: biasa, target game, trial selesai">
        <FunfactCard level={lv1} onNext={() => {}} onRetry={() => {}} />
        <FunfactCard level={level(13)} onNext={() => {}} onRetry={() => {}} />
        <FunfactCard level={lv3} onNext={() => {}} onRetry={() => {}} trialEnded />
      </Section>

      <Section title="TrialGate">
        <TrialGate variant="after-level-3" />
        <TrialGate variant="locked" />
      </Section>

      <Section title="ModelDownloadDialog">
        <Button variant="secondary" onClick={() => setDialog(true)}>Buka dialog</Button>
        <ModelDownloadDialog open={dialog} sizeMb={69} onConfirm={() => setDialog(false)} onCancel={() => setDialog(false)} />
      </Section>

      <Section title="LevelMap: tamu selesai Lv 1-2">
        <LevelMap player={{ completedIds: [1, 2], streak: EMPTY_STREAK, totalReadings: 0, isGuest: true }} onOpenFunfact={() => {}} />
      </Section>

      <Section title="LevelMap: terdaftar selesai Lv 1-6">
        <LevelMap player={{ completedIds: [1, 2, 3, 4, 5, 6], streak: EMPTY_STREAK, totalReadings: 0, isGuest: false }} onOpenFunfact={() => {}} />
      </Section>
    </main>
  );
}
