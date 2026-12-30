import Image from "next/image";
import Link from "next/link";
import logo from "@/assets/logo.png";

/**
 * The brand's "Neo mall" wordmark (horizontal lockup, black with the green sparkle in the "o"), from the
 * artwork the store supplied. The "o" alone is the site icon (app/icon.png, apple-icon.png, favicon.ico).
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Neo mall — нүүр хуудас" className={`inline-flex shrink-0 items-center ${className}`}>
      <Image src={logo} alt="Neo mall" priority className="h-7 w-auto" sizes="142px" />
    </Link>
  );
}
