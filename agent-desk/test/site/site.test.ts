import assert from "node:assert/strict";
import { test } from "node:test";
import { HELD_OUT, TUNING } from "./questions.ts";
import { content, score } from "./score.ts";
import { hasPlaceholder } from "../../core/content.ts";
import { slugify } from "../../core/text.ts";

test("nothing unfinished or unconfirmed reaches the desk", () => {
  for (const f of content.facts) {
    assert.ok(!hasPlaceholder(f.answer), f.id);
    assert.doesNotMatch(f.answer, /one person handles your request|000 0000/i, f.id);
  }
  assert.doesNotMatch(content.contact.join(), /000000|000 0000/);
});

test("every question has its own address", () => {
  const slugs = content.facts.map((f) => slugify(f.question));
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(new Set(content.facts.map((f) => f.id)).size, content.facts.length);
});

// Floors just under today's scores, so a change that makes the search worse fails here.
test("finds the right answer on the tuning set", async () => {
  const s = await score(TUNING);
  assert.ok(s.shown >= 75, `shown ${s.shown}/${s.known}`);
  assert.equal(s.invented, 0);
});
test("finds the right answer on the held-out set", async () => {
  const s = await score(HELD_OUT);
  assert.ok(s.shown >= 19, `shown ${s.shown}/${s.known}`);
  assert.ok(s.invented <= 1, `claimed ${s.invented}`);
});
