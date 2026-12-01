// The X Videos desk's live data: the backend's clip → the desk's clip, and the list merge that keeps the tab's own choices.
// Run: node --import ./src/components/Newsroom/BreakingDesk/video/timeline/__checks__/resolve-ts.mjs --test src/features/xvideos/lib/api.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { toXvClip, xvClipsPath, xvRescanPath, type XvWireClip } from "./wire";
import { dayLabel, demoFolders, findDay, istDay, latestDay, monthLabel, toXvFolders } from "./folders";
import { deskReducer, initialDraft, postedParts, savedDraftOf, suggestedDraft, syncClips, type DeskState } from "../components/deskState";

const wire = (over: Partial<XvWireClip> = {}): XvWireClip => ({
  id: "c1",
  fileName: "x...done......Kota News.mp4",
  shareName: "x...done......Kota News.mp4",
  title: "Kota News",
  src: "/xvideos/clips/c1/video",
  poster: "/xvideos/clips/c1/poster",
  folder: ["24-11-2026", "Convert 3 pm to"],
  receivedAt: "2026-11-24T10:00:00.000Z",
  duration: 93,
  size: 1000,
  kind: "clip",
  district: "",
  suggestedHeadline: null,
  transcript: [],
  screenText: [],
  frames: [{ where: "first", at: 0, src: "/xvideos/clips/c1/frames/f_0001.jpg", text: "" }],
  heard: [],
  channelLabel: null,
  hashtags: [],
  mentions: [],
  status: "posted",
  innerFolder: "Convert 3 pm to",
  day: "2026-11-24",
  picked: true,
  done: true,
  headlineSource: null,
  gone: false,
  ...over,
});

const desk = (over: Partial<DeskState> = {}): DeskState => ({ clips: [], day: null, parked: {}, drafts: {}, undo: [], ...over });

test("media links point at the API; a clip done on the share shows as posted", () => {
  const c = toXvClip(wire(), "http://api:8210");
  assert.equal(c.src, "http://api:8210/xvideos/clips/c1/video");
  assert.equal(c.poster, "http://api:8210/xvideos/clips/c1/poster");
  assert.equal(c.frames?.[0]?.src, "http://api:8210/xvideos/clips/c1/frames/f_0001.jpg");
  assert.equal(c.status, "posted");
  assert.equal(c.postedAt, "2026-11-24T10:00:00.000Z");
  assert.equal(c.topic, "Kota News");
});

test("a clip still being read keeps its progress; a failed one says why", () => {
  assert.equal(toXvClip(wire({ status: "new", readingProgress: 20 })).readingProgress, 20);
  assert.equal(toXvClip(wire({ status: "new", error: "probe: no video stream" })).loadError, "probe: no video stream");
});

test("the list merge keeps a reject still on its way and a transcript already fetched", () => {
  const had = [{ ...toXvClip(wire({ status: "new" })), status: "rejected" as const, rejectedReason: "duplicate", transcript: [{ at: 0, text: "नमस्कार" }] }];
  const id = had[0]!.id;
  const [merged] = syncClips(had, [toXvClip(wire({ status: "new" }))], { [id]: { at: 100, pending: true } }, 200);
  assert.equal(merged?.status, "rejected");
  assert.equal(merged?.rejectedReason, "duplicate");
  assert.deepEqual(merged?.transcript, [{ at: 0, text: "नमस्कार" }]);
});

test("a list asked for before the desk's last action leaves that clip alone; a newer list (or a failed action) wins", () => {
  const had = [{ ...toXvClip(wire({ status: "new", done: false })), status: "new" as const }];
  const id = had[0]!.id;
  const staleList = [toXvClip(wire({ status: "posted", postId: 5, done: false }))];
  // Undone at 300 (answer back), a poll asked for at 250 still says posted: kept new
  assert.equal(syncClips(had, staleList, { [id]: { at: 300, pending: false } }, 250)[0]?.status, "new");
  // A list asked for after the undo says posted: the backend wins
  assert.equal(syncClips(had, staleList, { [id]: { at: 300, pending: false } }, 400)[0]?.status, "posted");
  // No action on the clip: the backend wins
  assert.equal(syncClips(had, staleList, {}, 1)[0]?.status, "posted");
});

