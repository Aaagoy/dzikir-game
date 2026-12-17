"use client";

import { Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { getLevel, levelTotalReadings } from "@/content/levels";
import type { Level, LevelStep } from "@/content/types";
import { Counter } from "@/components/game/counter";
import { DzikirDisplay } from "@/components/game/dzikir-display";
import { FunfactCard } from "@/components/game/funfact-card";
import { HUD } from "@/components/game/hud";
import { FirstLoadNotice } from "@/components/game/first-load-notice";
import { MicIndicator } from "@/components/game/mic-indicator";
import { ProgressTrack } from "@/components/game/progress-track";
import { SkyDecor } from "@/components/game/sky-decor";
import { StartHint } from "@/components/game/start-hint";
import { TrialGate } from "@/components/game/trial-gate";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toast } from "@/components/ui/toast";
import { apiPost, type ApiResult } from "@/lib/api/client";
import { SignInError } from "@/lib/firebase/auth-errors";
import { useAuth } from "@/lib/firebase/auth-provider";
import { clearLeaderboardCache } from "@/lib/firebase/leaderboard-cache";
import { usePlayer } from "@/lib/firebase/use-player";
import { useApplyAccountTheme } from "@/lib/theme/use-account-theme";
import {
  initialPlayState,
  NO_RESEND_CODES,
  playReducer,
  type CompleteResult,
  type PlayEvent,
  type PlayState,
} from "@/lib/game/play-machine";
import { badgeStreak } from "@/lib/game/streak";
import { TRIAL_MAX_LEVEL } from "@/lib/game/unlock";
import { MODEL_URL } from "@/lib/speech/config";
import { createRecognizerWorker } from "@/lib/speech/create-worker";
import { createRecognizerClient, type MicState, type RecognizerClient } from "@/lib/speech/engine-client";
import { isModelCached } from "@/lib/speech/model-cache";
import type { FromWorker } from "@/lib/speech/protocol";
import { createRecorder } from "@/lib/speech/recorder";
import { checkSupport, type UnsupportedReason } from "@/lib/speech/support";
import { useMicPermissionGranted } from "@/lib/speech/use-mic-permission";
import { playFinishChime, prepareFinishChime, releaseFinishChime, useFinishSound } from "@/lib/sound/finish-chime";
import { markPlayed } from "@/lib/play-history";
import { useWibToday } from "@/lib/time/use-wib-today";

/** The plane reaches the finish before the funfact card rises (DESIGN-SYSTEM §8). */
const FINISH_MS = 600;
const VIBRATE_MS = 15;

/** Mic states in which the mic is on, or about to be: the player can pause. */
const MIC_RUNNING: readonly MicState[] = ["downloading", "loading-model", "listening"];

type WorkerErrorCode = Extract<FromWorker, { type: "error" }>["code"];

const WORKER_ERROR_TEXT: Record<WorkerErrorCode, string> = {
  "model-download": "Pengenal suara gagal diunduh. Periksa koneksi internet, lalu tekan Lanjut.",
  "model-load": "Pengenal suara gagal dimuat di browser ini. Coba muat ulang halaman.",
  internal: "Pengenal suara mengalami gangguan. Tekan Lanjut untuk mencoba lagi.",
};

const UNSUPPORTED_TEXT: Record<UnsupportedReason, string> = {
  insecure: "Mikrofon hanya bisa dipakai lewat koneksi aman (HTTPS). Buka situs ini lewat alamat https://.",
  "no-simd": "Browser ini belum didukung. Pakai Chrome atau Edge versi terbaru di komputer, atau Chrome di Android.",
  "no-worklet": "Browser ini belum didukung. Pakai Chrome atau Edge versi terbaru di komputer, atau Chrome di Android.",
  "no-mic": "Browser ini belum didukung. Pakai Chrome atau Edge versi terbaru di komputer, atau Chrome di Android.",
};

