import { openTicketForRole } from "@/app/navigation-ref";
import { canUseNativeNotifications } from "@/features/devices/push-token";
import { safeHaptics } from "@/lib/haptics";
import { NOTIFICATION_COLORS } from "@/lib/notification-colors";
import { isRunningInExpoGo } from "expo";
import type { QueryClient } from "@tanstack/react-query";
import { Alert, Platform } from "react-native";

export const TICKET_PUSH_KIND = "field_ticket";
export const TICKET_PUSH_CHANNEL_ID = "star-ticket";

const DEDUPE_MS = 60_000;

export type TicketNoticePayload = {
  ticketId?: string;
  publicId?: number | null;
  title?: string | null;
  clientName?: string | null;
  addressText?: string | null;
  priority?: string | null;
  targetRole?: "customer" | "technician" | "supervisor" | string | null;
  action?: string | null;
  kind?: string;
  source?: string;
};

const asRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object") {
    return {};
  }
  return value as Record<string, unknown>;
};

const recentNotices = new Map<string, number>();

const noticeKey = (payload: TicketNoticePayload) => {
  if (payload.ticketId) {
    return payload.ticketId;
  }
  if (payload.publicId != null) {
    return `public:${payload.publicId}`;
  }
  if (payload.title?.trim()) {
    return `title:${payload.title.trim()}`;
  }
  return null;
};

const markNotified = (key: string) => {
  recentNotices.set(key, Date.now());
};

export const shouldNotifyTicketCreation = (payload: TicketNoticePayload) => {
  const key = noticeKey(payload);
  if (!key) {
    return true;
  }
  const last = recentNotices.get(key);
  if (last != null && Date.now() - last < DEDUPE_MS) {
    return false;
  }
  markNotified(key);
  return true;
};

export const readTicketPushData = (value: unknown): TicketNoticePayload => {
  const row = asRecord(value);
  const ticketId =
    typeof row.ticketId === "string"
      ? row.ticketId
      : typeof row.ticket_id === "string"
        ? row.ticket_id
        : typeof row.id === "string"
          ? row.id
          : typeof row.casoId === "string"
            ? row.casoId
            : typeof row.caso_id === "string"
              ? row.caso_id
              : undefined;

  const rawPublicId =
    row.publicId ?? row.public_id ?? row.wisproPublicId ?? row.wispro_public_id;
  const parsedPublic =
    typeof rawPublicId === "number"
      ? rawPublicId
      : typeof rawPublicId === "string"
        ? parseInt(rawPublicId, 10)
        : null;
  const publicId =
    parsedPublic != null && Number.isFinite(parsedPublic) && parsedPublic > 0
      ? parsedPublic
      : null;

  const title =
    typeof row.title === "string" && row.title.trim()
      ? row.title.trim()
      : typeof row.cause === "string" && row.cause.trim()
        ? row.cause.trim()
        : null;

  const clientName =
    typeof row.clientName === "string" && row.clientName.trim()
      ? row.clientName.trim()
      : typeof row.client_name === "string" && row.client_name.trim()
        ? row.client_name.trim()
        : null;

  const addressText =
    typeof row.addressText === "string" && row.addressText.trim()
      ? row.addressText.trim()
      : typeof row.address_text === "string" && row.address_text.trim()
        ? row.address_text.trim()
        : typeof row.address === "string" && row.address.trim()
          ? row.address.trim()
          : null;

  const priority =
    typeof row.priority === "string" && row.priority.trim()
      ? row.priority.trim()
      : null;

  const targetRole =
    typeof row.targetRole === "string" && row.targetRole.trim()
      ? row.targetRole.trim()
      : typeof row.role === "string" && row.role.trim()
        ? row.role.trim()
        : null;

  const kind =
    typeof row.kind === "string"
      ? row.kind
      : typeof row.type === "string"
        ? row.type
        : undefined;

  const action =
    typeof row.action === "string" ? row.action : undefined;

  return {
    kind,
    source: typeof row.source === "string" ? row.source : undefined,
    ticketId,
    publicId,
    title,
    clientName,
    addressText,
    priority,
    targetRole,
    action,
  };
};

export const shouldShowTicketBanner = (value: unknown) => {
  const parsed = readTicketPushData(value);
  if (parsed.source === "local") {
    return true;
  }
  return shouldNotifyTicketCreation(parsed);
};

