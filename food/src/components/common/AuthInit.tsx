"use client";

import { useEffect } from "react";
import { refreshSession } from "@/lib/api";

/** Restores the session from the refresh cookie on first load. */
export function AuthInit() {
  useEffect(() => {
    refreshSession();
  }, []);
  return null;
}
