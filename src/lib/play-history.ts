/**
 * Whether this browser has seen the player finish a level (`localStorage["jariyah:played"]`). Only steers where the home
 * page's "Main sekarang" leads: a first visit goes straight to Lv 1, a returning player to the map. Never sent anywhere.
 */
export const PLAYED_STORAGE_KEY = "jariyah:played";

export function hasPlayed(): boolean {
  try {
    return localStorage.getItem(PLAYED_STORAGE_KEY) === "1";
  } catch {
    return false; // blocked storage: treat as a first visit, Lv 1 is always open
  }
}

export function markPlayed(): void {
  try {
    localStorage.setItem(PLAYED_STORAGE_KEY, "1");
  } catch {
    // Blocked storage: the home page keeps sending this player to Lv 1, which stays open to everyone.
  }
}
