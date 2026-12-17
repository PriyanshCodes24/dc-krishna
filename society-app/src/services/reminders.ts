import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

type ShowAlertFn = (title: string, message: string) => void;

export const scheduleEventReminder = async (
  title: string,
  venue: string,
  eventDateStr: string,
  showAlert: ShowAlertFn
) => {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      showAlert(
        'Permission Needed',
        'Enable notifications in phone settings to set reminders.'
      );
      return;
    }

    const isExpoGo = Constants.appOwnership === 'expo';

    if (Platform.OS === 'android' && !isExpoGo) {
      try {
        await Notifications.setNotificationChannelAsync('society-events', {
          name: 'Society Events & Meetings',
          importance: Notifications.AndroidImportance.HIGH,
        });
      } catch (channelErr) {
        console.warn('Skipping custom channel:', channelErr);
      }
    }

    const eventDate = new Date(eventDateStr);
console.log('Reminder debug:', { eventDateStr, parsed: eventDate.toString() });

if (isNaN(eventDate.getTime())) {
  showAlert('Invalid Date', 'Could not read the event date.');
  return;
}

const now = Date.now();
if (eventDate.getTime() <= now) {
  showAlert('Event Passed', 'This event is already in the past.');
  return;
}

const oneHourBefore = new Date(eventDate.getTime() - 60 * 60 * 1000);
const triggerDate =
  oneHourBefore.getTime() > now
    ? oneHourBefore
    : eventDate; // if less than 1 hour away, notify at start time instead of right now


    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Reminder: ${title}`,
        body: `Venue: ${venue} • Starts at ${eventDate.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })}`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        ...(Platform.OS === 'android' && !isExpoGo
          ? { channelId: 'society-events' }
          : {}),
      },
    });

    showAlert(
      'Reminder Set',
      `You will be notified on ${triggerDate.toLocaleDateString('en-IN')} at ${triggerDate.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })}.`
    );
  } catch (err: any) {
    showAlert(
      'Expo Go Limitation',
      'Local scheduled notifications require a development build (APK) on Android. Reminders will work automatically once we build the APK!'
    );
  }
};