/** One line per device, so the steps can be followed one at a time. */
const MIC_DENIED_LINES = [
  "Di komputer: klik ikon gembok di sebelah kiri alamat situs, lalu izinkan Mikrofon.",
  "Di Android: buka menu Chrome, Setelan, Setelan situs, Mikrofon.",
  "Lalu tekan Muat ulang.",
];

/** Client-side code: no user, and signing in as a guest failed again (`getIdToken` threw `SignInError`). */
const SIGN_IN_FAILED = "SIGN_IN_FAILED";
/** Same words as the map's sign-in failure: only a reload helps. */
const SIGN_IN_FAILED_TEXT = "Tidak bisa masuk sebagai tamu. Muat ulang halaman. Kalau masih gagal, periksa koneksi internet.";

const START_ERROR_TEXT: Record<string, string> = {
  NETWORK: "Tidak ada koneksi. Periksa internet, lalu coba lagi.",
  UNAUTHENTICATED: "Sesi tamu belum siap. Muat ulang halaman, lalu coba lagi.",
};
const START_ERROR_FALLBACK = "Terjadi gangguan saat memulai level. Coba lagi.";

const COMPLETE_ERROR_TEXT: Record<string, string> = {
  TOO_FAST: "Bacaanmu terlalu cepat untuk dihitung. Coba ulangi dengan tenang.",
  RUN_NOT_FOUND: "Sesi level ini sudah tidak berlaku. Mulai lagi, ya.",
  NETWORK: "Hasilmu belum terkirim karena tidak ada koneksi. Periksa internet, lalu kirim lagi.",
  UNAUTHENTICATED: "Hasilmu belum terkirim karena sesi tamu belum siap. Coba kirim lagi.",
};
/** Any other failure (INTERNAL, a gateway error page, ...): the server keeps the run, so resending is safe (R8, R9). */
const COMPLETE_ERROR_FALLBACK = "Hasilmu belum tersimpan karena ada gangguan. Coba kirim lagi sebentar lagi.";

const stepUnits = (step: LevelStep) => (step.segments ? step.segments.length : step.repeat);

/** Readings done across the whole level: every finished step plus the current one. */
function readingsDone(level: Level, state: PlayState): number {
  if (state.phase === "finishing" || state.phase === "done") return levelTotalReadings(level);
  return level.steps.slice(0, state.stepIndex).reduce((sum, s) => sum + stepUnits(s), 0) + state.done;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function vibrate() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(VIBRATE_MS);
}

/**
 * The play screen of one level. The reducer (play-machine) owns the game state; this component turns its phase
 * changes into recognizer and API calls: playing -> client.start, a new step -> client.start(step, 0),
 * finishing -> client.stop then POST complete, done -> the finish chime (mic already off). Only "a reading was
 * recognised" events reach it from the worker.
 */
export function PlayScreen({ levelId }: { levelId: number }) {
  const level = getLevel(levelId);
  if (!level) throw new Error(`Unknown level ${levelId}`);
  return <PlayLevel level={level} />;
}

