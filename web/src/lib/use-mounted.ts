import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during server rendering and hydration, true afterwards. Gate persisted (localStorage) state
 * behind it so the first client render matches the server HTML. Unlike setting a flag in an effect,
 * this causes no extra render pass.
 */
export const useMounted = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
