import { existsSync, readFileSync } from "node:fs";
import * as ortNode from "onnxruntime-node";
import { createScorer, isValidPhonemes } from "@/lib/speech/scorer";
import { getLevel, LEVELS, levelTotalReadings } from "./levels";

const MODEL_PATH = "public/models/zipformer_a0w_ep1_a05.int8.onnx";
const hasModel = existsSync(MODEL_PATH);

const allPhonemes = () =>
  LEVELS.flatMap((l) => l.steps).flatMap((st) => (st.segments ? st.segments.map((g) => g.phonemes) : [st.phonemes!]));

test("ada 20 level dengan id 1..20 berurutan", () => {
  expect(LEVELS.map((l) => l.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
});
test("hanya level 1–3 yang trial", () => {
  expect(LEVELS.filter((l) => l.trial).map((l) => l.id)).toEqual([1, 2, 3]);
});
test("bab sesuai file riset", () => {
  const ch = (id: number) => getLevel(id)!.chapter;
  expect([1, 7, 8, 12, 13, 17, 18, 20].map(ch)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
});
test("level target-game punya note", () => {
  for (const l of LEVELS.filter((l) => l.targetIsGameOnly)) expect(l.funfact.note).toBeTruthy();
  expect(LEVELS.filter((l) => l.targetIsGameOnly).map((l) => l.id)).toEqual([13, 14, 15, 16, 17]);
});
test("setiap step punya repeat ≥ 1 dan tepat satu dari phonemes/segments", () => {
  for (const s of LEVELS.flatMap((l) => l.steps)) {
    expect(s.repeat).toBeGreaterThanOrEqual(1);
    expect(Boolean(s.phonemes !== undefined) !== Boolean(s.segments)).toBe(true);
    if (s.segments) expect(s.repeat).toBe(1);
  }
});
test("total bacaan level", () => {
  expect(levelTotalReadings(getLevel(1)!)).toBe(33);
  expect(levelTotalReadings(getLevel(3)!)).toBe(34); // 33 takbir + 1 tahlil
  expect(levelTotalReadings(getLevel(4)!)).toBe(4); // 3 istighfar + 1 antas-salam
  expect(levelTotalReadings(getLevel(20)!)).toBe(100);
});
test("setiap funfact punya rujukan", () => {
  for (const l of LEVELS) expect(l.funfact.references.length).toBeGreaterThan(0);
});
test("jumlah segmen ayat Qur'an", () => {
  expect(levelTotalReadings(getLevel(5)!)).toBe(10);
  expect(levelTotalReadings(getLevel(7)!)).toBe(15);
  expect(getLevel(7)!.steps.map((s) => s.segments!.length)).toEqual([4, 5, 6]);
});

test("semua fonem terisi dan memakai aksara fonem Tilawa", () => {
  for (const p of allPhonemes()) expect(isValidPhonemes(p)).toBe(true);
});
test.skipIf(!hasModel)(
  "semua fonem valid di kosakata model",
  async () => {
    const s = await createScorer(ortNode, readFileSync(MODEL_PATH));
    for (const st of LEVELS.flatMap((l) => l.steps))
      for (const p of st.segments ? st.segments.map((g) => g.phonemes) : [st.phonemes!])
        expect(s.isValidPhonemes(p) && p.length > 0).toBe(true);
  },
  60_000,
);
