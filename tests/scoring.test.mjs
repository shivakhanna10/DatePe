import { test } from "node:test";
import assert from "node:assert/strict";
import { weights, scorePhoto } from "../lib/scoring.mjs";
const sample = () => ({
  factors: Object.fromEntries(Object.keys(weights).map((k) => [k, 8])),
  faceCount: 1,
  obscured: false,
  safety: "clear",
  strengths: [],
  weaknesses: [],
  improvements: [],
  summary: "",
});
test("weights total 100", () =>
  assert.equal(
    Object.values(weights).reduce((a, b) => a + b),
    100,
  ));
test("uniform score", () => {
  const r = scorePhoto(sample(), 1000, 1000);
  assert.equal(r.rating, 8);
  assert.equal(r.suitable, true);
});
test("low resolution caps clarity", () =>
  assert.equal(scorePhoto(sample(), 300, 800).factors.clarity, 4));
test("safety overrides rating", () =>
  assert.equal(
    scorePhoto({ ...sample(), safety: "flagged" }, 1000, 1000).suitable,
    false,
  ));
test("group and missing faces rejected", () => {
  for (const faceCount of [0, 2])
    assert.equal(
      scorePhoto({ ...sample(), faceCount }, 1000, 1000).suitable,
      false,
    );
});
test("invalid score rejected", () => {
  const a = sample();
  a.factors.pose = 11;
  assert.throws(() => scorePhoto(a, 1000, 1000));
});
test("obscured face capped and rejected", () => {
  const r = scorePhoto({ ...sample(), obscured: true }, 1000, 1000);
  assert.equal(r.factors.visibility, 4);
  assert.equal(r.suitable, false);
});
