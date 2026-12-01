"use client";

// The clip lists' views, chosen with buttons as in a file explorer: the folder tree (SourcePanels), Icons (stills,
// grouped by folder) and Details (one line a clip that sorts). The desk's New list and the editor's Clips panel both
// have them, each remembering its own choice. On the desk every clip's row or card is a button with the desk's row id,
// so J / K, Enter, R and coming back from the editor work the same in all.

import React, { useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, ChevronRight, FolderOpen, LayoutGrid, ListTree, Rows3 } from "lucide-react";
import type { XvClip } from "../data/xVideosData";
import { srOnly } from "../../../components/Newsroom/BreakingDesk/shared";
import { ClipFrame, LiveBug, XV_COLORS } from "./ClipFrame";
import { ClipTree, FileNote, isPosted, keepInView, PanelHead, PostedTag, rowLook, TREE_HINT, treeOrder } from "./SourcePanels";
import { fmtDuration, fmtSize } from "./xvTitle";

export type XvView = "tree" | "icons" | "details";
export type XvSortKey = "name" | "time" | "folder" | "length" | "size";
export interface XvSort {
  key: XvSortKey;
  down: boolean;
}

const VIEWS = [
  ["tree", "Tree", ListTree],
  ["icons", "Icons", LayoutGrid],
  ["details", "Details", Rows3],
] as const;

/** The view this browser used last for `key` (the tree until one is picked); a browser that blocks storage keeps it for the visit */
export function useXvView(key: "xv.view" | "xv.panelView"): [XvView, (view: XvView) => void] {
  const [view, setView] = useState<XvView>(() => {
    try {
      const saved = window.localStorage.getItem(key);
      return VIEWS.find(([id]) => id === saved)?.[0] ?? "tree";
    } catch {
      return "tree";
    }
  });
  return [
    view,
    (next) => {
      setView(next);
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // not remembered
      }
    },
  ];
}

export function ViewSwitch({ view, onChange }: { view: XvView; onChange: (view: XvView) => void }) {
  return (
    <Box role="group" aria-label="View" sx={{ display: "inline-flex", gap: "2px", p: "3px", border: "1px solid", borderColor: "divider", borderRadius: "8px", backgroundColor: "background.paper" }}>
      {VIEWS.map(([id, label, Icon]) => (
        <Box
          key={id}
          component="button"
          type="button"
          aria-pressed={view === id}
          title={`${label} view`}
          onClick={() => onChange(id)}
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.625, px: 1.125, py: 0.5, border: 0, borderRadius: "6px", font: "inherit", fontSize: "0.78rem", fontWeight: 600, whiteSpace: "nowrap", cursor: "pointer", backgroundColor: view === id ? "action.selected" : "transparent", color: view === id ? "text.primary" : "text.secondary", "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}
        >
          <Icon size={14} aria-hidden />
          {label}
        </Box>
      ))}
    </Box>
  );
}

const nameOf = (c: XvClip) => c.shareName ?? c.fileName;
const folderOf = (c: XvClip) => c.folder.join(" / ");
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
const compare = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });

const BY: Record<XvSortKey, (a: XvClip, b: XvClip) => number> = {
  name: (a, b) => compare(nameOf(a), nameOf(b)),
  time: (a, b) => a.receivedAt.localeCompare(b.receivedAt),
  folder: (a, b) => compare(folderOf(a), folderOf(b)),
  length: (a, b) => a.duration - b.duration,
  size: (a, b) => a.size - b.size,
};

/** The order a view draws the clips in, which J / K follow */
export const viewOrder = (clips: XvClip[], view: XvView, sort: XvSort): XvClip[] => (view === "details" ? sortClips(clips, sort) : treeOrder(clips));

/** The clips in the order Details draws them; equal ones keep the order they came in */
export const sortClips = (clips: XvClip[], sort: XvSort): XvClip[] => clips.toSorted((a, b) => (sort.down ? -1 : 1) * BY[sort.key](a, b));

/** A headline read from the screen with words or a day the desk should check */
export const headlineToCheck = (c: XvClip) => c.headlineSource === "screen" && !!c.headlineWarnings?.length;

