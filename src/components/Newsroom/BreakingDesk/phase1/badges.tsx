"use client";

// Phase 1 badges, shared by the queue rows and the editor's source panel: what the file name said (BIG,
// UPDATE) and why a ready post needs a second look (phase1-contract.md §1 needs-check codes).

import React from "react";
import { Box } from "@mui/material";
import { AlertTriangle } from "lucide-react";
import type { FileTags, NeedsCheckCode } from "@/lib/socia/types";
import { BIG_BREAKING_YELLOW, BREAKING_PINK } from "../cardRender";
import { storyTagLabels } from "../deskRules";
import { srOnly } from "../../ui/controls";

/** JNS's purple (owner, 29 Nov 2026); every other tag stays in the text colour (owner, 1 Dec 2026: no colouring) */
const JNS_TEXT = (t: { palette: { mode: string } }) => (t.palette.mode === "dark" ? "#ce93d8" : "#6a1b9a");

/** A narrow corner shows this many tags, then "+N" (all of them on hover) */
export const MAX_SHOWN_TAGS = 3;

/**
 * The file's tags (JNS, NWS, CM, NAT, KARARI…; never FLASH or BLAST): small, bold, the reporter name's size. `paper`
 * puts each on the paper colour, for a corner over the row's tint. `max` shows that many, then "+N". `announce` gives
 * screen readers the tags as text (where nothing else on the row says them).
 */
export function TagLabels({ labels, paper, max, announce }: { labels: readonly string[]; paper?: boolean; max?: number; announce?: boolean }) {
  if (!labels.length) return null;
  const shown = max && labels.length > max ? labels.slice(0, max) : labels;
  const more = labels.length - shown.length;
  const chip = { px: 0.5, borderRadius: "3px", ...(paper && { backgroundColor: "background.paper" }), fontSize: "0.625rem", fontWeight: 800, lineHeight: 1.4, letterSpacing: "0.04em", userSelect: "none", whiteSpace: "nowrap" } as const;
  return (
    <>
      {announce && (
        <Box component="span" sx={srOnly}>
          {`Tags: ${labels.join(", ")}`}
        </Box>
      )}
      {shown.map((l) => (
        <Box
          key={l}
          component="span"
          aria-hidden
          data-testid={l === "JNS" ? "jns-watermark" : "tag-label"}
          sx={{ ...chip, color: l === "JNS" ? JNS_TEXT : "text.secondary" }}
        >
          {l}
        </Box>
      ))}
      {more > 0 && (
        <Box component="span" aria-hidden title={labels.join(", ")} data-testid="tag-more" sx={{ ...chip, color: "text.secondary", pointerEvents: "auto" }}>
          +{more}
        </Box>
      )}
    </>
  );
}

const NEEDS_CHECK_LABEL: Record<string, string> = {
  empty: "Empty file",
  no_hindi: "No Hindi text",
  very_long: "Very long file",
  no_district: "No district, check",
  headline_cut: "Headline cut to fit",
  no_headline: "No headline",
  resaved: "File re-saved, check text",
  update_of_posted: "Update of a posted story",
  place_conflict: "Two districts, check",
  file_deleted: "File deleted",
  text_changed: "Text differs from file",
  no_city: "No city tag, pick one",
  national_story: "National story",
  odd_format: "Check format",
  town_ambiguous: "Town name unclear, check",
  city_added: "City added after first post",
};

/** What a needs-check reason means, in the desk's words */
const NEEDS_CHECK_HINT: Record<string, string> = {
  empty: "The file has no text to post.",
  no_hindi: "The file has no Hindi text. It may be in a legacy font or the wrong file.",
  very_long: "The file is over 25 lines. Check that the post kept the main points.",
  no_district: "No district was found, so the post has no #District tag. Add one if the story is local.",
  headline_cut: "The headline alone was too long for 280 and was cut.",
  no_headline: "No headline line was found.",
  resaved: "The desk saved this file again with new text, and the post was rewritten from it. Check it against the source.",
  update_of_posted: "This file was re-saved after its story was posted. Post it only if the change is news.",
  file_deleted: "File is deleted, please check FTP.",
  text_changed: "A word or number of the file is missing from the post text. Check it against Story from FTP before posting.",
  place_conflict: "The headline's #District tag and the place line name different districts. The post uses the headline's tag; check which is right.",
  no_city: "The story names no place, so no city hashtag was added. Pick one of the offered places (one click) or add your own.",
  odd_format: "The headline does not look like one: it is only a place, a code like RAJEEV_BIG, or part of the file name. The file may be in a new format; check the post against Story from FTP.",
  town_ambiguous: "The place line names a town that is also a bigger place elsewhere (for example Raipur, Chhattisgarh), and nothing in the story says it is Rajasthan's, so no district was taken. Pick the right place (one click) or add your own.",
  city_added: "This is a re-save of a story already posted: the first save had no place line, so the first post went out without a city. This version has it. Post it only if the missing city matters.",
  national_story: "A story from outside Rajasthan: it goes out as #FirstIndiaNews and no Rajasthan city is added. Add the state or place tag offered (one click) if it fits.",
};