function PlayLevel({ level }: { level: Level }) {
  const router = useRouter();
  const { ready, isGuest, getIdToken } = useAuth();
  const { player } = usePlayer();
  useApplyAccountTheme(player);
  const reduceMotion = useReducedMotion();
  const sound = useFinishSound();
  const micGranted = useMicPermissionGranted();
  const [state, reactDispatch] = useReducer(playReducer, level, initialPlayState);
  const [mic, setMic] = useState<MicState>("idle");
  const [micStarting, setMicStarting] = useState(false);
  const [rms, setRms] = useState(0);
  const [download, setDownload] = useState<{ loaded: number; total: number } | undefined>(undefined);
  const [workerError, setWorkerError] = useState<WorkerErrorCode | null>(null);
  const [unsupported, setUnsupported] = useState<UnsupportedReason | null>(null);
  // The model was not in the cache at the last start: the first load is slow, so the screen asks for patience.
  const [firstLoad, setFirstLoad] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const clientRef = useRef<RecognizerClient | null>(null);
  // Values for effects keyed on phase only.
  const live = useRef({ done: state.done, reduceMotion, soundOn: sound.enabled });
  // The reducer state after every event dispatched so far, ahead of React's render. Every dispatch goes through the same
  // pure reducer in the same order, so it always equals the state React will render. Worker messages can arrive back to
  // back before a re-render, so "did this reading count?" is answered here, not from the last rendered state.
  const latest = useRef(state);
  const dispatch = useCallback((event: PlayEvent) => {
    latest.current = playReducer(latest.current, event);
    reactDispatch(event);
  }, []);
  // Bumped each time the page is hidden (Next keeps left pages in <Activity mode="hidden">) or unmounted. A start or
  // model check lands only if no hide came between its begin and its answer, so an old answer never starts a level.
  const generation = useRef(0);

  useLayoutEffect(() => {
    live.current = { done: state.done, reduceMotion, soundOn: sound.enabled };
  });

  const getClient = useCallback((): RecognizerClient => {
    if (!clientRef.current) {
      const c = createRecognizerClient({
        workerFactory: createRecognizerWorker,
        recorder: createRecorder(),
        support: checkSupport,
      });
      c.subscribe((s, e) => {
        setMic(s);
        setMicStarting(c.starting);
        setUnsupported(c.unsupportedReason);
        if (s === "listening") {
          setWorkerError(null);
          setFirstLoad(false); // loaded: later starts read the model from the cache
        }
        if (!e) return;
        switch (e.type) {
          case "progress":
            setDownload({ loaded: e.loaded, total: e.total });
            break;
          case "level":
            setRms(e.rms);
            break;
          case "hit":
          case "segment": {
            const before = latest.current;
            dispatch(e);
            if (latest.current !== before) vibrate(); // the reducer counted it (current step, level running)
            break;
          }
          case "step-done":
            dispatch(e);
            break;
          case "error":
            setWorkerError(e.code);
            break;
        }
      });
      clientRef.current = c;
    }
    return clientRef.current;
  }, [dispatch]);

  // Leaving the page (unmount, or Next hiding it in <Activity> under cacheComponents): mic off, worker gone, and the
  // level back to "ready". A hidden page keeps its state and re-runs its effects when shown, so without this reset a
  // return would turn the mic on by itself with the old count, or resend a result that was already being sent.
  // A layout-effect cleanup runs before Activity hides the page (Next docs, "Preserving UI state").
  useLayoutEffect(() => {
    return () => {
      generation.current += 1;
      clientRef.current?.dispose();
      clientRef.current = null;
      releaseFinishChime();
      dispatch({ type: "retry" });
      setFirstLoad(false);
      setPreparing(false);
      setMic("idle");
      setMicStarting(false);
      setRms(0);
      setDownload(undefined);
      setWorkerError(null);
    };
  }, [dispatch]);

  const post = useCallback(
    async <T,>(path: string, body: unknown): Promise<ApiResult<T>> => {
      let token: string;
      try {
        token = await getIdToken();
      } catch (err) {
        return { ok: false, error: { code: err instanceof SignInError ? SIGN_IN_FAILED : "NETWORK", message: "" } };
      }
      return apiPost<T>(path, body, token);
    },
    [getIdToken],
  );

  // Playing (after the run starts, on resume, or on a new step): the mic listens for the current step.
  useEffect(() => {
    if (state.phase !== "playing") return;
    void getClient().start(level.id, state.stepIndex, live.current.done);
  }, [state.phase, state.stepIndex, level.id, getClient]);

  // Finishing: mic off, then the server checks and records the run. Runs again on "Coba kirim lagi".
  useEffect(() => {
    if (state.phase !== "finishing" || !state.runId) return;
    const runId = state.runId;
    clientRef.current?.stop();
    let cancelled = false;
    void (async () => {
      const [result] = await Promise.all([
        post<CompleteResult>(`/api/runs/${runId}/complete`, {}),
        delay(live.current.reduceMotion ? 0 : FINISH_MS),
      ]);
      // Recorded: the streak and total on the leaderboard changed, so the kept board is dropped (even if hidden meanwhile).
      if (result.ok) {
        clearLeaderboardCache();
        markPlayed(); // from now on the home page's "Main sekarang" leads to the map
      }
      if (cancelled) return;
      dispatch(result.ok ? { type: "complete-ok", result: result.data } : { type: "complete-failed", code: result.error.code });
    })();
    return () => {
      cancelled = true;
    };
  }, [state.phase, state.runId, post, dispatch]);

  // Done (the server recorded the run): the finish chime, once, only with the mic off and the sound switched on.
  // The finishing effect already called client.stop(); this check makes sure no restart crept in meanwhile.
  useEffect(() => {
    if (state.phase !== "done" || !live.current.soundOn) return;
    const c = clientRef.current;
    if (c && (c.starting || MIC_RUNNING.includes(c.state))) return;
    playFinishChime();
  }, [state.phase]);

  /** Inside a click: make the chime's audio context now, so autoplay rules let it play at the finish. */
  const prepareSound = useCallback(() => {
    if (live.current.soundOn) prepareFinishChime();
  }, []);

  const beginRun = useCallback(async () => {
    const gen = generation.current;
    dispatch({ type: "start" });
    const result = await post<{ runId: string }>("/api/runs", { levelId: level.id });
    if (gen !== generation.current) return; // hidden meanwhile: the level was reset; the server run simply expires
    dispatch(result.ok ? { type: "run-started", runId: result.data.runId } : { type: "run-failed", code: result.error.code });
  }, [level.id, post, dispatch]);

  async function onStart() {
    prepareSound(); // before any await: still inside the click
    const gen = generation.current;
    setPreparing(true);
    const cached = await isModelCached(MODEL_URL);
    if (gen !== generation.current) return; // hidden meanwhile: the hide already reset the screen
    setPreparing(false);
    setFirstLoad(!cached);
    void beginRun();
  }

  function onPause() {
    clientRef.current?.pause();
    dispatch({ type: "pause" });
  }

  function onResume() {
    if (state.phase === "paused") dispatch({ type: "resume" }); // the playing effect starts the mic
    else void getClient().start(level.id, state.stepIndex, state.done); // the mic went off on its own
  }

  function onRestart() {
    prepareSound();
    dispatch({ type: "retry" });
    void beginRun();
  }

  const today = useWibToday();
  const streak = player && today ? badgeStreak(player.streak, today) : undefined;
  const header = <HUD title={`Lv ${level.id} · ${level.title}`} backHref="/main" streak={streak} />;

  if (level.id > TRIAL_MAX_LEVEL && (!ready || isGuest)) {
    return (
      <Frame header={header}>
        {ready ? (
          <TrialGate variant="locked" />
        ) : (
          <p role="status" className="text-center text-base text-ink-muted">
            Memuat…
          </p>
        )}
      </Frame>
    );
  }

  if (state.phase === "blocked") {
    return (
      <Frame header={header}>
        {state.errorCode === "TRIAL_LIMIT" ? (
          <TrialGate variant="locked" />
        ) : (
          <Card className="flex flex-col gap-4">
            <p className="text-base">Level ini belum terbuka. Selesaikan level sebelumnya dulu.</p>
            <Link href="/main" className={buttonClasses("primary")}>
              Ke peta level
            </Link>
          </Card>
        )}
      </Frame>
    );
  }

  const step = level.steps[state.stepIndex];
  const stepTotal = stepUnits(step);
  const finished = state.phase === "finishing" || state.phase === "done";
  const multiStep = level.steps.length > 1;
  const stepLabel = multiStep ? `Bagian ${state.stepIndex + 1} dari ${level.steps.length}` : undefined;
  const active = state.phase === "playing" || state.phase === "paused";
  const micRunning = state.phase === "playing" && (micStarting || MIC_RUNNING.includes(mic));
  // From the click until the recognizer listens: the run starting on the server, then the model loading.
  const loadingFirstTime =
    firstLoad &&
    (state.phase === "starting" ||
      (state.phase === "playing" && (micStarting || mic === "downloading" || mic === "loading-model")));

  return (
    <Frame header={header}>
      <div className="pt-[6dvh]">
        <ProgressTrack index={readingsDone(level, state)} total={levelTotalReadings(level)} />
      </div>

      {state.phase === "done" && state.result ? (
        <Finished
          level={level}
          result={state.result}
          trialEnded={isGuest && level.id === TRIAL_MAX_LEVEL}
          onNext={() => router.push(`/main/${level.id + 1}`)}
          onRetry={() => dispatch({ type: "retry" })}
          soundOn={sound.enabled}
          onSoundChange={sound.setEnabled}
        />
      ) : (
        <>
          {/* The reading sits in the middle of the free space; the controls stay at the bottom, within thumb reach. */}
          <div className="flex flex-1 flex-col justify-center gap-6">
            <DzikirDisplay step={step} done={finished ? stepTotal : state.done} stepLabel={stepLabel} />
            <Counter done={finished ? stepTotal : state.done} total={stepTotal} finished={finished} />
          </div>

          <div className="mx-auto flex w-full max-w-phone flex-col gap-3">
            {state.phase === "failed" && (
              <FailedPanel
                state={state}
                onRetrySend={() => dispatch({ type: "complete-retry" })}
                onReset={() => dispatch({ type: "retry" })}
                onRestart={onRestart}
              />
            )}

            {active && <MicProblem mic={mic} unsupported={unsupported} workerError={workerError} />}

            {loadingFirstTime && <FirstLoadNotice progress={download} />}

            {state.phase === "ready" && <StartHint step={step} askMic={!micGranted} />}

            {(state.phase === "ready" || state.phase === "starting") && (
              <Button
                variant="primary"
                className="w-full"
                onClick={onStart}
                // Until the sign-in is known: a spinner and words, not a faded button with no reason.
                loading={!ready || preparing || state.phase === "starting"}
              >
                {ready && <Play aria-hidden="true" className="size-5" />}
                {ready ? "Mulai" : "Menyiapkan…"}
              </Button>
            )}

            {active && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <MicIndicator state={state.phase === "paused" && mic === "idle" ? "paused" : mic} rms={rms} progress={download} />
                {micRunning ? (
                  <Button variant="secondary" onClick={onPause}>
                    <Pause aria-hidden="true" className="size-5" />
                    Jeda
                  </Button>
                ) : mic === "denied" ? (
                  // Only a reload picks up a permission changed in the browser settings.
                  <Button variant="primary" onClick={() => window.location.reload()}>
                    <RotateCw aria-hidden="true" className="size-5" />
                    Muat ulang
                  </Button>
                ) : (
                  <Button variant="primary" onClick={onResume} loading={micStarting}>
                    <Play aria-hidden="true" className="size-5" />
                    Lanjut
                  </Button>
                )}
              </div>
            )}

            {state.phase === "finishing" && (
              <p role="status" className="text-center text-sm font-semibold text-ink">
                Menyimpan hasil…
              </p>
            )}
          </div>
        </>
      )}
    </Frame>
  );
}

