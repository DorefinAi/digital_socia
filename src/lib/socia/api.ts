// Every Socia endpoint the desk uses, one function each. Shapes: ./types.ts.

import { ApiError, api, sendKeepalive, setCsrfToken } from "./client";
import { SOCIA_API_URL } from "./config";
import { COUNTS_PATH, facetsPath, QUEUE_PAGE_MAX, type QueueDay, queuePath, readQueueView, storySearchPath } from "./queueDay";
import type {
  CardTemplateLayout, CopyPostedResult, Counts, DeskHandle, DraftPatch, HandleSearchItem, QueueFacets, QueueQuery, DraftView, IngestStatus, Me, OrgCardTemplate, OrgCardTemplateLayout, OrgCardTemplatePatch, PostCheck, PublishedPost, QueueResponse, QueueView, RejectReasonCode, SignInStep, StorySearchResponse, UserCardTemplate,
} from "./types";

const enc = encodeURIComponent;

// ─── Auth ────────────────────────────────────────────────────────────────────
export async function login(email: string, password: string) {
  const res = await api<{ csrfToken: string; next: SignInStep }>("POST", "/auth/login", { email, password });
  setCsrfToken(res.csrfToken);
  return res;
}

export const verifyTotp = (code: string) => api<{ ok: true }>("POST", "/auth/totp", { code });
export const startTotpSetup = () => api<{ secret: string; otpauthUri: string }>("POST", "/auth/totp/setup");
export const enableTotp = (code: string) => api<{ ok: true }>("POST", "/auth/totp/enable", { code });

export async function fetchMe() {
  const me = await api<Me>("GET", "/me");
  setCsrfToken(me.csrfToken);
  return me;
}

export async function logout() {
  try {
    await api<{ ok: true }>("POST", "/auth/logout");
  } finally {
    setCsrfToken(null);
  }
}

// ─── Queue ───────────────────────────────────────────────────────────────────
/**
 * `query` filters on the server (phase1-contract.md §1); unset fields are left out. `fields: "list"`: slim inbox
 * rows (no postText, bodyText, storyBody, cardUrl, length), for the phase 1 inbox lists only. The browser
 * revalidates with the server's ETag ("no-cache"), so an unchanged page costs a 304.
 */
export function fetchQueue(view: QueueView, limit = 100, query?: QueueQuery, before?: string, signal?: AbortSignal, fields?: "list") {
  return api<QueueResponse>("GET", queuePath(view, limit, query, before, fields), undefined, { signal, cache: "no-cache" });
}
export { QUEUE_DAY_PAGES, QUEUE_PAGE_MAX, mergeQueueHead, queuePath, type QueueDay } from "./queueDay";

/**
 * Every story of one IST day (`query.day`), page by page (queueDay.readQueueDay), so the desk can count the
 * whole day. Without a day it reads one page only: the undated inbox has no end worth reading.
 */
export async function fetchQueueDay(view: QueueView, query?: QueueQuery, signal?: AbortSignal, fields?: "list"): Promise<QueueDay> {
  return readQueueView((before, s) => fetchQueue(view, QUEUE_PAGE_MAX, query, before, s, fields), !!query?.day, signal);
}
/** Counts for the queue filters over the whole view (phase 1); without the plain Breaking files (queueDay facetsPath) */
export const fetchQueueFacets = (view: "inbox" | "posted") => api<QueueFacets>("GET", facetsPath(view), undefined, { cache: "no-cache" });
/** ETag-revalidated like the queue ("no-cache"); draft counts without the plain Breaking files (queueDay COUNTS_PATH) */
export const fetchCounts = () => api<Counts>("GET", COUNTS_PATH, undefined, { cache: "no-cache" });

// ─── Draft ───────────────────────────────────────────────────────────────────
export const fetchDraft = (id: string) => api<DraftView>("GET", `/drafts/${enc(id)}`);
/** The draft id behind a readable ?story=<linkSlug> link; 404 when no draft has that slug (or on an older server) */
export const resolveStory = (linkSlug: string) => api<{ id: string }>("GET", `/drafts/resolve?story=${enc(linkSlug)}`);
export const claimDraft = (id: string) => api<DraftView>("POST", `/drafts/${enc(id)}/claim`);
export const heartbeat = (id: string) => api<{ until: string }>("POST", `/drafts/${enc(id)}/heartbeat`);
export const releaseDraft = (id: string) => api<{ ok: true }>("POST", `/drafts/${enc(id)}/release`);
export const saveDraft = (id: string, patch: DraftPatch) => api<DraftView>("PATCH", `/drafts/${enc(id)}`, patch);
/**
 * Adds an X handle to the desk's handle directory (verified, source "desk") so drafts may carry it as a
 * mention. 201 when new, 200 when it was already there (`created` says which). 400 bad handle, 403 without
 * draft.edit, 409 handle_unverified, 429 rate_limited (20 new handles per person per 10 minutes).
 */
