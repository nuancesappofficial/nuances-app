/**
 * Whether the user has really said no to notifications.
 *
 * Android 13+ reports "denied" before the user has ever been asked, so the
 * status alone is not an answer. Only a refusal that can no longer be asked
 * again counts.
 */
export function isNotificationRefusalFinal(permission: {
  status: string;
  canAskAgain: boolean;
}): boolean {
  return permission.status === 'denied' && !permission.canAskAgain;
}
