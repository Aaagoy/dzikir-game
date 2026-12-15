import { UserRound } from "lucide-react";

type AvatarProps = {
  /** Null while a registered player has not picked a nickname yet: a person outline instead of an initial. */
  nickname: string | null;
  /** WebP or JPEG data URL. Only ever passed for the player's own avatar (never on the leaderboard). */
  src?: string | null;
  /** Width and height in px. */
  size: number;
};

/**
 * The player's photo, or the first letter of the nickname on `--accent` (DESIGN-SYSTEM §7). The shape follows the
 * theme's control radius: a circle in Fajar, rounded in Malam, square in Arcade. The initial is decorative (the nickname
 * is always shown next to it); a photo carries its own alt text.
 */
export function Avatar({ nickname, src, size }: AvatarProps) {
  const box = "shrink-0 overflow-hidden rounded-control border-(length:--border-width) border-surface-border";
  if (src) {
    return (
      // A data URL from the player's own document: next/image adds nothing here.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={nickname ? `Foto profil ${nickname}` : "Foto profil"}
        width={size}
        height={size}
        className={`${box} bg-surface object-cover`}
        style={{ width: size, height: size }}
      />
    );
  }
  const initial = nickname ? Array.from(nickname.trim())[0]?.toLocaleUpperCase("id-ID") : undefined;
  return (
    <span
      aria-hidden="true"
      className={`${box} inline-flex items-center justify-center bg-accent font-bold text-on-accent select-none theme-arcade:font-pixel`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {initial ?? <UserRound className="size-1/2" strokeWidth={2} />}
    </span>
  );
}
