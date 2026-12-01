"use client";

// The editor's Tweet panel, as on the X desk: the video's name, the X desk's own post box (the heading and the tag
// line in one, exactly as copied, with its X-weighted counter), the channel label (sets the brand tag), the X desk's
// hashtag and mention pickers, and Reject / Save draft / Schedule.

import React from "react";
import { Alert, Box, Button, Tooltip, Typography } from "@mui/material";
import { Ban, CalendarClock, FileVideo, Save } from "lucide-react";
import type { HandleSearchItem } from "@/lib/socia/types";
import { XV_TAG_DIRECTORY, type XvClip } from "../data/xVideosData";
import { TagPicker, fieldSx, type TagOption } from "../../../components/Newsroom/BreakingDesk/composerParts";
import { PostTextBox } from "../../../components/Newsroom/BreakingDesk/PostTextBox";
import type { TagSearchFn } from "../../../components/Newsroom/BreakingDesk/tagSearch";
import type { TagRow, XvDraft } from "./deskState";
import { XV_HASHTAGS_MAX, XV_MENTIONS_MAX, XV_POST_MAX, boxLength, withBrand } from "./xvBox";
import { applyLabel, brandTagFor, channelLabelsFor, labelOf } from "./xvTitle";

const sectSx = { display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.05em", color: "text.secondary" } as const;
const chipGroupSx = { display: "inline-flex", flexWrap: "wrap", gap: "2px", p: "3px", border: "1px solid", borderColor: "divider", borderRadius: "8px", backgroundColor: "background.paper", alignSelf: "flex-start", maxWidth: "100%" } as const;
const footBtnSx = { minHeight: 36, minWidth: 0, px: 1.25, borderRadius: "12px", textTransform: "none", fontWeight: 600, fontSize: "0.8125rem", whiteSpace: "nowrap", borderColor: "divider", color: "text.primary", gap: 0.5 } as const;

function Chip({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: React.ReactNode; label?: string }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      sx={{ px: 1.125, py: 0.5, border: 0, borderRadius: "6px", font: "inherit", fontSize: "0.75rem", fontWeight: 600, whiteSpace: "nowrap", cursor: "pointer", backgroundColor: on ? "#ECEEF0" : "transparent", color: on ? "text.primary" : "text.secondary", "&:hover": { color: "text.primary" }, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 1 } }}
    >
      {children}
    </Box>
  );
}

const noRef = () => undefined;

/** The demo has no server: its directory, searched like GET /handles?mode=prefix, from the start of the handle or a name */
const demoSearch: TagSearchFn = (q, kind) => {
  const prefix = kind === "mention" ? "@" : "#";
  const term = q.toLowerCase();
  const items: HandleSearchItem[] = XV_TAG_DIRECTORY.filter(
    (e) => e.value.startsWith(prefix) && (e.value.slice(1).toLowerCase().startsWith(term) || e.name.toLowerCase().startsWith(term) || (e.nameHi ?? "").startsWith(q)),
  )
    .slice(0, 6)
    .map((e) => ({ ...e, source: "directory" as const }));
  return Promise.resolve({ items });
};

const optionsOf = (rows: TagRow[]): TagOption[] => rows.map((t) => ({ value: t.value, checked: t.on, reason: t.added ? "Added by editor" : "" }));

interface TweetPanelProps {
  clip: XvClip;
  draft: XvDraft;
  /** What the post box holds, and how many times the editor has put text in it (PostTextBox) */
  text: string;
  nonce: number;
  onTyped: (text: string, nonce: number) => void;
  onSettle: (text: string) => void;
  /** Why the box's last line isn't tags, and a link found in the post */
  warning: string | null;
  url: string | null;
  /** A posted clip shows what was posted */
  readOnly: boolean;
  /** The backend's data: tags are searched on the server */
  live: boolean;
  onPatch: (patch: Partial<XvDraft>) => void;
  onRevert: () => void;
  onReject: () => void;
  /** An action on this clip is still on its way */
  rejectDisabled?: boolean;
  onSave: () => void;
  onSchedule: (anchor: HTMLElement) => void;
}

