// The sign-in card: two English words that share one meaning but not one tone.
// All translatable text for it lives here.

import type { UILanguage } from '@services/settings/userSettings';

export type AuthNuanceSide = {
  word: string;
  /** English sentence with the word in place. */
  sentence: string;
  /** Where the tone marker sits: 0 = negative, 1 = positive. */
  tone: number;
  gloss: Record<UILanguage, string>;
};

export type AuthNuancePair = {
  shared: Record<UILanguage, string>;
  sides: readonly [AuthNuanceSide, AuthNuanceSide];
};

export const AUTH_NUANCE_PAIRS: readonly AuthNuancePair[] = [
  {
    shared: {
      'zh-TW': '同樣是「便宜」',
      'zh-CN': '同样是“便宜”',
      en: 'Both mean “low price”',
      ja: 'どちらも「安い」',
      ko: '둘 다 ‘싸다’',
      es: 'Ambas son «barato»',
      fr: 'Les deux : « pas cher »',
    },
    sides: [
      {
        word: 'cheap',
        sentence: 'That bag looks cheap.',
        tone: 0.14,
        gloss: {
          'zh-TW': '便宜，但聽起來很廉價',
          'zh-CN': '便宜，但听起来很廉价',
          en: 'low price, and it shows',
          ja: '安っぽく聞こえる',
          ko: '싸구려처럼 들려요',
          es: 'barato y de mala calidad',
          fr: 'pas cher, et ça se voit',
        },
      },
      {
        word: 'affordable',
        sentence: 'That bag is affordable.',
        tone: 0.84,
        gloss: {
          'zh-TW': '價格親民，買得起',
          'zh-CN': '价格亲民，买得起',
          en: 'a fair price you can manage',
          ja: '手ごろで買いやすい',
          ko: '부담 없이 살 수 있어요',
          es: 'a un precio razonable',
          fr: 'à un prix raisonnable',
        },
      },
    ],
  },
  {
    shared: {
      'zh-TW': '同樣是「不放棄」',
      'zh-CN': '同样是“不放弃”',
      en: 'Both mean “won’t give up”',
      ja: 'どちらも「あきらめない」',
      ko: '둘 다 ‘포기하지 않는다’',
      es: 'Ambas son «no se rinde»',
      fr: 'Les deux : « n’abandonne pas »',
    },
    sides: [
      {
        word: 'stubborn',
        sentence: 'My boss is stubborn.',
        tone: 0.2,
        gloss: {
          'zh-TW': '固執，怎麼講都不聽',
          'zh-CN': '固执，怎么说都不听',
          en: 'won’t listen to anyone',
          ja: '頑固で、人の話を聞かない',
          ko: '고집이 세서 말을 안 들어요',
          es: 'terco, no escucha a nadie',
          fr: 'têtu, n’écoute personne',
        },
      },
      {
        word: 'determined',
        sentence: 'My boss is determined.',
        tone: 0.9,
        gloss: {
          'zh-TW': '有決心，說到做到',
          'zh-CN': '有决心，说到做到',
          en: 'set on getting it done',
          ja: '意志が強く、やり抜く',
          ko: '의지가 강해서 해내고 말아요',
          es: 'decidido a lograrlo',
          fr: 'décidé à y arriver',
        },
      },
    ],
  },
  {
    shared: {
      'zh-TW': '同樣是「好奇」',
      'zh-CN': '同样是“好奇”',
      en: 'Both mean “wants to know”',
      ja: 'どちらも「知りたがる」',
      ko: '둘 다 ‘궁금해한다’',
      es: 'Ambas son «quiere saber»',
      fr: 'Les deux : « veut savoir »',
    },
    sides: [
      {
        word: 'nosy',
        sentence: 'Your neighbor is nosy.',
        tone: 0.1,
        gloss: {
          'zh-TW': '愛打聽，管太多',
          'zh-CN': '爱打听，管太多',
          en: 'into other people’s business',
          ja: '詮索好きで、おせっかい',
          ko: '남의 일에 참견해요',
          es: 'se mete en lo ajeno',
          fr: 'se mêle de tout',
        },
      },
      {
        word: 'curious',
        sentence: 'Your neighbor is curious.',
        tone: 0.76,
        gloss: {
          'zh-TW': '有好奇心，想多了解',
          'zh-CN': '有好奇心，想多了解',
          en: 'keen to learn more',
          ja: '好奇心があって、学びたい',
          ko: '호기심이 많아 알고 싶어 해요',
          es: 'con ganas de aprender',
          fr: 'a envie d’en savoir plus',
        },
      },
    ],
  },
];
