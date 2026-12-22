import assert from "node:assert/strict";
import test from "node:test";
import { rankSources } from "../../apps/web/src/lib/agentset/rank-sources.ts";

function hit(similarity, documentId = "a", chunkId = "c") {
  return { rank: 9, source: "terms.pdf", content: "terms", similarity, documentId, chunkId };
}

test("deduplicate before top-k and keep the best chunk metadata", () => {
  const rows = [hit(0.7), { ...hit(0.9), pageNumber: 7 }, hit(0.6, "b"), hit(0.4, "c")];
  const ranked = rankSources(rows, 0.35, 2);
  assert.deepEqual(ranked.map(r => [r.documentId, r.rank]), [["a", 1], ["b", 2]]);
  assert.equal(ranked[0].pageNumber, 7);
  assert.equal(rows[0].rank, 9);
  assert.equal(rows[0].similarity, 0.7);
});

test("reject invalid scores, empty chunks and below-threshold hits", () => {
  const rows = [hit(NaN), hit(Infinity), hit(0.2), { ...hit(1), content: "  " }, hit(0.35)];
  assert.deepEqual(rankSources(rows, 0.35).map(r => r.similarity), [0.35]);
});

test("same name or missing IDs cannot establish identity", () => {
  assert.equal(rankSources([hit(0.8, null), hit(0.7, null)], 0.35).length, 2);
  assert.equal(rankSources([hit(0.8, "a", null), hit(0.7, "a", null)], 0.35).length, 2);
});

test("empty candidates and zero budget produce no citations", () => {
  assert.deepEqual(rankSources([], 0.35), []);
  assert.deepEqual(rankSources([hit(1)], 0.35, 0), []);
});