/** What the desk should know before opening a clip: who has it, whether it is still being read, a headline to check */
function Notes({ clip }: { clip: XvClip }) {
  // A posted clip needs nothing but its tag
  if (isPosted(clip)) return <PostedTag />;
  return (
    <>
      {clip.heldBy && !clip.heldByMe && (
        <Box component="span" sx={{ color: "#1A5FB4", fontWeight: 700 }}>
          {clip.heldBy} is editing
        </Box>
      )}
      {clip.readingProgress !== undefined && <Box component="span">Reading… {clip.readingProgress}%</Box>}
      <FileNote clip={clip} />
      {headlineToCheck(clip) && (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.375, color: XV_COLORS.orange, fontWeight: 600, whiteSpace: "nowrap" }}>
          <AlertTriangle size={11} aria-hidden />
          Check headline
        </Box>
      )}
    </>
  );
}

interface ViewProps {
  clips: XvClip[];
  currentId: string | null;
  /** The desk's list only: an id for each row, and who is on it */
  rowId?: (id: string) => string;
  onRowFocus?: (id: string) => void;
  onPick: (id: string) => void;
}

const frameSx = { backgroundColor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: "12px", overflow: "hidden" } as const;
const bareBtnSx = { border: 0, background: "none", font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer", "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 } } as const;

