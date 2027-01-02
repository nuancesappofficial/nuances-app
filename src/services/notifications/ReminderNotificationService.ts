import { Alert, AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Q } from '@nozbe/watermelondb';
import { database } from '@database/index';
import type CachedItem from '@database/models/CachedItem';
import type Card from '@database/models/Card';
import { loadQuizReviewedCardIds } from '../../features/deck/cardDetailSeen';
import { isNotificationRefusalFinal } from '../../features/notifications/reminderPermission';
import { cancelRetiredNotifications } from '../../features/notifications/retiredNotifications';
import { getCurrentSessionUserId } from '../auth/userIdentity';
import { loadUserSettings, saveUserSettings, type AIReplyLanguage } from '../settings/userSettings';
import { buildCardQuizCopy, pickQuizCards } from '../../features/notifications/cardQuizNotification';
import {
  WIN_BACK_NOTIFICATION_IDS,
  buildWinBackPlan,
} from '../../features/notifications/winBackNotification';

const REMINDER_MORNING_ID = 'nuances-reminder-morning';
const REMINDER_EVENING_ID = 'nuances-reminder-evening';
const LAST_ACTIVE_AT_KEY = 'nuances_reminders_last_active_at_v1';
const SOFT_PROMPTED_AT_KEY = 'nuances_reminders_soft_prompted_at_v1';
const LAST_QUIZ_CARD_IDS_KEY = 'nuances_reminders_last_quiz_card_ids_v1';
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const MORNING_HOUR = 9;
const MORNING_MINUTE = 30;
const EVENING_HOUR = 20;
const EVENING_MINUTE = 30;
let permissionPromptInFlight = false;

type ReminderWindow = 'morning' | 'evening';

type PendingReminderCounts = {
  cacheCount: number;
  newWordsCount: number;
};

type EvaluateOptions = {
  allowSoftPrompt?: boolean;
  markAppActive?: boolean;
};