test("a failed post goes back to what the backend says, and leaves the undo bar", () => {
  const clip = toXvClip(wire({ status: "new", done: false }));
  let state: DeskState = { clips: [clip], day: null, parked: {}, drafts: {}, undo: [] };
  state = deskReducer(state, { type: "clip/post", id: clip.id, text: "t", at: 1 });
  state = deskReducer(state, { type: "clip/sending", id: clip.id, at: 10 });
  // A poll on its way while the post is pending does not undo it
  state = deskReducer(state, { type: "clips/sync", day: null, clips: [toXvClip(wire({ status: "new", done: false }))], requestedAt: 20 });
  assert.equal(state.clips[0]!.status, "posted");
  state = deskReducer(state, { type: "clip/failed", id: clip.id });
  state = deskReducer(state, { type: "clips/sync", day: null, clips: [toXvClip(wire({ status: "new", done: false }))], requestedAt: 30 });
  assert.equal(state.clips[0]!.status, "new");
  assert.deepEqual(state.undo, []);
});

test("the list merge takes new clips and drops ones the backend no longer lists", () => {
  const out = syncClips([toXvClip(wire({ id: "old" }))], [toXvClip(wire({ id: "c2" }))]);
  assert.deepEqual(out.map((c) => c.id), ["c2"]);
});

test("a clip's detail adds its transcript but never rolls back a newer list's status", () => {
  const listed = { ...toXvClip(wire({ status: "new" })), readingProgress: undefined };
  const slowDetail = { ...toXvClip(wire({ status: "new", readingProgress: 20 })), transcript: [{ at: 1, text: "जयपुर" }] };
  const out = deskReducer(desk({ clips: [listed] }), { type: "clip/detail", clip: slowDetail });
  assert.equal(out.clips[0]?.readingProgress, undefined);
  assert.deepEqual(out.clips[0]?.transcript, [{ at: 1, text: "जयपुर" }]);
});

test("the new wire fields reach the clip: inner folder, day, x mark, where the headline came from", () => {
  const c = toXvClip(wire({ status: "new", done: false, headlineSource: "file_name", suggestedHeadline: "SI भर्ती … गिरफ्तार" }));
  assert.equal(c.innerFolder, "Convert 3 pm to");
  assert.equal(c.day, "2026-11-24");
  assert.equal(c.picked, true);
  assert.equal(c.headlineSource, "file_name");
  assert.equal(c.gone, false);
  assert.equal(c.status, "new");
});

test("a loose file has no inner folder; an unmarked file is not picked; an unknown headline source reads as none", () => {
  const c = toXvClip(wire({ innerFolder: "", picked: false, headlineSource: "ocr" as never }));
  assert.equal(c.innerFolder, "");
  assert.equal(c.picked, false);
  assert.equal(c.headlineSource, null);
});

test("a headline the model wrote from the screen says so", () => {
  const c = toXvClip(wire({ headlineSource: "screen", suggestedHeadline: "पोकरण-जोधपुर हाईवे पर सेना की एंबलेंस पलटी" }));
  assert.equal(c.headlineSource, "screen");
  assert.equal(c.suggestedHeadline, "पोकरण-जोधपुर हाईवे पर सेना की एंबलेंस पलटी");
});

test("a clip marked done on the share shows as posted even if its status lags", () => {
  assert.equal(toXvClip(wire({ status: "new", done: true })).status, "posted");
  assert.equal(toXvClip(wire({ status: "rejected", done: true })).status, "rejected");
});

test("the folders answer: newest first, days under their own month, today always listed", () => {
  const f = toXvFolders({
    today: "2026-12-01",
    months: [
      { month: "2026-11", days: [{ day: "2026-11-26", clips: 9, picked: 4, done: 2 }, { day: "2026-11-27", clips: 14, picked: 3, done: 1 }] },
      { month: "2026-10", days: [{ day: "2026-10-31", clips: 2, picked: 0, done: 0 }] },
    ],
  });
  assert.equal(f.today, "2026-12-01");
  assert.deepEqual(f.months.map((m) => m.month), ["2026-12", "2026-11", "2026-10"]);
  assert.deepEqual(f.months[0]?.days, [{ day: "2026-12-01", clips: 0, picked: 0, done: 0 }]);
  assert.deepEqual(f.months[1]?.days.map((d) => d.day), ["2026-11-27", "2026-11-26"]);
  assert.deepEqual(findDay(f, "2026-11-27"), { day: "2026-11-27", clips: 14, picked: 3, done: 1 });
  assert.equal(findDay(f, "2026-11-25"), undefined);
});

