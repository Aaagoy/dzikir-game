/** Browser only: spawns the recognizer worker as a module worker (bundled by Next/Turbopack). */
export function createRecognizerWorker(): Worker {
  return new Worker(new URL("../../workers/recognizer.worker.ts", import.meta.url), { type: "module" });
}
