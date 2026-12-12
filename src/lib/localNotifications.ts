import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { ReminderSettings } from '../types';

const IDS = [210, 211, 212, 213, 214, 215, 216];

export async function syncWorkoutReminders(settings: ReminderSettings): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;
  const permission = await LocalNotifications.checkPermissions();
  const granted = permission.display === 'granted'
    ? permission
    : await LocalNotifications.requestPermissions();
  if (granted.display !== 'granted') return false;

  await LocalNotifications.cancel({ notifications: IDS.map((id) => ({ id })) });
  if (!settings.enabled || settings.days.length === 0) return true;

  const [hour, minute] = settings.timeHhmm.split(':').map(Number);
  await LocalNotifications.schedule({ notifications: settings.days.map((day) => ({
    id: IDS[day],
    title: 'Пора на тренировку 🏋️',
    body: 'Открой FitLog и запиши сегодняшнюю тренировку.',
    schedule: { on: { weekday: day + 1, hour, minute }, repeats: true, allowWhileIdle: true },
  })) });
  return true;
}
