import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TutorialStartPoint } from './firstRunJourney';
import { resolveTutorialResumePoint } from './firstRunJourney';
import { hasSavedDefaultExperienceCard } from '../cache/defaultExperienceCard';

// "Tour seen" is recorded as soon as the tutorial starts (it only stops the
// video tour from auto-playing), so it cannot tell a finished tutorial from an
// interrupted one. This marker exists from first-run start until finish or skip.
// The key contains the user id so account deletion purges it.
function buildTutorialInProgressKey(userId: string): string {
  return `nuances:tutorial_in_progress:${userId}`;
}

export async function markTutorialInProgress(userId: string): Promise<void> {
  await AsyncStorage.setItem(buildTutorialInProgressKey(userId), 'true');
}

export async function clearTutorialInProgress(userId: string): Promise<void> {
  await AsyncStorage.removeItem(buildTutorialInProgressKey(userId));
}

/** Where to resume an interrupted first-run tutorial, or null if there is none. */
export async function loadTutorialResumePoint(
  userId: string
): Promise<TutorialStartPoint | null> {
  try {
    const inProgress =
      (await AsyncStorage.getItem(buildTutorialInProgressKey(userId))) === 'true';
    if (!inProgress) return null;
    const hasSavedCard = await hasSavedDefaultExperienceCard(userId).catch(() => false);
    return resolveTutorialResumePoint({ inProgress, hasSavedCard });
  } catch (error) {
    console.warn('[AppTour] tutorial resume lookup failed:', error);
    return null;
  }
}
