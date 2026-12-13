/**
 * Modest list of common Indonesian and English profanity and slurs. Religious terms are intentionally not listed.
 *
 * Two tiers, to avoid blocking ordinary names (e.g. "Mashitah", "Mas Hitam", "Pasukan"):
 * - token words match only as a whole word of the name (split on spaces and "_");
 * - substring words (long and unambiguous) also match inside the name with spaces and "_" removed.
 */
export const NICKNAME_TOKEN_BLOCKLIST: readonly string[] = [
  // Indonesian
  "asu",
  "memek",
  "tolol",
  "ngewe",
  "bokep",
  "peler",
  "titit",
  "pukimak",
  // English
  "fuck",
  "shit",
  "bitch",
  "pussy",
  "cunt",
  "whore",
  "slut",
  "nigga",
];

export const NICKNAME_SUBSTRING_BLOCKLIST: readonly string[] = [
  // Indonesian
  "anjing",
  "bangsat",
  "bajingan",
  "kontol",
  "ngentot",
  "jancok",
  "jancuk",
  "kampret",
  "goblok",
  "brengsek",
  "pelacur",
  "bencong",
  "keparat",
  "cukimai",
  "pukimak",
  "pantek",
  // English
  "asshole",
  "dickhead",
  "nigger",
  "faggot",
  "retard",
  "bastard",
];

export const NICKNAME_BLOCKLIST: readonly string[] = [...NICKNAME_TOKEN_BLOCKLIST, ...NICKNAME_SUBSTRING_BLOCKLIST];
