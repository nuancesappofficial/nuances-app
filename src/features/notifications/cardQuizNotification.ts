// Reminder notifications that quiz the user on one of their own cards.
// Dependency-free so it can be unit-tested in plain Node.

import type { AIReplyLanguage } from '../../services/settings/userSettings';

export type QuizCard = {
  id: string;
  targetWord: string;
  targetPhrase?: string | null;
  /** Short gloss in the user's reply language, e.g. 「有韌性」. */
  definition?: string | null;
};

export type CardQuizCopy = {
  /** The whole notification: just the question. */
  title: string;
  direction: 'meaning' | 'english';
};

const MAX_GLOSS_LENGTH = 20;

function clean(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/** Picks up to `count` distinct cards at random, skipping `excludeIds` when there are enough others. */
export function pickQuizCards<T extends QuizCard>(
  cards: readonly T[],
  count: number,
  random: () => number = Math.random,
  excludeIds: ReadonlySet<string> = new Set()
): T[] {
  const eligible = cards.filter((card) => clean(card.targetWord).length > 0);
  const fresh = eligible.filter((card) => !excludeIds.has(card.id));
  const pool = fresh.length >= Math.min(count, eligible.length) ? [...fresh] : [...eligible];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) {
    const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

function meaningQuestion(language: AIReplyLanguage, word: string): string {
  switch (language) {
    case 'zh-TW':
      return `「${word}」是什麼意思？`;
    case 'zh-CN':
      return `“${word}”是什么意思？`;
    case 'ja':
      return `「${word}」の意味は？`;
    case 'ko':
      return `‘${word}’은(는) 무슨 뜻일까요?`;
    case 'es':
      return `¿Qué significa «${word}»?`;
    case 'fr':
      return `Que veut dire « ${word} » ?`;
    default:
      return `What does “${word}” mean?`;
  }
}

function englishQuestion(language: AIReplyLanguage, gloss: string): string | null {
  switch (language) {
    case 'zh-TW':
      return `「${gloss}」的英文是？`;
    case 'zh-CN':
      return `“${gloss}”的英文是？`;
    case 'ja':
      return `「${gloss}」は英語で？`;
    case 'ko':
      return `‘${gloss}’은(는) 영어로?`;
    case 'es':
      return `¿Cómo se dice «${gloss}» en inglés?`;
    case 'fr':
      return `Comment dit-on « ${gloss} » en anglais ?`;
    default:
      // The gloss is English too: asking for "the English" makes no sense.
      return null;
  }
}

/** First sense of the gloss (「微妙なニュアンス、微細な差異」→「微妙なニュアンス」), or null if unusable. */
export function shortGloss(definition: string | null | undefined): string | null {
  const first = clean(definition).split(/[、，,;；/]/)[0]?.trim() ?? '';
  if (!first || first.length > MAX_GLOSS_LENGTH) return null;
  return first;
}

/**
 * One question per notification, either way round at random:
 * 「resilient」是什麼意思？ or 「有韌性」的英文是？
 */
export function buildCardQuizCopy(
  card: QuizCard,
  language: AIReplyLanguage,
  random: () => number = Math.random
): CardQuizCopy {
  const word = clean(card.targetPhrase) || clean(card.targetWord);
  const gloss = shortGloss(card.definition);
  const reverse = gloss ? englishQuestion(language, gloss) : null;
  if (reverse && random() < 0.5) {
    return { title: reverse, direction: 'english' };
  }
  return { title: meaningQuestion(language, word), direction: 'meaning' };
}
