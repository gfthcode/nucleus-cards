"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const ready = () => true;
const pending = () => false;

// A pre-rendered control must not accept input before its React handlers exist.
// Client-side navigations are already interactive and do not need a timer.
export function useInteractive() {
  return useSyncExternalStore(subscribe, ready, pending);
}
