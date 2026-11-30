"use client";

// "I'm on this one" (live data): the open clip is held for this editor, so another editor's desk says who is on it.
// The hold is taken when the editor shows a free clip, refreshed while it stays open (the backend forgets a hold that
// is not, so a closed laptop never keeps a clip), and let go on leaving. Someone else's hold is never taken by itself:
// only "Take it over" does that. A failed hold changes nothing; posting is guarded by the backend on its own.

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { XvClip } from "../data/xVideosData";
import { holdXvClip } from "../lib/api";

/** How often a held clip's hold is refreshed; the backend keeps one for 3 minutes (XV_HOLD_MS) */
export const XV_HOLD_REFRESH_MS = 60_000;

/** Returns "Take it over" for the shown clip */
export function useXvHold(live: boolean, clip: XvClip, onHeld: (clip: XvClip) => void): () => void {
  const latest = useRef({ clip, onHeld });
  useLayoutEffect(() => {
    latest.current = { clip, onHeld };
  }, [clip, onHeld]);
  /** This editor holds the clip, or asked to: what leaving lets go of */
  const mine = useRef(false);
  const id = clip.id;
  const open = clip.status === "new";

  const hold = useCallback(
    (takeOver: boolean) => {
      if (!live) return;
      mine.current = true;
      holdXvClip(latest.current.clip.id, true, takeOver).then(
        (held) => latest.current.onHeld(held),
        () => undefined,
      );
    },
    [live],
  );
  const takeOverHold = useCallback(() => hold(true), [hold]);

  useEffect(() => {
    if (!live || !open) return;
    const refresh = () => {
      const c = latest.current.clip;
      if (c.heldBy && !c.heldByMe) mine.current = false;
      else hold(false);
    };
    refresh();
    const t = setInterval(refresh, XV_HOLD_REFRESH_MS);
    return () => {
      clearInterval(t);
      const c = latest.current.clip;
      // Not when someone else took it over meanwhile: letting go would drop their hold
      if (mine.current && !(c.heldBy && !c.heldByMe)) holdXvClip(id, false).catch(() => undefined);
      mine.current = false;
    };
  }, [live, open, id, hold]);

  return takeOverHold;
}
