export type OptimisticCardIdentitySource = {
  /** The text the user selected. Unlike displayWord, a "did you mean" tap
   * never changes it, so a corrected card keeps the identity it was saved by. */
  word: string;
  sourceSentence: string;
};

export function getOptimisticCardIdentity(
  card: OptimisticCardIdentitySource
): string {
  return JSON.stringify([card.word.trim(), card.sourceSentence.trim()]);
}

export function claimUnsavedCards<T extends OptimisticCardIdentitySource>(
  cards: readonly T[],
  claimedIdentities: Set<string>
): T[] {
  const claimedCards: T[] = [];
  for (const card of cards) {
    const identity = getOptimisticCardIdentity(card);
    if (claimedIdentities.has(identity)) continue;
    claimedIdentities.add(identity);
    claimedCards.push(card);
  }
  return claimedCards;
}

export type SavedCardRecord = {
  cardId: string;
  targetWord: string;
  targetPhrase: string | undefined;
};

export type SavedCardCorrection = SavedCardRecord & { identity: string };

/**
 * Cards are saved the moment they finish, so a "did you mean" tap after that
 * must correct the saved card rather than save another one.
 */
export function planSavedCardCorrections(
  cards: ReadonlyArray<{
    word: string;
    displayWord: string;
    targetPhrase?: string;
    sourceSentence: string;
  }>,
  saved: ReadonlyMap<string, SavedCardRecord>
): SavedCardCorrection[] {
  const corrections: SavedCardCorrection[] = [];
  for (const card of cards) {
    const identity = getOptimisticCardIdentity(card);
    const record = saved.get(identity);
    if (!record) continue;
    const targetPhrase = card.targetPhrase || undefined;
    if (
      record.targetWord === card.displayWord &&
      record.targetPhrase === targetPhrase
    ) {
      continue;
    }
    corrections.push({
      identity,
      cardId: record.cardId,
      targetWord: card.displayWord,
      targetPhrase,
    });
  }
  return corrections;
}
