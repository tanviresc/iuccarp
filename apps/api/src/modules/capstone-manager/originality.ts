import type { ArchivedProjectDto, OriginalityMatchDto } from '@iuccarp/shared';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'with', 'by', 'from',
  'is', 'are', 'was', 'were', 'be', 'been', 'this', 'that', 'it', 'its', 'as', 'at',
  'using', 'based', 'system', 'project', 'capstone', 'application', 'platform', 'web',
  'mobile', 'app', 'data', 'model', 'analysis', 'student', 'students', 'university',
]);

export function tokenizeText(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return [...new Set(words)];
}

/**
 * Deterministic keyword-overlap originality scorer (FR-04).
 * Title & keywords receive 2x weight; abstract receives 1x weight.
 */
export function checkOriginality(
  query: { title: string; keywords?: string; abstract: string },
  archives: ArchivedProjectDto[],
  maxResults = 5
): OriginalityMatchDto[] {
  const titleTokens = new Set(tokenizeText(`${query.title} ${query.keywords ?? ''}`));
  const abstractTokens = new Set(tokenizeText(query.abstract));
  const queryAll = new Set([...titleTokens, ...abstractTokens]);
  if (queryAll.size === 0) return [];

  const matches: OriginalityMatchDto[] = [];

  for (const arch of archives) {
    const archTokens = new Set(
      tokenizeText(`${arch.title} ${arch.abstract} ${arch.tools ?? ''}`)
    );
    if (archTokens.size === 0) continue;

    let weightedOverlap = 0;
    let maxPossible = 0;
    const matchedKeywords: string[] = [];

    for (const token of queryAll) {
      const weight = titleTokens.has(token) ? 2 : 1;
      maxPossible += weight;
      if (archTokens.has(token)) {
        weightedOverlap += weight;
        matchedKeywords.push(token);
      }
    }

    const score = maxPossible > 0 ? Number((weightedOverlap / maxPossible).toFixed(3)) : 0;
    if (matchedKeywords.length >= 2 && score >= 0.15) {
      matches.push({
        archiveId: arch.archiveId,
        title: arch.title,
        projectYear: arch.projectYear,
        score,
        matchedKeywords: matchedKeywords.slice(0, 8),
        limitations: arch.limitations,
        futureWork: arch.futureWork,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, maxResults);
}
