export type Segment = {
  arabic: string;
  latin: string;
  phonemes: string; // Tilawa phonemes, filled by the builder
};

export type LevelStep = {
  id: string; // e.g. "lv3-takbir"
  arabic: string;
  latin: string;
  meaning: string;
  repeat: number; // how many times it is read (1 for long recitations)
  phonemes?: string; // for short repeated dhikr
  segments?: Segment[]; // for long recitations: ordered pieces that must be recognised
  minMsPerRep: number; // plausible minimum duration per reading, used by the server
};

export type Level = {
  id: number; // 1..20, also the order
  chapter: 1 | 2 | 3 | 4;
  title: string;
  trial: boolean; // true for levels 1..3
  timeHint: "after-salah" | "after-subuh" | "after-maghrib" | "morning-evening" | "daily";
  steps: LevelStep[];
  targetIsGameOnly: boolean; // levels marked * in the research file
  funfact: {
    body: string; // wording follows the Tarjih manuscript
    references: string[];
    note?: string; // required when targetIsGameOnly
  };
};
