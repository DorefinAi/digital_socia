// The one post box: the heading, then the tag line, typed, edited and copied as one text, as on the X desk. This is
// the glue between the X desk's own reading of such a box (BreakingDesk/postBox.ts, used unchanged) and this desk's
// draft, which keeps the heading (title) and a row for each hashtag and handle. Every tag is an ordinary row here, the
// brand tag and #FINVideo too, so each can be deleted. No React, so `node --test` runs it (xvBox.test.ts).

import { findUrl, countChars } from "../../../components/Newsroom/BreakingDesk/socialText";
import { BREAKING_POST_MAX } from "../../../components/Newsroom/BreakingDesk/crispLine";
import { SERVER_HASHTAGS_MAX, SERVER_MENTIONS_MAX, readPostBox, splitPost, tagKey, type PostBox } from "../../../components/Newsroom/BreakingDesk/postBox";
import type { TagRow, XvDraft } from "./deskState";
import { FIN_VIDEO_TAG, INDIA_BRAND_TAG, RAJASTHAN_BRAND_TAG, composeTweet } from "./xvTitle";

/** The longest post the desk can copy by hand, as on the X desk */
export const XV_POST_MAX = BREAKING_POST_MAX;
export const XV_HASHTAGS_MAX = SERVER_HASHTAGS_MAX;
export const XV_MENTIONS_MAX = SERVER_MENTIONS_MAX;

const BRAND_KEYS = [RAJASTHAN_BRAND_TAG, INDIA_BRAND_TAG].map(tagKey);
const format = (body: string, hashtags: string[], mentions: string[]) => composeTweet(body, [...hashtags, ...mentions].join(" "));
const onValues = (rows: readonly TagRow[]) => rows.filter((t) => t.on).map((t) => t.value);

/** Whether the draft already lists every tag as a row of its own: #FINVideo is a row only then */
const isBoxDraft = (d: XvDraft) => d.hashtags.some((t) => tagKey(t.value) === tagKey(FIN_VIDEO_TAG));

/**
 * The draft with the brand tag and #FINVideo as rows, first, in the order they were posted before: a suggestion, or a
 * draft saved before the one box. Returns a draft that already has them as it is.
 */
export function toBoxDraft(d: XvDraft, brand: string | null): XvDraft {
  if (isBoxDraft(d)) return d;
  const lead: TagRow[] = [...(brand ? [{ value: brand, on: d.brandOn }] : []), { value: FIN_VIDEO_TAG, on: true }];
  const seen = new Set(lead.map((t) => tagKey(t.value)));
  const rest = d.hashtags.filter((t) => {
    const key = tagKey(t.value);
    // A second brand tag that disagrees was never posted
    if (seen.has(key) || (brand && BRAND_KEYS.includes(key))) return false;
    seen.add(key);
    return true;
  });
  return { ...d, brandOn: false, hashtags: [...lead, ...rest] };
}

/** The box's text for a draft. With no heading yet, two empty lines stay on top for it to be typed in */
export function boxText(d: XvDraft): string {
  const tags = format("", onValues(d.hashtags), onValues(d.mentions));
  if (!d.title.trim()) return tags ? `\n\n${tags}` : "";
  return format(d.title, onValues(d.hashtags), onValues(d.mentions));
}

/** The box as the X desk reads it: the post as copied (finalText), and why a last line isn't tags (problem) */
export const readBox = (text: string): PostBox => readPostBox(text, format, { strict: true });

/** The post's length as copied, counted as X counts it */
export const boxLength = (text: string) => countChars(readBox(text).finalText, "X (Twitter)");

/**
 * The rows after the box says `inBox`: a tag in the box is ticked (in the box's spelling), one not in it is unticked,
 * a new one is added. A tag the desk typed and then took out goes altogether, so a half-typed word leaves no row
 * behind. Ticked rows take the box's order; unticked ones keep their places.
 */
function rowsFromBox(rows: readonly TagRow[], inBox: readonly string[]): TagRow[] {
  const left = new Map(inBox.map((v, i) => [tagKey(v), { value: v, i }]));
  const place = new Map(inBox.map((v, i) => [tagKey(v), i]));
  const next: TagRow[] = [];
  for (const row of rows) {
    const key = tagKey(row.value);
    const found = left.get(key);
    left.delete(key);
    if (found) next.push({ ...row, value: found.value, on: true });
    else if (!(row.added && row.on)) next.push({ ...row, on: false });
  }
  for (const { value } of left.values()) next.push({ value, on: true, added: true });
  const ticked = next.filter((t) => t.on).sort((a, b) => place.get(tagKey(a.value))! - place.get(tagKey(b.value))!);
  let n = 0;
  return next.map((t) => (t.on ? ticked[n++]! : t));
}

/** The draft's heading and ticks as the box now reads */
export function draftFromBox(d: XvDraft, text: string): XvDraft {
  // Lenient: a lone # or @ still being typed doesn't turn the whole tag line into plain text
  const split = splitPost(text, { strict: true, lenient: true });
  return { ...d, title: split.body.trim(), hashtags: rowsFromBox(d.hashtags, split.hashtags), mentions: rowsFromBox(d.mentions, split.mentions) };
}

/** The brand tag swapped for `brand` where it stands (put first when there was none; taken out for null) */
export function withBrand(rows: readonly TagRow[], brand: string | null): TagRow[] {
  const at = rows.findIndex((t) => BRAND_KEYS.includes(tagKey(t.value)));
  if (brand && at >= 0 && tagKey(rows[at]!.value) === tagKey(brand)) return [...rows];
  const rest = rows.filter((t) => !BRAND_KEYS.includes(tagKey(t.value)));
  if (!brand) return rest;
  rest.splice(Math.max(0, at), 0, { value: brand, on: at >= 0 ? rows[at]!.on : true });
  return rest;
}

/** Why the box's post can't go to X as it stands, or null */
export function boxBlock(text: string): string | null {
  const box = readBox(text);
  const { hashtags, mentions } = box.split;
  if (!box.split.body.trim()) return "The heading is empty";
  if (findUrl(box.finalText)) return "X posts can't carry links. Remove the link";
  if (box.overflow || hashtags.length > XV_HASHTAGS_MAX || mentions.length > XV_MENTIONS_MAX) return `Up to ${XV_HASHTAGS_MAX} hashtags and ${XV_MENTIONS_MAX} mentions`;
  if (box.unsavable) return box.problem;
  const length = countChars(box.finalText, "X (Twitter)");
  return length > XV_POST_MAX ? `${length - XV_POST_MAX} over the ${XV_POST_MAX}-character limit` : null;
}
