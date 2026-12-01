"use client";

// The Video Draft's Posted and Rejected lists: Post Draft's rows (time dot, age, text) with a clip thumbnail and its
// length. Each row also says which folder of the day it sits in and carries an "x" when the file name has the desk's x
// mark (shown only, never a filter). The New list is the folder tree (SourcePanels).

import React from "react";
import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import { Check, Copy, Download, FolderOpen, RotateCcw } from "lucide-react";
import type { XvClip } from "../data/xVideosData";
import { ageTone } from "../../../components/Newsroom/BreakingDesk/deskRules";
import { srOnly, timeAgo } from "../../../components/Newsroom/BreakingDesk/shared";
import { XRichText } from "../../../components/Newsroom/BreakingDesk/phase1/XPostPreview";
import { ClipFrame, LiveBug } from "./ClipFrame";
import { downloadClip } from "./PostFlow";
import { fmtDuration } from "./xvTitle";

const AGE_COLOR = { fresh: "success.main", recent: "warning.main", old: "text.disabled" } as const;
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });

export const xvRowId = (id: string) => `xv-row-${id}`;

const frameSx = { backgroundColor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: "12px", overflow: "hidden", "& > :first-of-type": { borderTop: 0 } } as const;
const rowSx = {
  display: "grid",
  gridTemplateColumns: { xs: "112px minmax(0, 1fr)", md: "56px 112px minmax(0, 1fr) auto" },
  gap: { xs: 1.25, md: 1.75 },
  alignItems: "center",
  px: { xs: 1.5, md: 2 },
  py: 1.25,
  borderTop: "1px solid",
  borderColor: "divider",
  contentVisibility: "auto",
  containIntrinsicSize: "auto 84px",
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
} as const;
const metaSx = { display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap", fontSize: "0.75rem", color: "text.secondary", minWidth: 0 } as const;
const headlineSx = { mt: 0.5, fontSize: "0.9375rem", fontWeight: 700, lineHeight: 1.45, overflowWrap: "anywhere" } as const;
const plainBtnSx = { minHeight: 34, borderRadius: "8px", textTransform: "none", fontWeight: 600, fontSize: "0.8125rem", whiteSpace: "nowrap", borderColor: "divider", color: "text.primary" } as const;

/** The clip's thumbnail with its LIVE bug and length */
function Thumb({ clip }: { clip: XvClip }) {
  return (
    <ClipFrame id={clip.id} src={clip.src} fileName={clip.fileName} image={clip.poster} sx={{ width: 112, borderRadius: "6px", flexShrink: 0 }}>
      {clip.kind === "live" && <LiveBug size="0.5rem" />}
      <Box component="span" sx={{ position: "absolute", right: 4, bottom: 4, px: 0.5, borderRadius: "3px", backgroundColor: "rgba(0,0,0,0.78)", color: "#fff", fontSize: "0.6875rem", fontWeight: 700, lineHeight: 1.5, fontVariantNumeric: "tabular-nums" }}>
        <Box component="span" sx={srOnly}>Length </Box>
        {fmtDuration(clip.duration)}
      </Box>
    </ClipFrame>
  );
}

/** The desk's x mark on the file name, as a small square tag */
function XMark() {
  return (
    <Box
      component="span"
      title="The file name has the desk's x mark"
      sx={{ display: "inline-grid", placeItems: "center", width: 18, height: 18, borderRadius: "4px", border: "1px solid", borderColor: "text.primary", color: "text.primary", fontSize: "0.75rem", fontWeight: 800, lineHeight: 1, flexShrink: 0 }}
    >
      <span aria-hidden>x</span>
      <Box component="span" sx={srOnly}>
        Marked x
      </Box>
    </Box>
  );
}

/** Where the clip sits inside its day folder ("3 pm convert / jaipur"); nothing for a file loose in the day folder */
function InnerFolder({ path }: { path?: string }) {
  if (!path) return null;
  return (
    <Box component="span" title={path} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0, maxWidth: { xs: "100%", md: 280 } }}>
      <FolderOpen size={12} aria-hidden style={{ flexShrink: 0 }} />
      <Box component="span" sx={srOnly}>
        Folder{" "}
      </Box>
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {path}
      </Box>
    </Box>
  );
}