export const needsCheckLabel = (code: NeedsCheckCode) => NEEDS_CHECK_LABEL[code] ?? code.replace(/_/g, " ");
export const needsCheckHint = (code: NeedsCheckCode) => NEEDS_CHECK_HINT[code] ?? null;

/** The needs-check reasons the desk sees. The server still strips desk instructions (नोट lines) from the post
 * and may still report "desk_note"; the desk decided not to be told about it, so that reason is never shown. */
export const shownNeedsCheck = (codes: NeedsCheckCode[] | undefined): NeedsCheckCode[] => (codes ?? []).filter((c) => c !== "desk_note");

type Tone = "big" | "breaking" | "update" | "warn" | "plain";

const toneSx: Record<Tone, object> = {
  big: { backgroundColor: BIG_BREAKING_YELLOW, color: "#111", borderColor: "transparent", fontWeight: 800, letterSpacing: "0.04em" },
  breaking: { backgroundColor: BREAKING_PINK, color: "#111", borderColor: "transparent", fontWeight: 800, letterSpacing: "0.04em" },
  update: { backgroundColor: "rgba(29, 155, 240, 0.12)", color: "#0B6BB0", borderColor: "rgba(29, 155, 240, 0.35)", fontWeight: 700 },
  warn: { backgroundColor: "rgba(237, 108, 2, 0.1)", color: "warning.dark", borderColor: "rgba(237, 108, 2, 0.35)", fontWeight: 600 },
  plain: { backgroundColor: "transparent", color: "text.secondary", borderColor: "divider", fontWeight: 600 },
};

export function Badge({ tone, children, title }: { tone: Tone; children: React.ReactNode; title?: string }) {
  return (
    <Box
      component="span"
      title={title}
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, px: 0.75, py: "1px", border: "1px solid", borderRadius: "4px", fontSize: "0.6875rem", lineHeight: 1.5, whiteSpace: "nowrap", ...toneSx[tone] }}
    >
      {children}
    </Box>
  );
}

interface Phase1BadgesProps {
  tags?: FileTags | null;
  needsCheck?: NeedsCheckCode[];
  /** Ignored: the desk-note reason is not shown (kept so older callers still compile) */
  deskNoteRemoved?: boolean;
  /** false leaves the needs-check reasons out (the queue row shows them beside Reject, with NeedsCheckBadges) */
  showReasons?: boolean;
}

/** BIG, UPDATE, then each needs-check reason (never the desk note). */
export function Phase1Badges({ tags, needsCheck, showReasons = true }: Phase1BadgesProps) {
  return (
    <>
      {tags?.big ? <Badge tone="big">BIG</Badge> : <Badge tone="breaking">BREAKING</Badge>}
      {tags?.update && <Badge tone="update">UPDATE</Badge>}
      {tags?.exclusive && <Badge tone="plain">Exclusive</Badge>}
      <TagLabels labels={storyTagLabels(tags)} announce />
      {showReasons && <NeedsCheckBadges needsCheck={needsCheck} />}
    </>
  );
}

/** Only the needs-check reasons (No district, Needs check, ...), each in the warn tag; never the desk note */
export function NeedsCheckBadges({ needsCheck }: { needsCheck?: NeedsCheckCode[] }) {
  return (
    <>
      {shownNeedsCheck(needsCheck).map((r) => (
        <Badge key={r} tone="warn" title={needsCheckHint(r) ?? undefined}>
          <AlertTriangle size={11} aria-hidden />
          {needsCheckLabel(r)}
        </Badge>
      ))}
    </>
  );
}
