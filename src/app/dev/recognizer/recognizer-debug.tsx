"use client";

import { useEffect, useRef, useState } from "react";
import { LEVELS } from "@/content/levels";
import { RECOGNIZER_CONFIG } from "@/lib/speech/config";
import { createRecognizerWorker } from "@/lib/speech/create-worker";
import { createRecognizerClient, type MicState, type RecognizerClient } from "@/lib/speech/engine-client";
import type { FromWorker } from "@/lib/speech/protocol";
import { createRecorder } from "@/lib/speech/recorder";
import { checkSupport, type UnsupportedReason } from "@/lib/speech/support";

const STATE_LABEL: Record<MicState, string> = {
  idle: "Belum mulai",
  downloading: "Mengunduh model…",
  "loading-model": "Memuat model…",
  listening: "Mendengarkan",
  paused: "Jeda (mic mati)",
  denied: "Izin mikrofon ditolak",
  "mic-lost": "Mikrofon terputus",
  unsupported: "Browser tidak didukung",
  error: "Terjadi galat",
};

const ERROR_TEXT: Record<Extract<FromWorker, { type: "error" }>["code"], string> = {
  "model-download": "Model gagal diunduh. Periksa koneksi internet, lalu tekan Mulai lagi.",
  "model-load": "Model gagal dimuat di browser ini. Coba muat ulang halaman.",
  internal: "Galat internal pengenal suara. Coba tekan Mulai lagi.",
};

const UNSUPPORTED_TEXT: Record<UnsupportedReason, string> = {
  insecure:
    "Mikrofon hanya bisa dipakai di koneksi aman. Buka lewat HTTPS atau localhost (di HP: npm run dev -- --experimental-https).",
  "no-simd": "Browser ini belum didukung. Pakai Chrome atau Edge versi terbaru di komputer, atau Chrome di Android.",
  "no-worklet": "Browser ini belum didukung. Pakai Chrome atau Edge versi terbaru di komputer, atau Chrome di Android.",
  "no-mic": "Browser ini belum didukung. Pakai Chrome atau Edge versi terbaru di komputer, atau Chrome di Android.",
};

/** RMS shown as a full bar. */
const RMS_FULL = 0.2;

/** Option text longer than this is cut, so a long step does not widen the select past the page. */
const OPTION_MAX_CHARS = 48;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:focus-visible:outline-emerald-400";

const clip = (text: string) => (text.length > OPTION_MAX_CHARS ? `${text.slice(0, OPTION_MAX_CHARS - 1)}…` : text);

const now = () => new Date().toLocaleTimeString("id-ID", { hour12: false });

const mb = (bytes: number) => (bytes / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 });

function stepAt(levelId: number, stepIndex: number) {
  const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
  return { level, step: level.steps[stepIndex] ?? level.steps[0] };
}