function Meta({ clip, extra }: { clip: XvClip; extra?: React.ReactNode }) {
  return (
    <Box sx={metaSx}>
      <Box component="span" sx={{ display: { md: "none" }, fontWeight: 700, color: "text.primary", fontVariantNumeric: "tabular-nums" }}>
        {clock(clip.receivedAt)}
      </Box>
      {clip.picked && <XMark />}
      <InnerFolder path={clip.innerFolder} />
      {extra}
    </Box>
  );
}

function TimeCol({ iso, note, now }: { iso: string; note?: string; now: number }) {
  return (
    <Box sx={{ display: { xs: "none", md: "block" } }}>
      <Typography sx={{ fontSize: "0.8125rem", fontWeight: 700, fontVariantNumeric: "tabular-nums", display: "flex", alignItems: "center", gap: 0.5 }}>
        <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, backgroundColor: AGE_COLOR[ageTone(iso, now)] }} />
        {clock(iso)}
      </Typography>
      <Typography sx={{ fontSize: "0.6875rem", color: "text.secondary" }}>{note ?? timeAgo(iso, now)}</Typography>
    </Box>
  );
}

/** Posted today: the text that was copied, the video's download, and Copy again */
export function VideoPostedList({ clips, now, copiedId, onCopy }: { clips: XvClip[]; now: number; copiedId: string | null; onCopy: (clip: XvClip) => void }) {
  return (
    <Box role="list" aria-label="Posted clips" sx={frameSx}>
      {clips.map((clip) => {
        return (
          <Box key={clip.id} role="listitem" sx={rowSx}>
            <TimeCol iso={clip.postedAt ?? clip.receivedAt} note="posted" now={now} />
            <Thumb clip={clip} />
            <Box sx={{ minWidth: 0 }}>
              <Meta clip={clip} />
              <Typography component="div" lang="hi" sx={{ mt: 0.5, fontSize: "0.8125rem", lineHeight: 1.55, color: "text.secondary", whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                <XRichText text={(clip.postedText ?? "").replace(/\n\s*\n/g, "\n")} />
              </Typography>
            </Box>
            <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" }, display: "flex", gap: 0.75, justifyContent: { xs: "flex-start", md: "flex-end" } }}>
              {!clip.gone && (
                <Tooltip title="Download the video">
                  <IconButton size="small" onClick={() => downloadClip(clip)} aria-label={`Download the video: ${clip.fileName}`} sx={{ width: 36, height: 36, borderRadius: "8px" }}>
                    <Download size={15} />
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip title={copiedId === clip.id ? "Copied" : "Copy the post again"}>
                <IconButton size="small" onClick={() => onCopy(clip)} aria-label={`Copy the post again: ${clip.fileName}`} sx={{ width: 36, height: 36, borderRadius: "8px" }}>
                  {copiedId === clip.id ? <Check size={15} /> : <Copy size={15} />}
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** Rejected clips with the reason, and Restore to put one back in New */
export function VideoRejectedList({ clips, now, onRestore }: { clips: XvClip[]; now: number; onRestore: (clip: XvClip) => void }) {
  return (
    <Box role="list" aria-label="Rejected clips" sx={frameSx}>
      {clips.map((clip) => (
        <Box key={clip.id} role="listitem" sx={rowSx}>
          <TimeCol iso={clip.receivedAt} now={now} />
          <Thumb clip={clip} />
          <Box sx={{ minWidth: 0 }}>
            <Meta clip={clip} />
            <Typography lang="hi" sx={{ ...headlineSx, color: "text.secondary" }}>
              {clip.headline ?? clip.suggestedHeadline ?? clip.fileName}
            </Typography>
            {clip.rejectedReason && <Typography sx={{ mt: 0.25, fontSize: "0.75rem", color: "error.main" }}>Rejected: {clip.rejectedReason}</Typography>}
          </Box>
          <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" }, display: "flex", justifyContent: { xs: "flex-start", md: "flex-end" } }}>
            <Button size="small" variant="outlined" onClick={() => onRestore(clip)} startIcon={<RotateCcw size={14} />} sx={plainBtnSx}>
              Restore
            </Button>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
