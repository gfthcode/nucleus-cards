"use client";

import { useEffect, useState } from "react";

export type CardSide = "front" | "back";
type Turn = {
  side: CardSide;
  pending?: CardSide;
  unavailable?: CardSide;
};

export type PendingFace = {
  side: CardSide;
  ready: () => void;
  failed: () => void;
};

// Each viewer is keyed by card ID. Keep the active face until the requested
// image has decoded, even if several clicks arrive before the first response.
export function useCardTurn() {
  const [turn, setTurn] = useState<Turn>({ side: "front" });
  const { side, pending, unavailable } = turn;

  useEffect(() => {
    if (!turn.pending) return;
    const timer = window.setTimeout(() => {
      setTurn((current) =>
        current === turn
          ? { side: turn.side, unavailable: turn.pending }
          : current,
      );
    }, 45_000);
    return () => window.clearTimeout(timer);
  }, [turn]);

  function select(target: CardSide) {
    setTurn((current) =>
      target === current.side || target === current.pending
        ? { side: current.side }
        : { side: current.side, pending: target },
    );
  }

  function finish(target: CardSide, success: boolean) {
    setTurn((current) => {
      if (current !== turn) return current;
      return success ? { side: target } : { side, unavailable: target };
    });
  }

  const next: PendingFace | undefined = pending && {
    side: pending,
    ready: () => finish(pending, true),
    failed: () => finish(pending, false),
  };
  return { side, next, unavailable, select };
}
