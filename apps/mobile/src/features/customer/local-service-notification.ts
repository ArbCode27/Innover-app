import {
  NOTIFICATION_CHANNELS,
  registerAllNotificationChannels,
} from "@/lib/notification-channels";
import type { ServiceNotice, ServiceNoticeSeverity } from "@/types/domain";
import type { UserNotice } from "@/lib/user-notice";
import { isRunningInExpoGo } from "expo";
import { Platform } from "react-native";

type NotificationsModule = typeof import("expo-notifications");

const CHANNEL_BY_SEVERITY: Record<
  ServiceNoticeSeverity,
  (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS]
> = {
  critical: NOTIFICATION_CHANNELS.critical,
  warning: NOTIFICATION_CHANNELS.warning,
  info: NOTIFICATION_CHANNELS.info,
  success: NOTIFICATION_CHANNELS.success,
};

export const EXPO_GO_LOCAL_NOTICE: UserNotice = {
  title: "Usa un development build",
  description:
    "Expo Go no puede mostrar avisos en la bandeja del teléfono. Ábrela con un development build de Android o iOS para verla.",
};

export const WEB_LOCAL_NOTICE: UserNotice = {
  title: "Prueba esto en el teléfono",
  description:
    "Las notificaciones del sistema no se pueden ver en el navegador. Ábrela en un development build de Android o iOS.",
};

let notificationsModule: NotificationsModule | null = null;
let handlerReady = false;

export const canPresentLocalServiceNotice = () =>
  Platform.OS !== "web" && !isRunningInExpoGo();

const loadNotifications = async (): Promise<NotificationsModule | null> => {
  if (!canPresentLocalServiceNotice()) {
    return null;
  }
  if (notificationsModule) {
    return notificationsModule;
  }

  const Notifications = await import("expo-notifications");
  if (!handlerReady) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerReady = true;
  }
  notificationsModule = Notifications;
  return Notifications;
};

const ensureAndroidChannels = async (Notifications: NotificationsModule) => {
  await registerAllNotificationChannels(Notifications);
};

export type PresentLocalNoticeResult =
  | { ok: true }
  | { ok: false; notice: UserNotice };

export const presentLocalServiceNotice = async (
  notice: ServiceNotice,
): Promise<PresentLocalNoticeResult> => {
  if (Platform.OS === "web") {
    return { ok: false, notice: WEB_LOCAL_NOTICE };
  }
  if (isRunningInExpoGo()) {
    return { ok: false, notice: EXPO_GO_LOCAL_NOTICE };
  }

  try {
    const Notifications = await loadNotifications();
    if (!Notifications) {
      return { ok: false, notice: EXPO_GO_LOCAL_NOTICE };
    }

    await ensureAndroidChannels(Notifications);
    const permission = await Notifications.requestPermissionsAsync();
    if (permission.status !== "granted") {
      return {
        ok: false,
        notice: {
          title: "Activa las notificaciones",
          description:
            "Innover necesita permiso para mostrar avisos en la bandeja del teléfono.",
        },
      };
    }

    const channel = CHANNEL_BY_SEVERITY[notice.severity];
    await Notifications.scheduleNotificationAsync({
      content: {
        title: notice.title,
        body: notice.body,
        sound: notice.severity === "critical" || notice.severity === "warning",
        color: channel.color,
        data: {
          kind: notice.kind,
          noticeId: notice.id,
        },
      },
      trigger:
        Platform.OS === "android"
          ? { channelId: channel.id }
          : null,
    });
    return { ok: true };
  } catch {
    return {
      ok: false,
      notice: {
        title: "No se pudo mostrar en el teléfono",
        description:
          "Revisa el permiso de notificaciones e inténtalo de nuevo en un development build.",
      },
    };
  }
};