export const isFieldTicketPush = (value: unknown) => {
  const parsed = readTicketPushData(value);
  return (
    parsed.kind === TICKET_PUSH_KIND ||
    parsed.kind === "technician_ticket" ||
    parsed.kind === "ticket_assigned" ||
    parsed.kind === "assigned_ticket" ||
    Boolean(
      parsed.ticketId &&
        (parsed.targetRole ||
          parsed.publicId != null ||
          parsed.kind?.includes("ticket")),
    )
  );
};

export const ticketNoticeFromRealtimeRow = (
  row: Record<string, unknown>,
  targetRole?: string | null,
): TicketNoticePayload => {
  const parsed = readTicketPushData(row);
  return {
    ...parsed,
    targetRole: targetRole ?? parsed.targetRole,
  };
};

export const ticketNoticeCopy = (
  payload: TicketNoticePayload,
  role?: string | null,
) => {
  const target = payload.targetRole || role || null;
  const isTechnician =
    target === "technician" ||
    (!target && (Boolean(payload.clientName) || Boolean(payload.addressText)));

  const isSupervisor = target === "supervisor";

  const publicLabel =
    payload.publicId != null ? `Caso #${payload.publicId}` : null;
  const title = payload.title?.trim() || null;
  const client = payload.clientName?.trim() || null;
  const address = payload.addressText?.trim() || null;

  if (isTechnician) {
    const mainTitle = publicLabel
      ? `Nuevo ticket asignado · ${publicLabel}`
      : "Nuevo ticket asignado";

    const details = [title, client, address].filter(Boolean).join(" · ");
    const body = details
      ? `${details}. Toca para abrir el caso.`
      : "Tienes un nuevo ticket asignado en tu cola de trabajo.";

    return {
      title: mainTitle,
      body,
    };
  }

  if (isSupervisor) {
    const mainTitle = publicLabel
      ? `Ticket actualizado · ${publicLabel}`
      : "Novedad en ticket de campo";

    const details = [title, client, address].filter(Boolean).join(" · ");
    const body = details
      ? `${details}. Revisa el detalle del equipo.`
      : "Hay cambios en un ticket de campo del equipo.";

    return {
      title: mainTitle,
      body,
    };
  }

  // Flujo por defecto: cliente
  const customerLabel =
    payload.publicId != null ? `Visita #${payload.publicId}` : null;
  return {
    title: "Visita técnica registrada",
    body: customerLabel
      ? title
        ? `${customerLabel} · ${title}. Ábrela en Mi ticket.`
        : `${customerLabel}. Ábrela en Mi ticket.`
      : "Hay un seguimiento de visita en tu cuenta. Ábrelo en Mi ticket.",
  };
};

const canPresentSystemNotice = () =>
  Platform.OS !== "web" && !isRunningInExpoGo() && canUseNativeNotifications();

export const ensureTicketPushChannel = async () => {
  if (!canPresentSystemNotice()) {
    return;
  }
  try {
    const Notifications = await import("expo-notifications");
    await Notifications.setNotificationChannelAsync(TICKET_PUSH_CHANNEL_ID, {
      name: "Visitas técnicas",
      description: "Asignación y seguimiento de casos y visitas en campo",
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: NOTIFICATION_COLORS.brand,
      enableLights: true,
      enableVibrate: true,
      vibrationPattern: [0, 150, 150, 150],
      showBadge: true,
    });
  } catch {
    return;
  }
};

const presentSystemNotice = async (
  payload: TicketNoticePayload,
  role?: string | null,
) => {
  const Notifications = await import("expo-notifications");
  await ensureTicketPushChannel();
  const permission = await Notifications.requestPermissionsAsync();
  if (permission.status !== "granted") {
    return false;
  }
  const copy = ticketNoticeCopy(payload, role);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: copy.title,
      body: copy.body,
      sound: true,
      color: NOTIFICATION_COLORS.brand,
      data: {
        kind: TICKET_PUSH_KIND,
        source: "local",
        ticketId: payload.ticketId,
        publicId: payload.publicId,
        title: payload.title,
        clientName: payload.clientName,
        addressText: payload.addressText,
        priority: payload.priority,
        targetRole: role ?? payload.targetRole,
      },
    },
    trigger:
      Platform.OS === "android" ? { channelId: TICKET_PUSH_CHANNEL_ID } : null,
  });
  return true;
};

