export function removeSourceEchoLines(
  translation: string,
  sources: Array<string | null | undefined>
): string {
  if (!translation) return '';
  const normalizeForEchoCompare = (text: string) =>
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '');

  const normalizedSources = sources
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .map(normalizeForEchoCompare)
    .filter(Boolean);

  if (normalizedSources.length === 0) return translation;

  return translation
    .split('\n')
    .filter((line) => {
      const normalizedLine = normalizeForEchoCompare(line);
      if (!normalizedLine) return true;
      const isEcho = normalizedSources.some((normalizedSource) => {
        if (normalizedLine === normalizedSource) return true;
        if (
          (line.length >= 8 || normalizedLine.length >= 8) &&
          normalizedSource.includes(normalizedLine)
        ) {
          return true;
        }
        return false;
      });
      return !isEcho;
    })
    .join('\n');
}

/** Latin words, or single characters for scripts written without spaces. */
function tokenize(text: string): string[] {
  return (
    text
      .normalize('NFKC')
      .toLowerCase()
      .match(/[぀-ヿ㐀-鿿]|[^\P{L}぀-ヿ㐀-鿿]+|\p{N}+/gu) || []
  );
}

/** Share of `text`'s tokens found in `source`, and of `source`'s found in `text`. */
function measureOverlap(text: string, source: string) {
  const textTokens = tokenize(text);
  const remaining = tokenize(source);
  const sourceCount = remaining.length;
  let shared = 0;
  textTokens.forEach((token) => {
    const index = remaining.indexOf(token);
    if (index < 0) return;
    remaining.splice(index, 1);
    shared += 1;
  });
  return {
    ofText: textTokens.length ? shared / textTokens.length : 0,
    ofSource: sourceCount ? shared / sourceCount : 0,
  };
}

/** Positions where a glued "source translation" line could be split. */
function findSplitPositions(line: string): number[] {
  const positions: number[] = [];
  const boundary =
    /[.!?。！？]["'”’)\]」』]*\s+|(?<=[A-Za-zÀ-ÿ][^\p{L}]*)(?=[「『“"'‘(（]*[぀-ヿ㐀-鿿가-힯])|(?<=[぀-ヿ㐀-鿿가-힯][^\p{L}]*)(?=[“"'‘(]*[A-Za-zÀ-ÿ])/gu;
  for (const match of line.matchAll(boundary)) {
    positions.push((match.index ?? 0) + match[0].length);
  }
  return positions;
}

/**
 * Drops a leading source sentence the AI reworded ("sits it" → "takes the
 * exam"), which the exact echo filter cannot recognize. The rest must read as
 * a different language, so same-language paraphrases stay intact.
 */
function dropRewordedSource(translation: string, source: string): string {
  const isRewordedSource = (head: string, rest: string) => {
    if (!rest.trim()) return false;
    const overlap = measureOverlap(head, source);
    return (
      overlap.ofText >= 0.6 &&
      overlap.ofSource >= 0.6 &&
      measureOverlap(rest, source).ofText < 0.3
    );
  };

  const [firstLine, ...otherLines] = translation.split('\n');
  const rest = otherLines.join('\n');
  if (isRewordedSource(firstLine, rest)) return rest.trim();

  for (const position of findSplitPositions(firstLine)) {
    const tail = [firstLine.slice(position), ...otherLines].join('\n');
    if (isRewordedSource(firstLine.slice(0, position), tail)) return tail.trim();
  }
  return translation;
}

/**
 * Text for a finished card's sentence block: the stored source sentence exactly
 * once, a blank line, then the translation. The AI's translation may or may not carry its own
 * copy of the source, so that copy is removed and the stored one is shown.
 */
export function buildSourceAndTranslationText(
  translation: string,
  originalSentence: string | null | undefined
): string {
  const source = (originalSentence || '').replace(/\s+/g, ' ').trim();
  const rawTranslation = translation.trim() === '-' ? '' : translation.trim();
  if (!source || source === '-') return rawTranslation || '-';

  // Short source lines ("I know.") are below the echo filter's length limit.
  const sourceLines = (originalSentence || '').split(/\n+/);
  const withoutEcho = removeSourceEchoLines(rawTranslation, [source, ...sourceLines]).trim();
  return [source, dropRewordedSource(withoutEcho, source)].filter(Boolean).join('\n\n');
}
