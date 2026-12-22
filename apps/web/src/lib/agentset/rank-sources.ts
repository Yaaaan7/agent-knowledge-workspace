import type { RetrievalSource } from "@/lib/citations/retrieval-source";

/** Keep the strongest copy of a chunk without merging distinct documents. */
export function rankSources(
  sources: RetrievalSource[],
  minScore: number,
  limit = sources.length,
): RetrievalSource[] {
  const sorted = sources
    .filter(
      (hit) =>
        Number.isFinite(hit.similarity) &&
        hit.similarity >= minScore &&
        hit.content?.trim(),
    )
    .sort((left, right) => right.similarity - left.similarity);

  const seen = new Set<string>();
  const ranked: RetrievalSource[] = [];
  for (const hit of sorted) {
    if (ranked.length >= limit) break;
    // A filename alone is not a reliable document identity.
    const documentId = hit.documentId || hit.agentsetDocumentId;
    if (documentId && hit.chunkId) {
      const key = JSON.stringify([
        hit.documentId || null,
        hit.agentsetDocumentId || null,
        hit.chunkId,
      ]);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    ranked.push({ ...hit, rank: ranked.length + 1 });
  }
  return ranked;
}
