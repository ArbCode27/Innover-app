import {
  openSupervisorIncidents,
} from "@/app/navigation-ref";
import { useAuthSession } from "@/features/auth/auth-session";
import {
  ensureChatPushChannel,
  handleChatPushReceived,
  handleChatPushResponse,
  shouldAlertForIncomingChat,
} from "@/features/chat/chat-notification";
import {
  ensureTicketPushChannel,
  handleTicketPushReceived,
  handleTicketPushResponse,
  isFieldTicketPush,
  shouldShowTicketBanner,
} from "@/features/customer/ticket-notification";
import { registerPushIfPossible } from "@/features/devices/devices-gateway";
import { canUseNativeNotifications } from "@/features/devices/push-token";
import { useIncidentAlertBannerStore } from "@/features/supervisor/incident-alert-banner-store";
import { safeHaptics } from "@/lib/haptics";
import { registerAllNotificationChannels } from "@/lib/notification-channels";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as React from "react";
import { AppState, type AppStateStatus } from "react-native";

let coldStartResponseHandled = false;

const asRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object") {
    return {};
  }
  return value as Record<string, unknown>;
};

const isNetworkAlertPush = (data: unknown) => {
  const row = asRecord(data);
  return (
    row.kind === "network_alert" ||
    row.kind === "outage" ||
    row.kind === "service_notice" ||
    row.kind === "pon_incident" ||
    row.type === "incident_push" ||
    row.type === "pon_incident" ||
    row.incidentId != null ||
    row.board != null ||
    row.card != null ||
    row.severity === "critical"
  );
};

const extractBoardAndPort = (
  data: unknown,
): { board?: number; port?: number } => {
  const row = asRecord(data);
  const rawBoard = row.board ?? row.card;
  const rawPort = row.port ?? row.pons;
  const parsedBoard =
    typeof rawBoard === "number"
      ? rawBoard
      : typeof rawBoard === "string"
        ? parseInt(rawBoard, 10)
        : undefined;
  const parsedPort =
    typeof rawPort === "number"
      ? rawPort
      : typeof rawPort === "string"
        ? parseInt(rawPort, 10)
        : undefined;
  return {
    board: Number.isFinite(parsedBoard) ? parsedBoard : undefined,
    port: Number.isFinite(parsedPort) ? parsedPort : undefined,
  };
};

const routeNotificationData = (
  queryClient: QueryClient,
  data: unknown,
  mode: "received" | "response",
  role?: string | null,
) => {
  if (isNetworkAlertPush(data)) {
    void queryClient.invalidateQueries({ queryKey: ["supervisor-team"] });
    void queryClient.invalidateQueries({ queryKey: ["supervisor-ticket"] });
    void queryClient.invalidateQueries({ queryKey: ["technician-queue"] });
    void queryClient.invalidateQueries({ queryKey: ["customer-tickets"] });
    void queryClient.invalidateQueries({ queryKey: ["supervisor-incidents"] });

    const { board, port } = extractBoardAndPort(data);

    if (mode === "response") {
      openSupervisorIncidents({ board, port });
      return;
    }

    // Alerta recibida en primer plano
    void safeHaptics.error();
    const row = asRecord(data);
    const title =
      typeof row.title === "string"
        ? row.title
        : board != null && port != null
          ? `Alerta PON: Tarjeta ${board} • Puerto ${port}`
          : "Alerta de Incidencia FTTH";
    const body =
      typeof row.body === "string"
        ? row.body
        : typeof row.message === "string"
          ? row.message
          : "Corte masivo o degradación crítica detectada en la infraestructura.";
    const severity =
      row.severity === "warning" || row.severity === "normal"
        ? row.severity
        : "critical";

    useIncidentAlertBannerStore.getState().showBanner({
      title,
      body,
      board,
      port,
      severity,
    });
    return;
  }
  if (isFieldTicketPush(data)) {
    if (mode === "response") {
      void handleTicketPushResponse(queryClient, data, role);
      return;
    }
    void handleTicketPushReceived(queryClient, data, role);
    return;
  }
  if (mode === "response") {
    void handleChatPushResponse(queryClient, data);
    return;
  }
  void handleChatPushReceived(queryClient);
};

export const usePushRegistration = () => {
  const { session } = useAuthSession();
  const queryClient = useQueryClient();

  const sessionRef = React.useRef(session);
  React.useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const sessionToken = session?.token ?? null;

  React.useEffect(() => {
    if (!sessionToken) {
      return;
    }

    void registerPushIfPossible();

    if (!canUseNativeNotifications()) {
      return;
    }

    let removeResponse: { remove: () => void } | undefined;
    let removeReceived: { remove: () => void } | undefined;
    let removeToken: { remove: () => void } | undefined;
    let cancelled = false;

    const listen = async () => {
      try {
        const Notifications = await import("expo-notifications");
        if (cancelled) {
          return;
        }

        await registerAllNotificationChannels(Notifications);
        await ensureChatPushChannel();
        await ensureTicketPushChannel();

        Notifications.setNotificationHandler({
          handleNotification: async (notification) => {
            const data = notification.request.content.data;
            if (isNetworkAlertPush(data)) {
              return {
                shouldShowAlert: true,
                shouldPlaySound: true,
                shouldSetBadge: false,
                shouldShowBanner: true,
                shouldShowList: true,
              };
            }
            if (isFieldTicketPush(data)) {
              const show = shouldShowTicketBanner(data);
              return {
                shouldShowAlert: show,
                shouldPlaySound: show,
                shouldSetBadge: false,
                shouldShowBanner: show,
                shouldShowList: show,
              };
            }
            const alert = shouldAlertForIncomingChat();
            return {
              shouldShowAlert: alert,
              shouldPlaySound: alert,
              shouldSetBadge: false,
              shouldShowBanner: alert,
              shouldShowList: alert,
            };
          },
        });

        removeResponse = Notifications.addNotificationResponseReceivedListener(
          (response) => {
            routeNotificationData(
              queryClient,
              response.notification.request.content.data,
              "response",
              sessionRef.current?.role,
            );
          },
        );

        removeReceived = Notifications.addNotificationReceivedListener(
          (notification) => {
            routeNotificationData(
              queryClient,
              notification.request.content.data,
              "received",
              sessionRef.current?.role,
            );
          },
        );

        removeToken = Notifications.addPushTokenListener(() => {
          void registerPushIfPossible({ force: true });
        });

        if (!coldStartResponseHandled) {
          const cold =
            await Notifications.getLastNotificationResponseAsync();
          if (!cancelled && cold?.notification.request.content.data) {
            coldStartResponseHandled = true;
            // El navigator puede no estar ready al restaurar sesión.
            setTimeout(() => {
              if (cancelled) {
                return;
              }
              routeNotificationData(
                queryClient,
                cold.notification.request.content.data,
                "response",
                sessionRef.current?.role,
              );
            }, 400);
          } else {
            coldStartResponseHandled = true;
          }
        }
      } catch (error) {
        console.warn("[push] listeners failed", error);
      }
    };

    void listen();

    const handleAppState = (next: AppStateStatus) => {
      if (next === "active") {
        void registerPushIfPossible();
      }
    };
    const appStateSub = AppState.addEventListener("change", handleAppState);

    return () => {
      cancelled = true;
      appStateSub.remove();
      removeResponse?.remove();
      removeReceived?.remove();
      removeToken?.remove();
    };
  }, [queryClient, sessionToken]);
};