test("an old answer that still sends gone counts is read without them", () => {
  const f = toXvFolders({ today: "2026-11-27", months: [{ month: "2026-11", days: [{ day: "2026-11-27", clips: 3, picked: 1, done: 0, gone: 5 }] }] });
  assert.deepEqual(findDay(f, "2026-11-27"), { day: "2026-11-27", clips: 3, picked: 1, done: 0 });
});

test("the folders answer drops bad days and counts, and lists a day once", () => {
  const f = toXvFolders(
    { months: [{ month: "2026-11", days: [{ day: "27-11-2026", clips: 3 }, { day: "2026-11-27", clips: -2, picked: "4", done: 1.7 }, { day: "2026-11-27", clips: 99 }] }] },
    "2026-11-27",
  );
  assert.equal(f.today, "2026-11-27");
  assert.deepEqual(f.months, [{ month: "2026-11", days: [{ day: "2026-11-27", clips: 0, picked: 0, done: 1 }] }]);
  assert.deepEqual(toXvFolders(null, "2026-11-27").months, [{ month: "2026-11", days: [{ day: "2026-11-27", clips: 0, picked: 0, done: 0 }] }]);
});

test("days read as the desk says them, and today is India's date", () => {
  assert.equal(dayLabel("2026-11-27"), "Fri 27 Nov");
  assert.equal(monthLabel("2026-11"), "Nov 2026");
  // 20:00 UTC on 26 Nov is already 27 Nov in India
  assert.equal(istDay(Date.parse("2026-11-26T20:00:00Z")), "2026-11-27");
  assert.equal(istDay(Date.parse("2026-11-26T18:00:00Z")), "2026-11-26");
});

test("the demo's one day counts its clips, the x-marked ones and the posted ones", () => {
  const f = demoFolders([{ picked: true, status: "new" }, { picked: false, status: "posted" }, { status: "new" }], "2026-11-27");
  assert.deepEqual(findDay(f, "2026-11-27"), { day: "2026-11-27", clips: 3, picked: 1, done: 1 });
});

test("another day's list replaces the shown one; going back brings this tab's reject with it", () => {
  // Not done on the share: the sample is by default, which would make it a posted clip, and those cannot be rejected
  const a = toXvClip(wire({ id: "a", status: "new", done: false, day: "2026-11-27" }));
  const b = toXvClip(wire({ id: "b", status: "new", day: "2026-11-26" }));
  let s = deskReducer(desk(), { type: "clips/sync", day: "2026-11-27", clips: [a] });
  s = deskReducer(s, { type: "clip/reject", id: "a", reason: "duplicate" });
  // Sent to the backend, its answer still on its way
  s = deskReducer(s, { type: "clip/sending", id: "a", at: 10 });
  s = deskReducer(s, { type: "day/switch", day: "2026-11-26" });
  assert.equal(s.day, "2026-11-26");
  assert.deepEqual(s.clips, [], "nothing of the 27th is listed under the 26th while its list loads");
  s = deskReducer(s, { type: "clips/sync", day: "2026-11-26", clips: [b] });
  assert.deepEqual(s.clips.map((c) => c.id), ["b"]);
  s = deskReducer(s, { type: "day/switch", day: "2026-11-27" });
  assert.deepEqual(s.clips.map((c) => c.id), ["a"]);
  s = deskReducer(s, { type: "clips/sync", day: "2026-11-27", clips: [a] });
  assert.equal(s.clips[0]?.status, "rejected");
});

test("the date rolling over: today's list for a new day switches to it", () => {
  const old = toXvClip(wire({ id: "old", status: "new", day: "2026-11-27" }));
  const fresh = toXvClip(wire({ id: "new", status: "new", day: "2026-11-28" }));
  let s = deskReducer(desk(), { type: "clips/sync", day: "2026-11-27", clips: [old] });
  s = deskReducer(s, { type: "clip/post", id: "old", text: "t", at: Date.now() });
  s = deskReducer(s, { type: "clips/sync", day: "2026-11-28", clips: [fresh] });
  assert.equal(s.day, "2026-11-28");
  assert.deepEqual(s.clips.map((c) => c.id), ["new"]);
  assert.deepEqual(s.undo, [], "the undo bar only offers the shown day's posts");
  assert.deepEqual(s.parked["2026-11-27"]?.map((c) => c.status), ["posted"]);
});

