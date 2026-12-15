import Link from "next/link";
import type { ReactNode } from "react";
import { HUD } from "./hud";

/**
 * Frame of the reading pages (/tentang, /privasi): back link to the home page, title, an optional `nav`, and prose on
 * the sky in a reading column (about 70 characters a line on a laptop). Static: no Firebase, no model.
 */
export function ReadPageFrame({ title, nav, children }: { title: string; nav?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-app flex-col">
      <HUD title={title} backHref="/" nav={nav} />
      <div className="mx-auto flex w-full max-w-read flex-1 flex-col gap-10 px-5 pt-4 pb-14 text-base leading-relaxed text-ink lg:pt-8">
        {children}
      </div>
    </main>
  );
}

/** One topic: a heading with more room above it than below, then its text. */
export function ReadSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2
        id={id}
        className="text-xl leading-snug font-bold text-balance theme-arcade:font-pixel theme-arcade:text-base theme-arcade:leading-normal"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A bulleted list in running text. */
export function ReadList({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-ink-muted">{children}</ul>;
}

/** Numbered steps in running text. */
export function ReadSteps({ children }: { children: ReactNode }) {
  return <ol className="flex list-decimal flex-col gap-2 pl-5 marker:font-semibold marker:text-ink-muted">{children}</ol>;
}

const LINK = "rounded-control font-semibold underline decoration-1 underline-offset-4 hover:decoration-2";

/** A link inside the text. External links open in a new tab and say so to screen readers. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith("http")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
        {children}
        <span className="sr-only"> (membuka tab baru)</span>
      </a>
    );
  }
  return (
    <Link href={href} className={LINK}>
      {children}
    </Link>
  );
}

/** A storage key or file name, set apart from the prose. */
export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-control bg-surface/70 px-1.5 py-0.5 text-[0.875em] break-all text-ink">{children}</code>
  );
}