/** Large stills with the file's name under each, one group a folder, in the tree's order */
export function ClipIcons({ clips, currentId, rowId, onRowFocus, onPick, currentRef, narrow }: ViewProps & { currentRef?: React.Ref<HTMLButtonElement>; narrow?: boolean }) {
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const groups = new Map<string, XvClip[]>();
  for (const c of treeOrder(clips)) {
    const key = folderOf(c);
    const group = groups.get(key);
    if (group) group.push(c);
    else groups.set(key, [c]);
  }
  const flip = (key: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <Box role={narrow ? undefined : "navigation"} aria-label={narrow ? undefined : "Clips to post"} sx={narrow ? undefined : { ...frameSx, py: 0.5 }}>
      {[...groups].map(([key, files]) => {
        const open = !closed.has(key);
        return (
          <Box component="section" key={key} aria-label={key}>
            <Box component="button" type="button" onClick={() => flip(key)} aria-expanded={open} sx={{ ...bareBtnSx, width: "100%", display: "flex", alignItems: "center", gap: 0.75, px: 1.5, py: 0.75, fontSize: "0.8125rem", fontWeight: 600 }}>
              {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
              <FolderOpen size={15} color="#C09553" aria-hidden />
              <span>{key}</span>
              <Box component="span" sx={{ color: "text.secondary", fontWeight: 400 }}>
                ({files.length})
              </Box>
              <Box component="span" aria-hidden sx={{ flex: 1, borderTop: "1px solid", borderColor: "divider" }} />
            </Box>
            {open && (
              <Box sx={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${narrow ? 112 : 168}px, 1fr))`, gap: narrow ? 0.5 : 1, px: narrow ? 0.75 : 1.5, pb: 1.5, alignItems: "start" }}>
                {files.map((c) => {
                  const current = c.id === currentId;
                  return (
                    <Box
                      key={c.id}
                      component="button"
                      type="button"
                      ref={current ? currentRef : undefined}
                      id={rowId?.(c.id)}
                      aria-current={current ? "true" : undefined}
                      title={`${nameOf(c)}\n${c.headline ?? c.suggestedHeadline ?? ""}`.trim()}
                      onFocus={() => onRowFocus?.(c.id)}
                      onClick={() => onPick(c.id)}
                      sx={{ ...bareBtnSx, minWidth: 0, display: "flex", flexDirection: "column", gap: 0.5, p: 0.75, borderRadius: "8px", ...rowLook(c, current) }}
                    >
                      <ClipFrame id={c.id} src={c.src} fileName={c.fileName} image={c.poster} sx={{ width: "100%", borderRadius: "6px" }}>
                        {c.kind === "live" && <LiveBug size="0.5rem" />}
                        <Box component="span" sx={{ position: "absolute", right: 4, bottom: 4, px: 0.5, borderRadius: "3px", backgroundColor: "rgba(0,0,0,0.78)", color: "#fff", fontSize: "0.6875rem", fontWeight: 700, lineHeight: 1.5 }}>
                          <Box component="span" sx={srOnly}>Length </Box>
                          {fmtDuration(c.duration)}
                        </Box>
                      </ClipFrame>
                      <Box component="span" lang="hi" sx={{ fontSize: "0.75rem", lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>
                        {nameOf(c)}
                      </Box>
                      <Box component="span" sx={{ display: "flex", flexWrap: "wrap", columnGap: 0.75, fontSize: "0.6875rem", color: "text.secondary" }}>
                        <span>{clock(c.receivedAt)}</span>
                        <Notes clip={c} />
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

const COLUMNS: [XvSortKey, string][] = [
  ["name", "Name"],
  ["time", "Time"],
  ["folder", "Folder"],
  ["length", "Length"],
  ["size", "Size"],
];
const lineSx = { display: "grid", gridTemplateColumns: "minmax(220px, 1fr) 56px minmax(100px, 180px) 64px 68px 130px", columnGap: 1.5, alignItems: "center", width: "100%", minWidth: 760, px: 1.5 } as const;
const cutSx = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

/** One line a clip; a click on a column's name sorts by it, a second click turns the order round. Newest first at first */
export function ClipDetails({ clips, currentId, rowId, onRowFocus, onPick, sort, onSort }: ViewProps & { sort: XvSort; onSort: (sort: XvSort) => void }) {
  return (
    <Box role="navigation" aria-label="Clips to post" sx={{ ...frameSx, overflowX: "auto" }}>
      <Box sx={{ ...lineSx, borderBottom: "1px solid", borderColor: "divider" }}>
        {COLUMNS.map(([key, label]) => {
          const on = sort.key === key;
          return (
            <Box
              key={key}
              component="button"
              type="button"
              onClick={() => onSort({ key, down: on ? !sort.down : key === "time" || key === "length" || key === "size" })}
              aria-label={`Sort by ${label}${on ? (sort.down ? ", now descending" : ", now ascending") : ""}`}
              sx={{ ...bareBtnSx, display: "inline-flex", alignItems: "center", gap: 0.5, p: 0, minHeight: 34, fontSize: "0.75rem", fontWeight: 700, color: on ? "text.primary" : "text.secondary" }}
            >
              {label}
              {on && (sort.down ? <ArrowDown size={12} aria-hidden /> : <ArrowUp size={12} aria-hidden />)}
            </Box>
          );
        })}
        <Box component="span" sx={{ fontSize: "0.75rem", fontWeight: 700, color: "text.secondary" }}>
          Notes
        </Box>
      </Box>
      {sortClips(clips, sort).map((c) => {
        const current = c.id === currentId;
        return (
          <Box
            key={c.id}
            component="button"
            type="button"
            id={rowId?.(c.id)}
            aria-current={current ? "true" : undefined}
            title={`${nameOf(c)}\n${c.headline ?? c.suggestedHeadline ?? ""}`.trim()}
            onFocus={() => onRowFocus?.(c.id)}
            onClick={() => onPick(c.id)}
            sx={{ ...bareBtnSx, ...lineSx, minHeight: 30, py: 0.25, fontSize: "0.8125rem", ...rowLook(c, current) }}
          >
            <Box component="span" lang="hi" sx={{ ...cutSx, fontWeight: current ? 600 : 400 }}>
              {nameOf(c)}
            </Box>
            <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>{clock(c.receivedAt)}</Box>
            <Box component="span" sx={{ ...cutSx, color: "text.secondary" }}>{c.innerFolder || folderOf(c)}</Box>
            <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>{fmtDuration(c.duration)}</Box>
            <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>{fmtSize(c.size)}</Box>
            <Box component="span" sx={{ display: "flex", flexDirection: "column", fontSize: "0.6875rem", color: "text.secondary" }}>
              <Notes clip={c} />
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** Details as the side panel has room for it: the name, then time, length, size and notes under it */
function ClipLines({ clips, currentId, onPick, sort, onSort, currentRef }: ViewProps & { sort: XvSort; onSort: (sort: XvSort) => void; currentRef: React.Ref<HTMLButtonElement> }) {
  return (
    <>
      <Box role="group" aria-label="Sort by" sx={{ display: "flex", flexWrap: "wrap", gap: 0.25, px: 1, pb: 0.5 }}>
        {COLUMNS.filter(([key]) => key !== "folder").map(([key, label]) => {
          const on = sort.key === key;
          return (
            <Box
              key={key}
              component="button"
              type="button"
              aria-pressed={on}
              onClick={() => onSort({ key, down: on ? !sort.down : key !== "name" })}
              sx={{ ...bareBtnSx, display: "inline-flex", alignItems: "center", gap: 0.25, px: 0.75, minHeight: 24, borderRadius: "6px", fontSize: "0.6875rem", fontWeight: 700, color: on ? "text.primary" : "text.secondary", backgroundColor: on ? "action.selected" : "transparent" }}
            >
              {label}
              {on && (sort.down ? <ArrowDown size={11} aria-hidden /> : <ArrowUp size={11} aria-hidden />)}
            </Box>
          );
        })}
      </Box>
      {sortClips(clips, sort).map((c) => {
        const current = c.id === currentId;
        return (
          <Box
            key={c.id}
            component="button"
            type="button"
            ref={current ? currentRef : undefined}
            aria-current={current ? "true" : undefined}
            title={`${nameOf(c)}\n${c.headline ?? c.suggestedHeadline ?? ""}`.trim()}
            onClick={() => onPick(c.id)}
            sx={{ ...bareBtnSx, width: "100%", display: "block", px: 1.5, py: 0.625, borderTop: "1px solid", borderColor: "divider", ...rowLook(c, current) }}
          >
            <Box component="span" lang="hi" sx={{ ...cutSx, display: "block", fontSize: "0.8125rem", fontWeight: current ? 600 : 400 }}>
              {nameOf(c)}
            </Box>
            <Box component="span" sx={{ display: "flex", flexWrap: "wrap", columnGap: 0.75, fontSize: "0.6875rem", color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
              <span>{clock(c.receivedAt)}</span>
              <span>{fmtDuration(c.duration)}</span>
              <span>{fmtSize(c.size)}</span>
              <Notes clip={c} />
            </Box>
          </Box>
        );
      })}
    </>
  );
}

export interface XvPanelView {
  view: XvView;
  onView: (view: XvView) => void;
  sort: XvSort;
  onSort: (sort: XvSort) => void;
}

/** The editor's Clips panel: the folder's other clips in the chosen view, the open one marked and kept in sight */
export function ClipsPanel({ clips, currentId, onPick, view, onView, sort, onSort }: { clips: XvClip[]; currentId: string; onPick: (id: string) => void } & XvPanelView) {
  const navRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  // The panel is rebuilt for each clip (the editor body is keyed by clip), so folders start open and the open clip's
  // row is always there to scroll to
  useEffect(() => {
    keepInView(navRef.current, currentRef.current);
  }, [currentId, view]);
  const shared = { clips, currentId, onPick };
  return (
    <>
      <PanelHead title="Clips" aside={`${clips.length} in the folder`} hint={view === "tree" ? TREE_HINT : "J and K move to the next and previous clip, in this order."}>
        <Box>
          <ViewSwitch view={view} onChange={onView} />
        </Box>
      </PanelHead>
      <Box ref={navRef} role="navigation" aria-label="Clip folders" sx={{ flex: 1, minHeight: 0, overflow: "auto", py: 0.5 }}>
        {view === "tree" && <ClipTree clips={clips} currentId={currentId} onPick={onPick} currentRef={currentRef} />}
        {view === "icons" && <ClipIcons {...shared} currentRef={currentRef} narrow />}
        {view === "details" && <ClipLines {...shared} sort={sort} onSort={onSort} currentRef={currentRef} />}
      </Box>
    </>
  );
}