test("the list and the rescan ask for the shown day, or for today with no day at all", () => {
  assert.equal(xvClipsPath("2026-11-26"), "/xvideos/clips?day=2026-11-26");
  assert.equal(xvClipsPath(null), "/xvideos/clips");
  assert.equal(xvRescanPath("2026-11-26"), "/xvideos/rescan?day=2026-11-26");
  assert.equal(xvRescanPath(null), "/xvideos/rescan");
});

test("just after midnight the newest day is today, even while the folders still say yesterday", () => {
  // Folders answered before midnight; the browser's IST date has moved on
  assert.equal(latestDay("2026-11-27", istDay(Date.parse("2026-11-27T18:31:00Z")), "2026-11-27"), "2026-11-28");
  // The list already rolled to the new day before the folders did
  assert.equal(latestDay("2026-11-27", "2026-11-27", "2026-11-28"), "2026-11-28");
  // A picked older day never counts as today
  assert.equal(latestDay("2026-11-27", "2026-11-27", "2026-11-20"), "2026-11-27");
  // Missing or bad days are skipped
  assert.equal(latestDay(undefined, null, "28-11-2026", "2026-11-27"), "2026-11-27");
  assert.equal(latestDay(), null);
});

test("the composed post comes through: place, region, label, tags on and off", () => {
  const c = toXvClip(
    wire({
      district: "Tonk",
      region: "rajasthan",
      channelLabel: "Tonk News",
      hashtags: [{ value: "#Tonk", on: true }, { value: "#RajasthanNews", on: false }],
      mentions: [{ value: "@TonkPolice", on: true }],
    }),
  );
  assert.equal(c.district, "Tonk");
  assert.equal(c.region, "rajasthan");
  assert.equal(c.channelLabel, "Tonk News");
  assert.deepEqual(c.hashtags, [{ value: "#Tonk", on: true }, { value: "#RajasthanNews", on: false }]);
  assert.deepEqual(c.mentions, [{ value: "@TonkPolice", on: true }]);
  assert.equal(toXvClip(wire({ region: "mars" as never })).region, undefined);
});

test("the desk's own decision and saved draft come through the wire", () => {
  const draft = { title: "हेडलाइन | Kota News", brandOn: true, hashtags: [{ value: "#Kota", on: true }], mentions: [], trim: { start: 0, end: 20 } };
  const posted = toXvClip(wire({ status: "posted", postId: 41, postedAt: "2026-11-27T10:00:00.000Z", postedText: "t", postedBy: "Ravi", heldBy: "Asha", draft }));
  assert.equal(posted.postId, 41);
  assert.equal(posted.postedAt, "2026-11-27T10:00:00.000Z");
  assert.equal(posted.postedBy, "Ravi");
  assert.equal(posted.heldBy, "Asha");
  assert.deepEqual(posted.savedDraft, draft);
  const rejected = toXvClip(wire({ status: "rejected", rejectedReason: "Not news", postId: 9 }));
  assert.equal(rejected.rejectedReason, "Not news");
  assert.equal(rejected.postId, undefined);
});

test("a saved draft opens as it was left; the backend's answer settles a clip", () => {
  const draft = { title: "सेव की हुई", brandOn: false, hashtags: [], mentions: [{ value: "@x", on: true }], trim: { start: 1, end: 9 } };
  const clip = toXvClip(wire({ draft }));
  assert.deepEqual(initialDraft(clip), { ...draft, source: { kind: "suggested" } });
  const state: DeskState = { clips: [toXvClip(wire({}))], day: null, parked: {}, drafts: {}, undo: [{ clipId: "11111111-1111-4111-8111-111111111111", title: "t", until: 1 }] };
  const id = state.clips[0]!.id;
  const posted = deskReducer(state, { type: "clip/server", clip: { ...state.clips[0]!, status: "posted", postId: 7, postedBy: "Ravi" } });
  assert.equal(posted.clips[0]!.postId, 7);
  const undone = deskReducer(posted, { type: "clip/server", clip: { ...state.clips[0]!, status: "new" } });
  assert.equal(undone.clips[0]!.status, "new");
  assert.deepEqual(undone.undo.filter((u) => u.clipId === id), []);
});

