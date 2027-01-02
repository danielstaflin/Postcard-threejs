import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { service } from '@/data';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/**
 * Asks once for permission to say "your letter has landed", and tells the
 * backend where to send it. Quietly does nothing where push can't work
 * (simulators, the web, Expo Go on Android).
 */
export async function registerForPush(): Promise<void> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice) return;
    if (Platform.OS === 'android') {
      // eslint-disable-next-line import/namespace -- re-exported enum the lint resolver misses
      await Notifications.setNotificationChannelAsync('default', { name: 'Letters', importance: Notifications.AndroidImportance.HIGH });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await service.setPushToken(data);
  } catch (e) {
    console.warn('Push not available here:', e instanceof Error ? e.message : e);
  }
}

/** Tapping "your letter has landed" opens that letter. */
export function openLettersFromNotifications(): () => void {
  const go = (r: Notifications.NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/c/')) router.push(url as `/c/${string}`);
  };
  Notifications.getLastNotificationResponseAsync().then(go);
  const sub = Notifications.addNotificationResponseReceivedListener(go);
  return () => sub.remove();
}
