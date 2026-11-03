import { NOTIFICATION_COLORS } from "@/lib/notification-colors";
import { Platform } from "react-native";

export const NOTIFICATION_CHANNELS = {
  critical: {
    id: "innover-critical",
    name: "Alertas de red críticas",
    description: "Cortes de fibra, caídas masivas y desconexión de clientes",
    level: "max",
    color: NOTIFICATION_COLORS.critical,
    vibrationPattern: [0, 250, 250, 250],
  },
  warning: {
    id: "innover-warning",
    name: "Advertencias de red",
    description: "Potencia óptica alterada o degradación del enlace",
    level: "high",
    color: NOTIFICATION_COLORS.warning,
    vibrationPattern: [0, 200, 200, 200],
  },
  chat: {
    id: "star-chat",
    name: "Mensajes y soporte",
    description: "Mensajes directos del chat de atención al cliente",
    level: "high",
    color: NOTIFICATION_COLORS.brand,
    vibrationPattern: [0, 150, 150, 150],
  },
  ticket: {
    id: "star-ticket",
    name: "Visitas técnicas",
    description: "Asignación y seguimiento de casos y visitas en campo",
    level: "high",
    color: NOTIFICATION_COLORS.brand,
    vibrationPattern: [0, 150, 150, 150],
  },
  info: {
    id: "innover-info",
    name: "Comunicados generales",
    description: "Mantenimientos programados y avisos institucionales",
    level: "default",
    color: NOTIFICATION_COLORS.info,
    vibrationPattern: undefined,
  },
  success: {
    id: "innover-success",
    name: "Servicio restablecido",
    description: "Avisos de normalización de la conexión de fibra",
    level: "default",
    color: NOTIFICATION_COLORS.success,
    vibrationPattern: undefined,
  },
} as const;

let channelsRegistered = false;

/**
 * Registra todos los canales de notificación en Android con sus nombres legibles,
 * niveles de importancia, luces LED y patrones de vibración.
 * Idempotente: se ejecuta una sola vez por ciclo de vida de la aplicación.
 */
export const registerAllNotificationChannels = async (
  Notifications: typeof import("expo-notifications"),
) => {
  if (Platform.OS !== "android" || channelsRegistered) {
    return;
  }

  const importanceMap = {
    max: Notifications.AndroidImportance.MAX,
    high: Notifications.AndroidImportance.HIGH,
    default: Notifications.AndroidImportance.DEFAULT,
  };

  for (const channel of Object.values(NOTIFICATION_CHANNELS)) {
    await Notifications.setNotificationChannelAsync(channel.id, {
      name: channel.name,
      description: channel.description,
      importance: importanceMap[channel.level],
      lightColor: channel.color,
      enableLights: true,
      vibrationPattern: channel.vibrationPattern
        ? [...channel.vibrationPattern]
        : undefined,
      enableVibrate: Boolean(channel.vibrationPattern),
      showBadge: true,
    });
  }

  channelsRegistered = true;
};
