"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useAuthStore } from "@/stores/auth";

/** Client-side guard: redirects guests (or non-admins when `admin`) to sign in. */
export function RequireAuth({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { status, user } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = status === "authenticated" && (!admin || user?.role === "ADMIN");

  useEffect(() => {
    if (status === "guest") router.replace(`/signin?next=${encodeURIComponent(pathname)}`);
    else if (status === "authenticated" && admin && user?.role !== "ADMIN") router.replace("/");
  }, [status, admin, user, router, pathname]);

  if (!allowed) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-gray-500">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }
  return <>{children}</>;
}