export const addDeskHandle = (handle: string) => api<DeskHandle>("POST", "/handles/desk", { handle });
/** The editor's @ / # lookup: verified directory and data-file handles, or place and rule hashtags, starting with q */
export const searchHandles = (q: string, kind: "mention" | "hashtag", signal?: AbortSignal) =>
  api<{ items: HandleSearchItem[] }>("GET", `/handles?mode=prefix&kind=${kind}&q=${enc(q)}`, undefined, { signal });
export const checkPost = (bodyText: string, hashtags: string[], mentions: string[]) => api<PostCheck>("POST", "/x/check", { bodyText, hashtags, mentions });
export const approveDraft = (id: string, version: number) => api<{ jobId: string; sendAt: string }>("POST", `/drafts/${enc(id)}/approve`, { version });
export const undoJob = (jobId: string) => api<DraftView>("POST", `/jobs/${enc(jobId)}/undo`);
export const rejectDraft = (id: string, reason: RejectReasonCode, note?: string) =>
  api<{ ok: true }>("POST", `/drafts/${enc(id)}/reject`, note ? { reason, note } : { reason });
export const restoreDraft = (id: string) => api<DraftView>("POST", `/drafts/${enc(id)}/restore`);
/** Makes the card the operator designed in the editor the one that gets posted (PNG, up to 5 MB). */
export const uploadCard = (id: string, version: number, png: Blob) => api<DraftView>("PUT", `/drafts/${enc(id)}/card?version=${version}`, png);
/** Back to the automatically drawn card. */
export const resetCard = (id: string, version: number) => api<DraftView>("DELETE", `/drafts/${enc(id)}/card?version=${version}`);
/** Records a post the operator made by hand on X, with its link. */
export const markPosted = (id: string, version: number, permalink: string) =>
  api<{ postId: string; permalink: string }>("POST", `/drafts/${enc(id)}/mark-posted`, { version, permalink });
/** Copy & Mark Posted: the browser has copied the post text; this moves the draft to Posted (no link). */
export const copyPosted = (id: string, version: number) => api<CopyPostedResult>("POST", `/drafts/${enc(id)}/copy-posted`, { version });
/** Within `undoUntil`: back to the queue */
export const undoCopyPosted = (id: string) => api<DraftView>("POST", `/drafts/${enc(id)}/copy-posted/undo`);
/** "Add card": the server draws the card (202, `card.state: "rendering"`); safe to call again */
export const renderCard = (id: string) => api<DraftView>("POST", `/drafts/${enc(id)}/card/render`);
export const retryDraft = (id: string) => api<{ jobId: string }>("POST", `/drafts/${enc(id)}/retry`);
/**
 * Fix a posted story: holds it for editing while it stays posted (status "published", claim mine). The
 * heartbeat keeps the hold; saveDraft and uploadCard work under it. 409 held_by_other, 403 forbidden (only
 * the person who posted it or an admin), 409 too_late (today's posts only), 409 invalid_state.
 */
export const startCorrection = (id: string) => api<DraftView>("POST", `/drafts/${enc(id)}/correction`);
/** Ends the correction hold; the story stays posted. */
export const finishCorrection = (id: string) => api<DraftView>("POST", `/drafts/${enc(id)}/correction/done`);
/** finishCorrection for a closing tab (pagehide): a keepalive request nobody waits for. A second end is a no-op on the server. */
export const finishCorrectionOnExit = (id: string) => sendKeepalive("POST", `/drafts/${enc(id)}/correction/done`);

// ─── Live presence (live.tsx) ─────────────────────────────────────────────────
// The stream is an EventSource on /live/stream; these POSTs carry the `clientId` its `hello` event gave. Each
// answers { ok, error?, mode? }. A server without live presence answers 404, and live.tsx then stays off.

export interface LiveAnswer {
  ok: boolean;
  error?: string;
  mode?: "edit" | "watch";
}

/**
 * The live stream's URL (through the /socia-api proxy, or the API's own origin in direct mode). `probe`: the
 * startup check, which the server answers at once without counting it as a stream.
 */
export const liveStreamUrl = (platform = "x", probe = false) => `${SOCIA_API_URL}/live/stream?platform=${encodeURIComponent(platform)}${probe ? "&probe=1" : ""}`;
export const liveJoin = (clientId: string, draftId: string, mode: "edit" | "watch") => api<LiveAnswer>("POST", "/live/join", { clientId, draftId, mode });
export const liveLeave = (clientId: string, draftId: string) => api<LiveAnswer>("POST", "/live/leave", { clientId, draftId });
/** liveLeave for a closing tab (pagehide): a keepalive request nobody waits for */
export const liveLeaveOnExit = (clientId: string, draftId: string) => sendKeepalive("POST", "/live/leave", { clientId, draftId });
export const liveState = (clientId: string, s: { draftId: string; text: string; selStart: number; selEnd: number; version: number }) =>
  api<LiveAnswer>("POST", "/live/state", { clientId, ...s });
export const liveTakeoverRequest = (clientId: string, draftId: string) => api<LiveAnswer>("POST", "/live/takeover/request", { clientId, draftId });
export const liveTakeoverAnswer = (clientId: string, draftId: string, requesterId: string, accept: boolean) =>
  api<LiveAnswer>("POST", "/live/takeover/answer", { clientId, draftId, requesterId, accept });