/**
 * The play screen over the theme's sky decoration (DESIGN-SYSTEM §6): the header spans the app width, the track and the
 * reading a wider centre column on a laptop, and the controls stay a phone-wide column under them.
 */
function Frame({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-app flex-col">
      <SkyDecor />
      <div className="relative flex flex-1 flex-col">
        {header}
        <div className="mx-auto flex w-full max-w-read flex-1 flex-col gap-6 px-4 pt-2 pb-8 lg:pb-12">{children}</div>
      </div>
    </main>
  );
}

function Finished({
  level,
  result,
  trialEnded,
  onNext,
  onRetry,
  soundOn,
  onSoundChange,
}: {
  level: Level;
  result: CompleteResult;
  trialEnded: boolean;
  onNext(): void;
  onRetry(): void;
  soundOn: boolean;
  onSoundChange(on: boolean): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hasNext = result.nextLevelUnlocked && getLevel(level.id + 1) !== undefined;

  useEffect(() => {
    ref.current?.focus(); // the card replaces the controls the player was on
  }, []);

  return (
    <div ref={ref} tabIndex={-1} className="flex flex-col gap-4 outline-none">
      <FunfactCard level={level} onNext={hasNext ? onNext : undefined} onRetry={onRetry} trialEnded={trialEnded} />
      {trialEnded && <TrialGate variant="after-level-3" />}
      <SoundToggle on={soundOn} onChange={onSoundChange} />
    </div>
  );
}

/** "Suara finis" as a small ghost switch under the funfact card (the same setting as on the profile). */
function SoundToggle({ on, onChange }: { on: boolean; onChange(on: boolean): void }) {
  const Icon = on ? Volume2 : VolumeX;
  return (
    <Button
      variant="ghost"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="self-center px-3 text-sm"
    >
      <Icon aria-hidden="true" className="size-5" />
      <span>Suara finis</span>
      <span aria-hidden="true" className="font-normal text-ink-muted">
        {on ? "Nyala" : "Mati"}
      </span>
    </Button>
  );
}

function FailedPanel({
  state,
  onRetrySend,
  onReset,
  onRestart,
}: {
  state: PlayState;
  onRetrySend(): void;
  onReset(): void;
  onRestart(): void;
}) {
  const code = state.errorCode ?? "";
  if (code === SIGN_IN_FAILED) return <Toast kind="error">{SIGN_IN_FAILED_TEXT}</Toast>;
  if (state.runId === null) {
    // POST /api/runs failed: nothing started on the server yet.
    return (
      <>
        <Toast kind="error">{START_ERROR_TEXT[code] ?? START_ERROR_FALLBACK}</Toast>
        <Button variant="primary" className="w-full" onClick={onRestart}>
          <RotateCcw aria-hidden="true" className="size-5" />
          Coba lagi
        </Button>
      </>
    );
  }
  return (
    <>
      <Toast kind="error">{COMPLETE_ERROR_TEXT[code] ?? COMPLETE_ERROR_FALLBACK}</Toast>
      {!NO_RESEND_CODES.includes(code) ? (
        <Button variant="primary" className="w-full" onClick={onRetrySend}>
          Coba kirim lagi
        </Button>
      ) : code === "RUN_NOT_FOUND" ? (
        <Button variant="primary" className="w-full" onClick={onRestart}>
          <RotateCcw aria-hidden="true" className="size-5" />
          Mulai lagi
        </Button>
      ) : (
        <Button variant="primary" className="w-full" onClick={onReset}>
          <RotateCcw aria-hidden="true" className="size-5" />
          Ulangi
        </Button>
      )}
    </>
  );
}

/** Why the mic is off and what to do, in words (the indicator only names the state). */
function MicProblem({
  mic,
  unsupported,
  workerError,
}: {
  mic: MicState;
  unsupported: UnsupportedReason | null;
  workerError: WorkerErrorCode | null;
}) {
  if (mic === "denied") {
    return (
      <Toast kind="error">
        <span className="block font-semibold">Mikrofon tidak diizinkan.</span>
        {MIC_DENIED_LINES.map((line) => (
          <span key={line} className="mt-1.5 block">
            {line}
          </span>
        ))}
      </Toast>
    );
  }
  if (mic === "mic-lost") return <Toast kind="error">Mikrofon terputus. Sambungkan lagi, lalu tekan Lanjut.</Toast>;
  if (mic === "unsupported") return <Toast kind="error">{UNSUPPORTED_TEXT[unsupported ?? "no-simd"]}</Toast>;
  if (mic === "error") {
    return <Toast kind="error">{workerError ? WORKER_ERROR_TEXT[workerError] : WORKER_ERROR_TEXT.internal}</Toast>;
  }
  return null;
}
