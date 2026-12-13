/**
 * Modest list of common Indonesian and English profanity and slurs.
 * Matched against the lowercase nickname with spaces and "_" removed, so keep entries long enough
 * not to hit ordinary names. Religious terms are intentionally not listed.
 */
export const NICKNAME_BLOCKLIST: readonly string[] = [
  // Indonesian
  "anjing",
  "bangsat",
  "bajingan",
  "kontol",
  "memek",
  "ngentot",
  "jancok",
  "jancuk",
  "kampret",
  "tolol",
  "goblok",
  "brengsek",
  "pelacur",
  "bencong",
  "keparat",
  "cukimai",
  // English
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "dickhead",
  "pussy",
  "cunt",
  "whore",
  "slut",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "bastard",
];