test("a draft as the backend keeps it, and the parts that go in the post", () => {
  const d = { title: "t", source: { kind: "said" as const, at: 4 }, brandOn: true, hashtags: [{ value: "#A", on: true, added: true }, { value: "#B", on: false }], mentions: [{ value: "@m", on: true }], trim: { start: 5, end: 2 } };
  assert.deepEqual(savedDraftOf(d), { title: "t", source: { kind: "said", at: 4 }, brandOn: true, hashtags: [{ value: "#A", on: true, added: true }, { value: "#B", on: false }], mentions: [{ value: "@m", on: true }], trim: { start: 5, end: 5 } });
  assert.deepEqual(postedParts(d), { hashtags: ["#A"], mentions: ["@m"] });
});

test("a refused post is rolled back: nothing stays marked posted, and an earlier undo comes back", () => {
  const clip = toXvClip(wire({ status: "new", done: false }));
  let s = desk({ clips: [clip], day: "2026-11-24" });
  s = deskReducer(s, { type: "clip/sending", id: "c1", at: 100 });
  // Nothing is shown as posted while the answer is still to come
  assert.equal(s.clips[0]!.status, "new");
  s = deskReducer(s, { type: "clip/failed", id: "c1" });
  assert.equal(s.clips[0]!.status, "new");
  assert.equal(s.undo.length, 0);
  // A reject the backend refuses goes back too (the desk's guess is dispatched after "sending")
  s = deskReducer(s, { type: "clip/sending", id: "c1", at: 200 });
  s = deskReducer(s, { type: "clip/reject", id: "c1", reason: "Not news" });
  s = deskReducer(s, { type: "clip/failed", id: "c1" });
  assert.equal(s.clips[0]!.status, "new");
  assert.equal(s.clips[0]!.rejectedReason, undefined);
});

test("a list asked for before the answer never takes a confirmed post back", () => {
  const clip = toXvClip(wire({ status: "new", done: false }));
  let s = desk({ clips: [clip], day: "2026-11-24" });
  s = deskReducer(s, { type: "clip/sending", id: "c1", at: 100 });
  s = deskReducer(s, { type: "clip/post", id: "c1", text: "post", at: 400 });
  s = deskReducer(s, { type: "clip/server", clip: { ...clip, status: "posted", postId: 7 }, at: 400 });
  // Asked at 200 (after sending, before the answer), read by the server before the commit
  s = deskReducer(s, { type: "clips/sync", day: "2026-11-24", clips: [clip], requestedAt: 200 });
  assert.equal(s.clips[0]!.status, "posted");
  assert.equal(s.undo.length, 1);
});

test("a post keeps its undo through a look at another day, also when its answer comes there", () => {
  const clip = toXvClip(wire({ status: "new", done: false }));
  let s = desk({ clips: [clip], day: "2026-11-24" });
  s = deskReducer(s, { type: "clip/sending", id: "c1", at: 100 });
  s = deskReducer(s, { type: "day/switch", day: "2026-11-23" });
  s = deskReducer(s, { type: "clip/post", id: "c1", text: "post", at: 400 });
  s = deskReducer(s, { type: "clip/server", clip: { ...clip, status: "posted", postId: 7 }, at: 400 });
  s = deskReducer(s, { type: "day/switch", day: "2026-11-24" });
  assert.equal(s.clips[0]!.status, "posted");
  assert.equal(s.clips[0]!.postId, 7);
  assert.deepEqual(s.undo.map((u) => u.clipId), ["c1"]);
});

test("Revert goes back to the suggestion, not to the saved draft", () => {
  const clip = toXvClip(wire({ status: "new", done: false, suggestedHeadline: "सुझाई गई हेडलाइन", draft: { title: "बदली हुई", brandOn: true, hashtags: [], mentions: [], trim: { start: 0, end: 5 } } }));
  assert.equal(initialDraft(clip).title, "बदली हुई");
  assert.match(suggestedDraft(clip).title, /^सुझाई गई हेडलाइन/);
});
