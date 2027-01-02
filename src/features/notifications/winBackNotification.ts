// Notifications that invite someone back after they stop opening the app.
// The daily card quizzes only cover the next day, so without these a user who
// drifts away hears nothing at all. Every app open pushes the whole plan back,
// so active users never see one.
// Dependency-free so it can be unit-tested in plain Node.

import type { AIReplyLanguage } from '../../services/settings/userSettings';

const WIN_BACK_HOUR = 20;

/** Days since the last app open. Gaps widen so it never turns into nagging. */
export const WIN_BACK_DAYS = [3, 7, 14, 30] as const;
export type WinBackDay = (typeof WIN_BACK_DAYS)[number];

export const WIN_BACK_NOTIFICATION_IDS = WIN_BACK_DAYS.map((day) => winBackId(day));

export type WinBackContext = {
  lastActiveAt: number;
  now: number;
  language: AIReplyLanguage;
  /** The user's own words, already shuffled. */
  cards: readonly { id: string; word: string }[];
  /** Saved items not turned into cards yet. */
  cacheCount: number;
};

export type WinBackNotification = {
  id: string;
  day: WinBackDay;
  date: Date;
  title: string;
  body: string;
  target: 'card' | 'cache';
  cardId?: string;
};

type Copy = { title: string; body: string };
type CopySet = {
  word: (word: string) => Copy;
  cache: (count: number) => Copy;
  secondWord: (word: string) => Copy;
  fresh: Copy;
  slogan: Copy;
};

const COPY: Record<AIReplyLanguage, CopySet> = {
  'zh-TW': {
    word: (word) => ({ title: `還記得「${word}」嗎？`, body: '你存過這個字，花 10 秒考考自己。' }),
    cache: (count) => ({ title: `還有 ${count} 則筆記在等你`, body: '挑一則做成卡片就好。' }),
    secondWord: (word) => ({ title: `「${word}」快被你忘光了`, body: '點開看一眼，馬上就想起來。' }),
    fresh: { title: '最近有看到不懂的字嗎？', body: '截圖丟進來，Nuances 幫你講清楚。' },
    slogan: { title: '跟「懶得查」說 bye bye！', body: '下次追劇看到不懂的字，截圖就好。' },
  },
  'zh-CN': {
    word: (word) => ({ title: `还记得“${word}”吗？`, body: '你存过这个词，花 10 秒考考自己。' }),
    cache: (count) => ({ title: `还有 ${count} 条笔记在等你`, body: '挑一条做成卡片就好。' }),
    secondWord: (word) => ({ title: `“${word}”快被你忘光了`, body: '点开看一眼，马上就想起来。' }),
    fresh: { title: '最近有看到不懂的词吗？', body: '截图丢进来，Nuances 帮你讲清楚。' },
    slogan: { title: '跟“懒得查”说 bye bye！', body: '下次追剧看到不懂的词，截图就好。' },
  },
  en: {
    word: (word) => ({ title: `Still remember “${word}”?`, body: 'You saved it. Take 10 seconds to test yourself.' }),
    cache: (count) => ({
      title: count === 1 ? 'A saved note is waiting' : `${count} saved notes are waiting`,
      body: 'Turn just one into a card.',
    }),
    secondWord: (word) => ({ title: `“${word}” is slipping away`, body: 'One quick look and it comes right back.' }),
    fresh: { title: 'Seen a tricky word lately?', body: 'Drop in a screenshot and Nuances will explain it.' },
    slogan: { title: 'Say bye bye to “I’ll look it up later.”', body: 'Next time a word stumps you, just screenshot it.' },
  },
  ja: {
    word: (word) => ({ title: `「${word}」、まだ覚えていますか？`, body: '保存した単語です。10秒で確かめてみましょう。' }),
    cache: (count) => ({ title: `メモが${count}件残っています`, body: 'まずは1件だけカードにしてみませんか。' }),
    secondWord: (word) => ({ title: `「${word}」、忘れかけていませんか？`, body: 'ひと目見れば、すぐに思い出せます。' }),
    fresh: { title: '最近、気になる単語はありましたか？', body: 'スクリーンショットを入れるだけで、Nuancesが解説します。' },
    slogan: { title: '「調べるのが面倒」にバイバイ！', body: '次に知らない単語を見つけたら、スクショするだけ。' },
  },
  ko: {
    word: (word) => ({ title: `‘${word}’, 아직 기억하나요?`, body: '저장해 둔 단어예요. 10초만 확인해 보세요.' }),
    cache: (count) => ({ title: `메모 ${count}개가 기다리고 있어요`, body: '하나만 골라 카드로 만들어 보세요.' }),
    secondWord: (word) => ({ title: `‘${word}’, 잊어버리기 직전이에요`, body: '한 번만 보면 바로 떠오를 거예요.' }),
    fresh: { title: '최근에 모르는 단어를 봤나요?', body: '스크린샷만 넣으면 Nuances가 설명해 드려요.' },
    slogan: { title: '‘찾아보기 귀찮아’에게 바이바이!', body: '다음에 모르는 단어를 보면 스크린샷만 찍으세요.' },
  },
  es: {
    word: (word) => ({ title: `¿Aún recuerdas «${word}»?`, body: 'La guardaste tú. Ponte a prueba en 10 segundos.' }),
    cache: (count) => ({
      title: count === 1 ? 'Te espera una nota guardada' : `Te esperan ${count} notas guardadas`,
      body: 'Convierte solo una en tarjeta.',
    }),
    secondWord: (word) => ({ title: `«${word}» se te está olvidando`, body: 'Échale un vistazo y la recordarás enseguida.' }),
    fresh: { title: '¿Has visto alguna palabra difícil?', body: 'Añade una captura y Nuances te la explica.' },
    slogan: { title: 'Dile adiós a «ya lo buscaré luego»', body: 'La próxima vez, haz una captura y listo.' },
  },
  fr: {
    word: (word) => ({ title: `Tu te souviens de « ${word} » ?`, body: 'Tu l’as enregistré. Teste-toi en 10 secondes.' }),
    cache: (count) => ({
      title: count === 1 ? 'Une note t’attend' : `${count} notes t’attendent`,
      body: 'Transformes-en une seule en carte.',
    }),
    secondWord: (word) => ({ title: `« ${word} » est en train de t’échapper`, body: 'Un coup d’œil et ça revient tout de suite.' }),
    fresh: { title: 'Un mot t’a posé problème récemment ?', body: 'Ajoute une capture et Nuances te l’explique.' },
    slogan: { title: 'Dis au revoir au « je chercherai plus tard »', body: 'La prochaine fois, fais juste une capture.' },
  },
};

