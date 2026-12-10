import Link from "next/link";

/** The "o" of the wordmark: black rounded square with the brand-green sparkle. */
function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="8" fill="#030708" />
      <path d="M14.5 4.5c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6Z" fill="var(--primary)" />
      <path d="M7.2 14.8c.2 1.3.9 2 2.2 2.2-1.3.2-2 .9-2.2 2.2-.2-1.3-.9-2-2.2-2.2 1.3-.2 2-.9 2.2-2.2Z" fill="var(--primary)" />
    </svg>
  );
}

/** "Neo mall" wordmark (horizontal lockup used on the brand's banners). */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Neo mall — нүүр хуудас" className={`flex items-center text-[26px] font-extrabold leading-none tracking-[-0.06em] text-[#030708] ${className}`}>
      <span aria-hidden>Ne</span>
      <LogoMark className="mx-[1px] size-[0.78em] translate-y-[0.04em]" />
      <span aria-hidden className="ml-[0.18em]">mall</span>
    </Link>
  );
}