const presentInAppNotice = (
  payload: TicketNoticePayload,
  role?: string | null,
) => {
  const copy = ticketNoticeCopy(payload, role);
  const target = payload.targetRole || role || null;
  const isTechnician = target === "technician";
  const isSupervisor = target === "supervisor";

  const actionLabel = isTechnician
    ? "Ver caso"
    : isSupervisor
      ? "Ver ticket"
      : "Ver visita";

  Alert.alert(copy.title, copy.body, [
    { text: "Cerrar", style: "cancel" },
    {
      text: actionLabel,
      onPress: () => {
        openTicketForRole({
          ticketId: payload.ticketId,
          role: target,
        });
      },
    },
  ]);
};

export const presentTicketNotice = async (
  payload: TicketNoticePayload,
  role?: string | null,
) => {
  if (!shouldNotifyTicketCreation(payload)) {
    return;
  }

  if (canPresentSystemNotice()) {
    try {
      const shown = await presentSystemNotice(payload, role);
      if (shown) {
        return;
      }
    } catch {
      // Fallback a aviso in-app si el sistema falla
    }
  }

  presentInAppNotice(payload, role);
};

export const presentTicketCreatedNotice = presentTicketNotice;

const INVALIDATE_WINDOW_MS = 450;

/**
 * Primera llamada corre al momento. Las siguientes, dentro de la ventana,
 * se funden en un solo refetch al cerrar esa ventana.
 */
const throttleInvalidate = (
  run: (queryClient: QueryClient) => void,
) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let latest: QueryClient | null = null;
  let queued = false;

  return (queryClient: QueryClient) => {
    latest = queryClient;
    if (timer) {
      queued = true;
      return;
    }
    run(queryClient);
    timer = setTimeout(() => {
      timer = null;
      if (!queued || !latest) {
        queued = false;
        return;
      }
      queued = false;
      run(latest);
    }, INVALIDATE_WINDOW_MS);
  };
};

/** Solo keys de ticket del abonado — no home/billing/chat. */
const refreshCustomerTicketQueries = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: ["customer-tickets"] });
  void queryClient.invalidateQueries({ queryKey: ["customer-open-ticket"] });
  void queryClient.invalidateQueries({ queryKey: ["customer-ticket"] });
};

/**
 * Colas de campo al evento Realtime/push.
 * No toca metrics/incidents (staleTime propio + pull-to-refresh).
 */
const refreshFieldTicketQueries = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: ["technician-queue"] });
  void queryClient.invalidateQueries({ queryKey: ["technician-resolved"] });
  void queryClient.invalidateQueries({ queryKey: ["technician-caso"] });
  void queryClient.invalidateQueries({ queryKey: ["supervisor-team"] });
  void queryClient.invalidateQueries({
    queryKey: ["supervisor-technician-queue"],
  });
};

const scheduleCustomerTicketRefresh = throttleInvalidate(refreshCustomerTicketQueries);
const scheduleFieldTicketRefresh = throttleInvalidate(refreshFieldTicketQueries);

export const invalidateCustomerTickets = async (queryClient: QueryClient) => {
  scheduleCustomerTicketRefresh(queryClient);
};

export const invalidateFieldTicketQueries = (queryClient: QueryClient) => {
  scheduleFieldTicketRefresh(queryClient);
};

export const invalidateTicketsForRole = async (
  queryClient: QueryClient,
  role?: string | null,
) => {
  if (role === "technician" || role === "supervisor") {
    invalidateFieldTicketQueries(queryClient);
    return;
  }
  if (role === "customer") {
    await invalidateCustomerTickets(queryClient);
    return;
  }
  // Si no se conoce el rol con certeza, refrescamos ambos
  await invalidateCustomerTickets(queryClient);
  invalidateFieldTicketQueries(queryClient);
};

export const handleTicketPushReceived = async (
  queryClient: QueryClient,
  data?: unknown,
  role?: string | null,
) => {
  const parsed = data ? readTicketPushData(data) : null;
  const resolvedRole = role ?? parsed?.targetRole ?? null;
  await invalidateTicketsForRole(queryClient, resolvedRole);
  void safeHaptics.success();
};

export const handleTicketPushResponse = async (
  queryClient: QueryClient,
  data: unknown,
  role?: string | null,
) => {
  const parsed = readTicketPushData(data);
  if (parsed.ticketId) {
    markNotified(parsed.ticketId);
  }
  const resolvedRole = role ?? parsed.targetRole ?? null;
  await invalidateTicketsForRole(queryClient, resolvedRole);
  openTicketForRole({
    ticketId: parsed.ticketId,
    role: resolvedRole,
  });
};
