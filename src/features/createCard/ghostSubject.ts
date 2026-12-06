/**
 * The card subject shown on the ghost card while it streams.
 *
 * The core stage streams the model's raw ==WORD== guess (e.g. "sit an exam")
 * before the server verifies it, and verification may keep the lemma instead
 * ("sit"). Showing the guess made the subject flip when the card finished, so
 * the ghost shows the selected word until the verified subject arrives.
 */
export function resolveGhostDisplayWord(params: {
  word: string;
  verifiedSubject?: string | null;
  typoSuggestion?: string;
}): string {
  if (params.typoSuggestion) return params.word;
  return params.verifiedSubject?.trim() || params.word;
}
