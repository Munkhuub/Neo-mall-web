"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";

/** Set in Vercel for the whole project; the API reads the same variable to check Google's tokens. */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: "popup"; use_fedcm_for_button?: boolean }) => void;
  renderButton: (el: HTMLElement, o: Record<string, string | number>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

/**
 * "Google-ээр үргэлжлүүлэх": Google's own button (its brand rules ask for it). Google confirms the
 * Gmail address; the API signs that account in or creates it. Renders nothing until a client ID is set.
 */
export function GoogleButton({ onDone, divider = "эсвэл" }: { onDone: () => void; divider?: string }) {
  const box = useRef<HTMLDivElement>(null);
  // next/script runs onReady on every mount, also when the script was loaded by an earlier page.
  const [ready, setReady] = useState(false);
  const setSession = useAuthStore((s) => s.setSession);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  const signIn = useCallback(
    async ({ credential }: { credential: string }) => {
      try {
        const { data } = await api.post("/auth/google", { credential });
        setSession(data.accessToken, data.user);
        toast.success("Амжилттай нэвтэрлээ");
        done.current();
      } catch (e) {
        toast.error(errorMessage(e, "Google-ээр нэвтэрч чадсангүй"));
      }
    },
    [setSession],
  );

  useEffect(() => {
    if (!CLIENT_ID || !ready || !box.current || !window.google) return;
    const id = window.google.accounts.id;
    id.initialize({ client_id: CLIENT_ID, callback: signIn, ux_mode: "popup", use_fedcm_for_button: true });
    id.renderButton(box.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "center",
      locale: "mn",
      width: Math.min(box.current.offsetWidth || 400, 400),
    });
  }, [ready, signIn]);

  if (!CLIENT_ID) return null;
  return (
    <div>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={box} className="flex min-h-11 justify-center" />
      <div className="my-5 flex items-center gap-3 text-xs text-gray-400">
        <span className="h-px flex-1 bg-gray-200" />
        {divider}
        <span className="h-px flex-1 bg-gray-200" />
      </div>
    </div>
  );
}
