// The one post box: what it shows for a draft, what typing in it makes of the draft, and what stops a post.
// Run: node --import ./src/components/Newsroom/BreakingDesk/video/timeline/__checks__/resolve-ts.mjs --test src/features/xvideos/components/xvBox.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { XV_POST_MAX, boxBlock, boxText, draftFromBox, readBox, toBoxDraft, withBrand } from "./xvBox";
import { postedParts, type XvDraft } from "./deskState";
import { assembleTagBlock, composeTweet } from "./xvTitle";

const BRAND = "#RajasthanWithFirstIndia";
const HEAD = "जयपुर में भीषण आग | Jaipur News";
const draft = (over: Partial<XvDraft> = {}): XvDraft => ({
  title: HEAD,
  source: { kind: "suggested" },
  brandOn: true,
  hashtags: [{ value: "#Jaipur", on: true }, { value: "#Fire", on: false }],
  mentions: [{ value: "@RajCMO", on: true }],
  trim: { start: 0, end: 10 },
  ...over,
});
const built = () => toBoxDraft(draft(), BRAND);
const rows = (list: { value: string; on: boolean }[]) => list.map((t) => `${t.on ? "+" : "-"}${t.value}`);

test("the box shows the post exactly as the desk composed it before", () => {
  assert.equal(boxText(built()), composeTweet(HEAD, assembleTagBlock(["#Jaipur"], ["@RajCMO"], BRAND)));
  assert.deepEqual(rows(built().hashtags), [`+${BRAND}`, "+#FINVideo", "+#Jaipur", "-#Fire"]);
});

test("a draft that already lists every tag is left as it is", () => {
  const d = built();
  assert.equal(toBoxDraft(d, "#FirstIndiaNews"), d);
});

test("a brand tag that was off stays off, and a second brand tag that disagrees is dropped", () => {
  const d = toBoxDraft(draft({ brandOn: false, hashtags: [{ value: "#FirstIndiaNews", on: true }] }), BRAND);
  assert.deepEqual(rows(d.hashtags), [`-${BRAND}`, "+#FINVideo"]);
});

test("reading the box back unchanged changes nothing", () => {
  const d = built();
  const back = draftFromBox(d, boxText(d));
  assert.equal(back.title, HEAD);
  assert.deepEqual(back.hashtags, d.hashtags);
  assert.deepEqual(back.mentions, d.mentions);
});

test("the heading and the tags are both edited in the box, #FINVideo and the brand tag too", () => {
  const d = draftFromBox(built(), "नई हेडिंग\n\n#Jaipur #NewTag @RajCMO @PoliceRajasthan");
  assert.equal(d.title, "नई हेडिंग");
  assert.deepEqual(rows(d.hashtags), [`-${BRAND}`, "-#FINVideo", "+#Jaipur", "-#Fire", "+#NewTag"]);
  assert.deepEqual(rows(d.mentions), ["+@RajCMO", "+@PoliceRajasthan"]);
  assert.equal(boxText(d), "नई हेडिंग\n\n#Jaipur #NewTag @RajCMO @PoliceRajasthan");
  // A deleted #FINVideo stays deleted: the draft is not converted again
  assert.equal(toBoxDraft(d, BRAND), d);
});

test("a tag typed letter by letter leaves one row, and none once taken out", () => {
  let d = built();
  const base = boxText(d);
  for (const typed of [" #", " #S", " #Si", " #Sikar"]) d = draftFromBox(d, base.replace(" @RajCMO", `${typed} @RajCMO`));
  assert.deepEqual(d.hashtags.map((t) => t.value), [BRAND, "#FINVideo", "#Jaipur", "#Fire", "#Sikar"]);
  d = draftFromBox(d, base);
  assert.deepEqual(d.hashtags.map((t) => t.value), [BRAND, "#FINVideo", "#Jaipur", "#Fire"]);
});

test("the box's order of tags is the order copied", () => {
  const d = draftFromBox(built(), `${HEAD}\n\n#Jaipur #FINVideo ${BRAND} @RajCMO`);
  assert.equal(boxText(d), `${HEAD}\n\n#Jaipur #FINVideo ${BRAND} @RajCMO`);
});

test("with no heading yet, there is room above the tags to type one", () => {
  const d = toBoxDraft(draft({ title: "" }), BRAND);
  assert.equal(boxText(d), `\n\n${BRAND} #FINVideo #Jaipur @RajCMO`);
  assert.equal(draftFromBox(d, boxText(d)).title, "");
  assert.equal(boxBlock(boxText(d)), "The heading is empty");
});

test("a last line that is not all tags is plain text, and the desk is told why", () => {
  const text = `${HEAD}\n\n#Jaipur #`;
  assert.match(readBox(text).problem ?? "", /lone/);
  assert.equal(readBox(text).finalText, text);
});

test("links, too many tags and too long a post stop the post", () => {
  assert.equal(boxBlock(boxText(built())), null);
  assert.match(boxBlock(`${HEAD} https://example.com/a\n\n#Jaipur`) ?? "", /links/);
  const tags = Array.from({ length: 11 }, (_, i) => `#T${i}`).join(" ");
  assert.match(boxBlock(`${HEAD}\n\n${tags}`) ?? "", /Up to 10 hashtags and 5 mentions/);
  assert.match(boxBlock(`${HEAD}\n\n@a @b @c @d @e @f`) ?? "", /Up to 10 hashtags/);
  assert.equal(boxBlock("a".repeat(XV_POST_MAX)), null);
  assert.equal(boxBlock("a".repeat(XV_POST_MAX + 1)), "1 over the 1000-character limit");
});

test("the channel label swaps the brand tag where it stands", () => {
  const d = built();
  assert.deepEqual(rows(withBrand(d.hashtags, "#FirstIndiaNews")), ["+#FirstIndiaNews", "+#FINVideo", "+#Jaipur", "-#Fire"]);
  assert.deepEqual(rows(withBrand(d.hashtags, null)), ["+#FINVideo", "+#Jaipur", "-#Fire"]);
  assert.deepEqual(rows(withBrand(withBrand(d.hashtags, null), BRAND))[0], `+${BRAND}`);
});

test("the tags recorded with a post leave out the brand tag and #FINVideo, as before", () => {
  assert.deepEqual(postedParts(built()), { hashtags: ["#Jaipur"], mentions: ["@RajCMO"] });
});