export default function RecognizerDebug({ arabicClassName }: { arabicClassName: string }) {
  const [levelId, setLevelId] = useState(1);
  const [stepIndex, setStepIndex] = useState(0);
  const [mic, setMic] = useState<MicState>("idle");
  const [starting, setStarting] = useState(false);
  const [done, setDone] = useState(0);
  const [stepDone, setStepDone] = useState(false);
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [rms, setRms] = useState(0);
  const [errorCode, setErrorCode] = useState<keyof typeof ERROR_TEXT | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [unsupported, setUnsupported] = useState<UnsupportedReason | null>(null);
  const clientRef = useRef<RecognizerClient | null>(null);
  // Step whose events count. Set synchronously in choose(), so late events of the previous step are ignored.
  const stepIdRef = useRef(stepAt(1, 0).step.id);

  useEffect(() => {
    return () => {
      clientRef.current?.dispose();
      clientRef.current = null;
    };
  }, []);

  const { level, step } = stepAt(levelId, stepIndex);
  const total = step.segments ? step.segments.length : step.repeat;
  const nextSegment = step.segments?.[done];
  const shownRms = mic === "listening" ? rms : 0;
  const aboveThreshold = shownRms >= RECOGNIZER_CONFIG.energyThreshold;

  function onEvent(e: FromWorker) {
    if ("stepId" in e && e.stepId !== stepIdRef.current) return; // late event of a step no longer shown
    switch (e.type) {
      case "progress":
        setProgress({ loaded: e.loaded, total: e.total });
        break;
      case "level":
        setRms(e.rms);
        break;
      case "hit":
        setDone(e.count);
        setEvents((l) => [`${now()} bacaan ke-${e.count} terhitung (${e.stepId})`, ...l].slice(0, 8));
        break;
      case "segment":
        setDone(e.segmentIndex + 1);
        setEvents((l) => [`${now()} penggalan ke-${e.segmentIndex + 1} terbaca (${e.stepId})`, ...l].slice(0, 8));
        break;
      case "step-done":
        setStepDone(true);
        setEvents((l) => [`${now()} langkah selesai (${e.stepId})`, ...l].slice(0, 8));
        break;
      case "error":
        setErrorCode(e.code);
        break;
    }
  }

  function client(): RecognizerClient {
    if (!clientRef.current) {
      const c = createRecognizerClient({
        workerFactory: createRecognizerWorker,
        recorder: createRecorder(),
        support: checkSupport,
      });
      c.subscribe((s, e) => {
        setMic(s);
        setStarting(c.starting);
        setUnsupported(c.unsupportedReason);
        if (e) onEvent(e);
      });
      clientRef.current = c;
    }
    return clientRef.current;
  }

  function resetCount() {
    setDone(0);
    setStepDone(false);
    setEvents([]);
  }

  function onStart() {
    setErrorCode(null);
    const from = stepDone ? 0 : done;
    if (stepDone) resetCount();
    void client().start(levelId, stepIndex, from);
  }

  function onStop() {
    clientRef.current?.stop();
    resetCount();
  }

  function choose(nextLevel: number, nextStep: number) {
    stepIdRef.current = stepAt(nextLevel, nextStep).step.id;
    setLevelId(nextLevel);
    setStepIndex(nextStep);
    resetCount();
    // While the model loads the client keeps the latest start as pending, so the new step is the one that begins.
    if (mic === "listening" || mic === "downloading" || mic === "loading-model") {
      void clientRef.current?.start(nextLevel, nextStep, 0);
    }
  }

  const busy = starting || mic === "listening" || mic === "downloading" || mic === "loading-model";

  const selectClass = `w-full min-w-0 rounded border border-zinc-300 bg-white p-2 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 ${FOCUS}`;
  const buttonClass = `min-h-11 flex-1 rounded px-4 py-2 font-medium disabled:opacity-50 sm:flex-none ${FOCUS}`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-6 font-sans sm:min-h-0">
      <header>
        <h1 className="text-2xl font-semibold">Debug pengenal suara</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Halaman khusus pengembangan. Audio diproses di perangkat ini dan tidak dikirim ke mana pun.
        </p>
      </header>

      <section className="flex flex-col gap-3 sm:flex-row">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          Level
          <select
            className={selectClass}
            value={levelId}
            disabled={starting}
            onChange={(e) => choose(Number(e.target.value), 0)}
          >
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id}. {clip(l.title)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          Langkah
          <select
            className={selectClass}
            value={stepIndex}
            disabled={starting}
            onChange={(e) => choose(levelId, Number(e.target.value))}
          >
            {level.steps.map((s, i) => (
              <option key={s.id} value={i}>
                {i + 1}. {clip(s.latin)} ({s.segments ? `${s.segments.length} penggalan` : `${s.repeat}x`})
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* On phones the controls sit at the bottom, within thumb reach, and stay there while scrolling. */}
      <section className="sticky bottom-0 order-last -mx-6 -mb-6 mt-auto flex gap-3 border-t border-zinc-200 bg-white/95 px-6 py-3 dark:border-zinc-800 dark:bg-zinc-950/95 sm:static sm:order-none sm:mx-0 sm:mb-0 sm:mt-0 sm:border-0 sm:bg-transparent sm:p-0 sm:dark:bg-transparent">
        <button
          type="button"
          className={`${buttonClass} bg-emerald-700 text-white`}
          onClick={onStart}
          disabled={busy}
        >
          Mulai
        </button>
        <button
          type="button"
          className={`${buttonClass} bg-amber-400 text-zinc-950`}
          onClick={() => clientRef.current?.pause()}
          disabled={mic !== "listening"}
        >
          Jeda
        </button>
        <button
          type="button"
          className={`${buttonClass} bg-zinc-700 text-white`}
          onClick={onStop}
          disabled={mic === "idle" && !starting}
        >
          Stop
        </button>
      </section>

      <section className="flex flex-col gap-3 rounded border border-zinc-200 p-4 dark:border-zinc-800">
        <p aria-live="polite">
          Status: <strong data-testid="mic-state">{STATE_LABEL[mic]}</strong>{" "}
          <code className="text-xs text-zinc-600 dark:text-zinc-400">({mic})</code>
        </p>
        {mic === "downloading" && progress && (
          <p className="text-sm">
            Mengunduh model: {mb(progress.loaded)}
            {progress.total > 0 ? ` / ${mb(progress.total)}` : ""} MB
          </p>
        )}
        {mic === "denied" && (
          <div className="rounded bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-100">
            <p className="font-medium">Mikrofon tidak diizinkan.</p>
            <p>
              Di komputer: klik ikon gembok di sebelah kiri alamat situs, ubah <em>Mikrofon</em> menjadi{" "}
              <em>Izinkan</em>, lalu muat ulang halaman ini.
            </p>
            <p>
              Di Android: buka menu Chrome → Setelan → Setelan situs → Mikrofon, izinkan situs ini, lalu muat ulang.
            </p>
          </div>
        )}
        {mic === "mic-lost" && (
          <p className="rounded bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
            Sambungkan lagi mikrofon, lalu tekan Mulai.
          </p>
        )}
        {mic === "unsupported" && (
          <p className="rounded bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
            {UNSUPPORTED_TEXT[unsupported ?? "no-simd"]}
          </p>
        )}
        {mic === "error" && errorCode && (
          <p className="rounded bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-100">
            {ERROR_TEXT[errorCode]}
          </p>
        )}

        <p className="text-5xl font-semibold tabular-nums" aria-live="polite" aria-atomic="true">
          {done} / {total}{" "}
          {stepDone && <span className="text-base text-emerald-700 dark:text-emerald-400">selesai</span>}
        </p>
        {step.segments && (
          <div className="flex flex-col gap-1">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {nextSegment ? `Penggalan berikutnya (${done + 1} dari ${total})` : "Semua penggalan sudah terbaca."}
            </p>
            {nextSegment && (
              <>
                <p lang="ar" dir="rtl" className={`${arabicClassName} text-[36px] leading-[1.6]`}>
                  {nextSegment.arabic}
                </p>
                <p className="text-sm italic">{nextSegment.latin}</p>
              </>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Level mic: RMS {shownRms.toFixed(3)},{" "}
            {mic !== "listening"
              ? "mic tidak aktif"
              : aboveThreshold
                ? "di atas ambang (terdengar sebagai suara)"
                : "di bawah ambang (dianggap hening)"}
          </p>
          <div className="relative h-4 w-full overflow-hidden rounded bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full bg-emerald-500 transition-[width] duration-100"
              style={{ width: `${Math.min(1, shownRms / RMS_FULL) * 100}%` }}
            />
            <div
              className="absolute top-0 h-full w-0.5 bg-zinc-950 dark:bg-white"
              style={{ left: `${(RECOGNIZER_CONFIG.energyThreshold / RMS_FULL) * 100}%` }}
              aria-hidden="true"
            />
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Garis tegak = ambang energi {RECOGNIZER_CONFIG.energyThreshold}. Suara di bawah garis tidak diproses.
          </p>
        </div>
      </section>

      <section className="text-sm">
        <h2 className="font-medium">Kejadian terakhir</h2>
        {events.length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">Belum ada.</p>
        ) : (
          <ul className="list-inside list-disc font-mono text-xs">
            {events.map((ev, i) => (
              <li key={`${i}-${ev}`}>{ev}</li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
