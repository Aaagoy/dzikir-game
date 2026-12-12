import { getLevel } from "@/content/levels";

/** Level id from a URL segment: a plain decimal id of an existing level (1-20), else null. */
export function parseLevelId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return getLevel(id) ? id : null;
}