// ─── Published ───────────────────────────────────────────────────────────────
// Polled: revalidates with the API's ETag, so an unchanged list comes back as a body-less 304
export const fetchPosts = (limit = 50) => api<{ items: PublishedPost[] }>("GET", `/posts?limit=${limit}`, undefined, { cache: "no-cache" });
export const recallPost = (id: string, reason: string) => api<{ jobId: string }>("POST", `/posts/${enc(id)}/recall`, { reason });

// ─── Card background (one per user per platform) ─────────────────────────────
/** The signed-in user's card background, or null when they have not uploaded one. */
export const fetchCardTemplate = (platform = "x") =>
  api<{ template: UserCardTemplate | null }>("GET", `/me/card-template?platform=${enc(platform)}`);
/** Creates or replaces the background (PNG or JPEG, up to 5 MB, both sides at least 600 px). The layout is kept on replace. */
export const uploadCardTemplate = (image: Blob, platform = "x") =>
  api<{ template: UserCardTemplate }>("PUT", `/me/card-template?platform=${enc(platform)}`, image);
export const saveCardTemplateLayout = (layout: CardTemplateLayout, platform = "x") =>
  api<{ template: UserCardTemplate }>("PATCH", `/me/card-template?platform=${enc(platform)}`, { layout });
export const deleteCardTemplate = (platform = "x") => api<unknown>("DELETE", `/me/card-template?platform=${enc(platform)}`);

// ─── Org card templates (shared by the desk; org-card-templates-contract.md) ─
/** The desk's shared card designs, sorted by the server. An older server without the route (404) has none: []. */
export async function fetchOrgCardTemplates(platform = "x"): Promise<OrgCardTemplate[]> {
  try {
    const res = await api<{ templates?: OrgCardTemplate[] }>("GET", `/card-templates?platform=${enc(platform)}`);
    return Array.isArray(res.templates) ? res.templates : [];
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return [];
    throw err;
  }
}
/** Moves the date slot and text box of a shared template (Settings permission). */
export const saveOrgCardTemplateLayout = (slug: string, layout: OrgCardTemplateLayout) =>
  api<{ template: OrgCardTemplate }>("PATCH", `/card-templates/${enc(slug)}`, { layout });
/** Adds a shared template (PNG or JPEG, up to 5 MB, each side 600–4000 px). It starts with the server's default text area. */
export const uploadOrgCardTemplate = (image: Blob, label: string, platform = "x") =>
  api<{ template: OrgCardTemplate }>("POST", `/card-templates?platform=${enc(platform)}&label=${enc(label)}`, image);
/** Rename or move the text area (the uploader or an admin); defaultFor is admin only and moves the tag off every other template. */
export const updateOrgCardTemplate = (slug: string, patch: OrgCardTemplatePatch) =>
  api<{ template: OrgCardTemplate }>("PATCH", `/card-templates/${enc(slug)}`, patch);
/** Admin only. Cards already posted keep their own image. */
export const deleteOrgCardTemplate = (slug: string) => api<unknown>("DELETE", `/card-templates/${enc(slug)}`);

// ─── Story search ────────────────────────────────────────────────────────────
/** Stories matching `q` in Hindi or English (1–100 characters; `limit` 1–50). 429 rate_limited when typed too fast. */
export function searchStories(q: string, limit = 20, signal?: AbortSignal) {
  return api<StorySearchResponse>("GET", storySearchPath(q, limit), undefined, { signal });
}

// ─── Source health ───────────────────────────────────────────────────────────
export const fetchIngestStatus = () => api<IngestStatus>("GET", "/ingest/status");
/**
 * "Scan now": asks the worker to read the share straight away (it notices within ~1 s). 202 { queued: true };
 * 429 when someone in the org asked in the last 3 s (that scan is already on its way, so it is not an error here).
 */
export async function scanNow(): Promise<boolean> {
  try {
    await api<{ queued: boolean }>("POST", "/ingest/scan");
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 429) return true;
    throw err;
  }
}

/**
 * Tab badges and dashboard counts. Uses GET /x/counts; while that route is missing on a server
 * (404), derives the same numbers from the queue views and the published list.
 */
export async function fetchCountsOrDerive(): Promise<Counts> {
  try {
    return await fetchCounts();
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 404) throw err;
  }
  const [inbox, sending, rejected, failed, posts] = await Promise.all([
    fetchQueue("inbox", 200), fetchQueue("sending", 200), fetchQueue("rejected", 200), fetchQueue("failed", 200), fetchPosts(200),
  ]);
  const today = new Date().toDateString();
  const claimed = inbox.items.filter((i) => i.status === "claimed").length;
  return {
    byStatus: { ready: inbox.items.length - claimed, claimed, rejected: rejected.items.length },
    byView: { inbox: inbox.items.length, sending: sending.items.length, rejected: rejected.items.length, failed: failed.items.length },
    publishedToday: posts.items.filter((p) => !p.recalled && new Date(p.publishedAt).toDateString() === today).length,
    cap: inbox.cap,
  };
}