function winBackId(day: number): string {
  return `nuances-winback-${day}`;
}

/** 20:00 local time, `day` days after the last open (calendar days, DST-safe). */
function winBackDate(lastActiveAt: number, day: number): Date {
  const date = new Date(lastActiveAt);
  date.setDate(date.getDate() + day);
  date.setHours(WIN_BACK_HOUR, 0, 0, 0);
  return date;
}

/** Everything to schedule from now on, one notification per future day in WIN_BACK_DAYS. */
export function buildWinBackPlan(context: WinBackContext): WinBackNotification[] {
  const copy = COPY[context.language] ?? COPY.en;
  const cards = context.cards
    .map((card) => ({ id: card.id, word: card.word.replace(/\s+/g, ' ').trim() }))
    .filter((card) => card.word.length > 0);
  const [firstCard, secondCard = firstCard] = cards;

  const contentFor = (day: WinBackDay): Omit<WinBackNotification, 'id' | 'day' | 'date'> => {
    if (day === 3 && firstCard) {
      return { ...copy.word(firstCard.word), target: 'card', cardId: firstCard.id };
    }
    if (day === 7 && context.cacheCount > 0) {
      return { ...copy.cache(context.cacheCount), target: 'cache' };
    }
    if (day === 14 && secondCard) {
      return { ...copy.secondWord(secondCard.word), target: 'card', cardId: secondCard.id };
    }
    return { ...(day === 30 || day === 14 ? copy.slogan : copy.fresh), target: 'cache' };
  };

  return WIN_BACK_DAYS.map((day) => ({
    id: winBackId(day),
    day,
    date: winBackDate(context.lastActiveAt, day),
    ...contentFor(day),
  })).filter(({ date }) => date.getTime() > context.now + 60 * 1000);
}
