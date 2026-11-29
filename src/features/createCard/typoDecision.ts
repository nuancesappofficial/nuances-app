export type TypoDecisionPatch = {
  displayWord: string;
  targetPhrase: string | undefined;
  typoDecision: 'accepted' | 'rejected';
};

type TypoDecisionSource = {
  word: string;
  targetPhrase?: string;
};

/** What a "did you mean" tap changes on a draft card. */
export function buildTypoDecisionPatch(
  card: TypoDecisionSource,
  accepted: boolean,
  suggestion: string
): TypoDecisionPatch {
  return {
    displayWord: accepted ? suggestion : card.word,
    targetPhrase: accepted ? undefined : card.targetPhrase,
    typoDecision: accepted ? 'accepted' : 'rejected',
  };
}

/**
 * The ghost card can show "did you mean" before the finished card exists. A
 * tap made then is kept by word and applied when the finished card is built.
 */
export function applyPendingTypoDecision<
  T extends { word: string; typoSuggestion?: string; typoDecision?: string },
>(card: T, pending: ReadonlyMap<string, TypoDecisionPatch>): T {
  const patch = pending.get(card.word);
  if (!patch || !card.typoSuggestion || card.typoDecision) return card;
  return { ...card, ...patch };
}