function toDayKey(input: Date): string {
  const year = input.getFullYear();
  const month = `${input.getMonth() + 1}`.padStart(2, '0');
  const day = `${input.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function softPromptCopy(language: AIReplyLanguage): { title: string; body: string; allow: string; later: string; settingsLater: string } {
  if (language === 'zh-CN') {
    return {
      title: '要我提醒你吗？',
      body: 'Nuances 可以提醒你处理暂存笔记、快速测验，也会偶尔邀请你加入新内容。',
      allow: '开启提醒',
      later: '稍后再说',
      settingsLater: '你可以稍后在 iOS 设置中开启通知。',
    };
  }
  if (language === 'zh-TW') {
    return {
      title: '要我提醒你嗎？',
      body: 'Nuances 可以提醒你處理暫存筆記、快速測驗，也會偶爾邀請你加入新內容。',
      allow: '開啟提醒',
      later: '稍後再說',
      settingsLater: '你可以稍後到 iOS 設定裡開啟通知。',
    };
  }
  if (language === 'ja') return {
    title: 'リマインダーを有効にしますか？',
    body: '未整理のメモやクイッククイズをお知らせし、ときどき新しい内容の追加もご案内します。',
    allow: 'リマインダーを有効にする',
    later: 'あとで',
    settingsLater: '通知はあとでiOSの設定から有効にできます。',
  };
  if (language === 'ko') return {
    title: '알림을 받을까요?',
    body: '정리할 메모와 빠른 퀴즈를 알려드리고, 가끔 새 콘텐츠를 추가하도록 초대해 드려요.',
    allow: '알림 켜기',
    later: '나중에',
    settingsLater: '나중에 iOS 설정에서 알림을 켤 수 있어요.',
  };
  if (language === 'es') return {
    title: '¿Quieres recibir recordatorios?',
    body: 'Nuances puede recordarte tus notas y quizzes rápidos, y a veces invitarte a añadir contenido nuevo.',
    allow: 'Activar recordatorios',
    later: 'Más tarde',
    settingsLater: 'Puedes activar las notificaciones más tarde en Ajustes de iOS.',
  };
  if (language === 'fr') return {
    title: 'Activer les rappels ?',
    body: 'Nuances peut vous rappeler vos notes et quiz rapides, et parfois vous inviter à ajouter du contenu.',
    allow: 'Activer les rappels',
    later: 'Plus tard',
    settingsLater: 'Vous pourrez activer les notifications plus tard dans les réglages iOS.',
  };
  return {
    title: 'Want a gentle reminder?',
    body: 'Nuances can remind you about notes and quick quizzes, and occasionally invite you to add something new.',
    allow: 'Enable reminders',
    later: 'Maybe later',
    settingsLater: 'You can enable notifications later in iOS Settings.',
  };
}

function nextWindowDate(now: Date, window: ReminderWindow, dayOffset: number): Date {
  const date = new Date(now);
  date.setDate(now.getDate() + dayOffset);
  if (window === 'morning') {
    date.setHours(MORNING_HOUR, MORNING_MINUTE, 0, 0);
  } else {
    date.setHours(EVENING_HOUR, EVENING_MINUTE, 0, 0);
  }
  return date;
}

function upcomingReminderWindows(now: Date): Array<{ id: string; date: Date; window: ReminderWindow }> {
  const candidates = [
    { id: REMINDER_MORNING_ID, date: nextWindowDate(now, 'morning', 0), window: 'morning' as const },
    { id: REMINDER_EVENING_ID, date: nextWindowDate(now, 'evening', 0), window: 'evening' as const },
    { id: REMINDER_MORNING_ID, date: nextWindowDate(now, 'morning', 1), window: 'morning' as const },
    { id: REMINDER_EVENING_ID, date: nextWindowDate(now, 'evening', 1), window: 'evening' as const },
  ];

  const seen = new Set<ReminderWindow>();
  return candidates
    .filter((candidate) => candidate.date.getTime() > now.getTime() + 60 * 1000)
    .filter((candidate) => {
      if (seen.has(candidate.window)) return false;
      seen.add(candidate.window);
      return true;
    });
}

async function getPendingCounts(): Promise<PendingReminderCounts> {
  const userId = await getCurrentSessionUserId();
  if (!userId) return { cacheCount: 0, newWordsCount: 0 };

  const [cacheItems, cards, quizReviewed] = await Promise.all([
    database
      .get<CachedItem>('cached_items')
      .query(
        Q.where('user_id', userId),
        Q.where('deleted_at', null),
        Q.where('converted_to_card', false)
      )
      .fetch(),
    database
      .get<Card>('cards')
      .query(Q.where('user_id', userId), Q.where('deleted_at', null))
      .fetch(),
    loadQuizReviewedCardIds(),
  ]);

  const todayKey = toDayKey(new Date());
  const todayCardIds = cards
    .filter((card) => card.createdAt && toDayKey(card.createdAt) === todayKey)
    .map((card) => card.id);

  return {
    cacheCount: cacheItems.length,
    newWordsCount: todayCardIds.filter((id) => !quizReviewed.has(id)).length,
  };
}

async function cancelReminderNotifications(): Promise<void> {
  await Promise.all(
    [REMINDER_MORNING_ID, REMINDER_EVENING_ID, ...WIN_BACK_NOTIFICATION_IDS].map((identifier) =>
      Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined)
    )
  );
}

// Reminders can only be turned down in the in-app prompt. If it was never shown,
// an "off" setting is not the user's choice: older Android versions of the app
// saved it before anyone had been asked.
async function wasReminderPromptShown(): Promise<boolean> {
  return Boolean(await AsyncStorage.getItem(SOFT_PROMPTED_AT_KEY));
}

async function ensurePermission(language: AIReplyLanguage, allowSoftPrompt: boolean): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (isNotificationRefusalFinal(current)) {
    await updateReminderPreference(false);
    return false;
  }
  if (!allowSoftPrompt) return false;
  if (permissionPromptInFlight) return false;

  const promptedAt = await AsyncStorage.getItem(SOFT_PROMPTED_AT_KEY);
  if (promptedAt) return false;

  permissionPromptInFlight = true;
  await AsyncStorage.setItem(SOFT_PROMPTED_AT_KEY, new Date().toISOString());
  const copy = softPromptCopy(language);

  return new Promise((resolve) => {
    Alert.alert(
      copy.title,
      copy.body,
      [
        {
          text: copy.later,
          style: 'cancel',
          onPress: () => {
            permissionPromptInFlight = false;
            void updateReminderPreference(false);
            resolve(false);
          },
        },
        {
          text: copy.allow,
          onPress: () => {
            void Notifications.requestPermissionsAsync().then((next) => {
              permissionPromptInFlight = false;
              if (!next.granted) {
                void updateReminderPreference(false);
              }
              resolve(next.granted);
            });
          },
        },
      ],
      {
        onDismiss: () => {
          permissionPromptInFlight = false;
          void updateReminderPreference(false);
          resolve(false);
        },
      }
    );
  });
}

async function loadQuizCards(): Promise<Card[]> {
  const userId = await getCurrentSessionUserId();
  if (!userId) return [];
  return database
    .get<Card>('cards')
    .query(Q.where('user_id', userId), Q.where('deleted_at', null))
    .fetch();
}

async function loadLastQuizCardIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(LAST_QUIZ_CARD_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

// Reaches users who stop opening the app. Rebuilt on every app open, so the
// clock restarts and active users never get one.
async function scheduleWinBackNotifications(
  language: AIReplyLanguage,
  cards: readonly Card[],
  cacheCount: number,
  lastActiveAt: number,
  now: Date
): Promise<void> {
  const plan = buildWinBackPlan({
    lastActiveAt,
    now: now.getTime(),
    language,
    cards: pickQuizCards(cards, 2).map((card) => ({
      id: card.id,
      word: card.targetPhrase?.trim() || card.targetWord,
    })),
    cacheCount,
  });
  await Promise.all(
    plan.map(({ id, date, title, body, target, cardId }) =>
      Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
          title,
          body,
          sound: true,
          data: { kind: 'nuances-reminder', target, ...(cardId ? { cardId } : {}) },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
        },
      })
    )
  );
}

// Each window quizzes the user on a random card of their own.
async function scheduleReminderNotifications(language: AIReplyLanguage, cacheCount: number): Promise<void> {
  await cancelReminderNotifications();

  const now = new Date();
  const lastActiveRaw = await AsyncStorage.getItem(LAST_ACTIVE_AT_KEY);
  const lastActiveAt = lastActiveRaw ? new Date(lastActiveRaw).getTime() : now.getTime();
  const [cards, lastQuizCardIds] = await Promise.all([loadQuizCards(), loadLastQuizCardIds()]);
  await scheduleWinBackNotifications(language, cards, cacheCount, lastActiveAt, now);
  const windows = upcomingReminderWindows(now)
    .filter(({ date }) => date.getTime() - lastActiveAt >= TWO_HOURS_MS);
  const quizCards = pickQuizCards(cards, windows.length, Math.random, lastQuizCardIds);
  // No cards yet: nothing to quiz on, so no reminder.
  if (quizCards.length === 0) return;

  await AsyncStorage.setItem(LAST_QUIZ_CARD_IDS_KEY, JSON.stringify(quizCards.map((card) => card.id)));

  await Promise.all(
    windows.map(async ({ id, date }, index) => {
      const card = quizCards[index % quizCards.length];
      const copy = buildCardQuizCopy(card, language);
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
          title: copy.title,
          sound: true,
          data: { kind: 'nuances-reminder', target: 'card', cardId: card.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
        },
      });
    })
  );
}

async function setLastActiveNow(): Promise<void> {
  await AsyncStorage.setItem(LAST_ACTIVE_AT_KEY, new Date().toISOString());
}

async function updateReminderPreference(enabled: boolean): Promise<void> {
  const settings = await loadUserSettings();
  if (settings.reminderNotificationsEnabled === enabled) return;
  await saveUserSettings({ ...settings, reminderNotificationsEnabled: enabled });
}

const ReminderNotificationService = {
  async configure(): Promise<void> {
    await cancelRetiredNotifications((identifier) =>
      Notifications.cancelScheduledNotificationAsync(identifier)
    );

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: AppState.currentState !== 'active',
        shouldPlaySound: AppState.currentState !== 'active',
        shouldSetBadge: false,
        shouldShowBanner: AppState.currentState !== 'active',
        shouldShowList: true,
      }),
    });

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Nuances reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
  },

  async evaluateAndSchedule(options: EvaluateOptions = {}): Promise<PendingReminderCounts> {
    if (options.markAppActive) {
      await setLastActiveNow();
    }

    const settings = await loadUserSettings();
    const counts = await getPendingCounts();
    if (!settings.reminderNotificationsEnabled && (await wasReminderPromptShown())) {
      await cancelReminderNotifications();
      return counts;
    }

    const hasPermission = await ensurePermission(settings.aiReplyLanguage, options.allowSoftPrompt === true);
    if (!hasPermission) {
      await cancelReminderNotifications();
      return counts;
    }

    await updateReminderPreference(true);
    await scheduleReminderNotifications(settings.aiReplyLanguage, counts.cacheCount);
    return counts;
  },

  async setEnabled(enabled: boolean): Promise<void> {
    await updateReminderPreference(enabled);
    if (!enabled) {
      await cancelReminderNotifications();
      return;
    }
    const settings = await loadUserSettings();
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) {
      await updateReminderPreference(false);
      await cancelReminderNotifications();
      const copy = softPromptCopy(settings.aiReplyLanguage);
      Alert.alert(copy.title, copy.settingsLater);
      return;
    }
    await this.evaluateAndSchedule({ markAppActive: true });
  },

  async cancelAll(): Promise<void> {
    await cancelReminderNotifications();
  },

  async getPendingCounts(): Promise<PendingReminderCounts> {
    return getPendingCounts();
  },
};

export default ReminderNotificationService;