export default function TweetPanel({ clip, draft, text, nonce, onTyped, onSettle, warning, url, readOnly, live, onPatch, onRevert, onReject, rejectDisabled, onSave, onSchedule }: TweetPanelProps) {
  const label = labelOf(draft.title);
  const labels = channelLabelsFor(clip.district, clip.region ?? null, clip.channelLabel);
  const search = live ? undefined : demoSearch;

  const pick = (key: "hashtags" | "mentions", options: TagOption[]) => {
    const had = new Map(draft[key].map((t) => [t.value.toLowerCase(), t]));
    const rows = options.map((o) => {
      const before = had.get(o.value.toLowerCase());
      const added = before ? !!before.added : true;
      return { value: o.value, on: o.checked, ...(added ? { added: true } : {}) };
    });
    onPatch({ [key]: rows } as Partial<XvDraft>);
  };
  // The channel label sits at the end of the heading, and its brand tag changes with it
  const setLabel = (next: string | null) => {
    if (readOnly) return;
    const title = applyLabel(draft.title, next);
    onPatch({ title, hashtags: withBrand(draft.hashtags, brandTagFor(labelOf(title), clip.region ?? null)) });
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, height: "100%" }}>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 1.75, py: 1.5, display: "flex", flexDirection: "column", gap: 1.25 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography component="h2" sx={{ fontSize: "0.9375rem", fontWeight: 700 }}>
            Tweet
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Back to the suggested heading and the clip's tags">
            <Button size="small" onClick={onRevert} disabled={readOnly} sx={{ minHeight: 28, minWidth: 0, textTransform: "none", fontSize: "0.75rem", color: "text.secondary" }}>
              Revert
            </Button>
          </Tooltip>
        </Box>
        <VideoName clip={clip} />
        {clip.fileNote && (
          <Alert severity="error" sx={{ borderRadius: "8px", fontSize: "0.8125rem", py: 0.25 }}>
            <b>{clip.fileNote}.</b> The file&apos;s name carries this note. Check before posting.
          </Alert>
        )}
        {clip.headlineNote && !draft.title.trim() && (
          <Alert severity="info" sx={{ borderRadius: "8px", fontSize: "0.8125rem", py: 0.25 }}>
            {clip.headlineNote}
          </Alert>
        )}
        {clip.suggestedHeadline && clip.headlineSource === "screen" && (
          <Alert severity="warning" sx={{ borderRadius: "8px", fontSize: "0.8125rem", py: 0.25 }}>
            <b>Check names, titles, days and facts against the video.</b>
            {clip.headlineWarnings?.map((w) => (
              <Box key={w} component="span" lang="hi" sx={{ display: "block", mt: 0.25 }}>
                {w}
              </Box>
            ))}
          </Alert>
        )}
        <Box>
          {/* The X desk's post box: the heading and the tag line in one, so Ctrl+A and copy take the whole post */}
          <PostTextBox
            value={text}
            nonce={nonce}
            onTyped={onTyped}
            onSettle={onSettle}
            count={boxLength}
            watched={null}
            limit={XV_POST_MAX}
            isX={false}
            rows={9}
            inputRef={noRef}
            label="Post text"
            readOnly={readOnly}
            sx={fieldSx}
          />
          <Typography sx={{ fontSize: "0.6875rem", color: "text.secondary", mt: 0.25 }}>
            This is the post exactly as it is copied. Hashtags and mentions on its last line are the ones ticked below. The video is attached on X.
          </Typography>
          {warning && (
            <Alert severity="warning" sx={{ mt: 1, py: 0, fontSize: "0.75rem", borderRadius: "8px" }}>
              {warning}
            </Alert>
          )}
          {url && (
            <Alert severity="error" sx={{ mt: 1, py: 0, fontSize: "0.75rem", borderRadius: "8px" }}>
              X posts can&apos;t carry links. Remove &ldquo;{url}&rdquo; to post.
            </Alert>
          )}
        </Box>

        <Box sx={sectSx}>
          <span>CHANNEL LABEL</span>
          <Box component="span" sx={{ fontWeight: 500, letterSpacing: 0 }}>
            sets the brand tag
          </Box>
        </Box>
        <Box role="group" aria-label="Channel label" sx={chipGroupSx}>
          {labels.map((l) => (
            <Chip key={l} on={label === l} onClick={() => setLabel(l)}>
              {l}
            </Chip>
          ))}
          <Chip on={!label} onClick={() => setLabel(null)} label="No channel label">
            none
          </Chip>
        </Box>

        <TagPicker label="Hashtags" prefix="#" options={optionsOf(draft.hashtags)} max={XV_HASHTAGS_MAX} onChange={(o) => pick("hashtags", o)} disabled={readOnly} search={search} />
        <TagPicker label="Mentions" prefix="@" options={optionsOf(draft.mentions)} max={XV_MENTIONS_MAX} onChange={(o) => pick("mentions", o)} disabled={readOnly} search={search} />
      </Box>

      <Box sx={{ borderTop: "1px solid", borderColor: "divider", px: 1.5, py: 1.25, display: "flex", gap: 0.75, flexWrap: "wrap" }}>
        <Button variant="outlined" onClick={onReject} disabled={rejectDisabled} sx={{ ...footBtnSx, color: "error.main" }}>
          <Ban size={14} aria-hidden /> Reject
        </Button>
        <Button variant="outlined" onClick={onSave} sx={{ ...footBtnSx, borderColor: "rgba(0,0,0,0.5)" }}>
          <Save size={14} aria-hidden /> Save draft
        </Button>
        <Button variant="outlined" onClick={(e) => onSchedule(e.currentTarget)} aria-haspopup="menu" sx={footBtnSx}>
          <CalendarClock size={14} aria-hidden /> {draft.scheduledAt ? `Scheduled ${new Date(draft.scheduledAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}` : "Schedule"}
        </Button>
      </Box>
    </Box>
  );
}

/** The video's name as it sits on the share */
function VideoName({ clip }: { clip: XvClip }) {
  return (
    <Box sx={{ display: "flex", alignSelf: "flex-start", alignItems: "flex-start", gap: 0.625, maxWidth: "100%", px: 0.875, py: "3px", borderRadius: "6px", border: "1px solid", borderColor: "divider", fontSize: "0.75rem", fontWeight: 600, lineHeight: 1.45 }}>
      <FileVideo size={13} color="#7A5AF8" aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
      <Box component="span" lang="hi" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
        {clip.shareName || clip.fileName}
      </Box>
    </Box>
  );
}
