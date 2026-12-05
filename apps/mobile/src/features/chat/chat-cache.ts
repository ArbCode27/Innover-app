import type { ChatSnapshot } from "@/types/app-channel";
import type { AppMessage } from "@/types/domain";

export const CHAT_QUERY_KEY = ["chat-snapshot"] as const;

export const customerTicketsQueryKey = (userId: string | null | undefined) =>
  ["customer-tickets", userId] as const;

export const customerOpenTicketQueryKey = (userId: string | null | undefined) =>
  ["customer-open-ticket", userId] as const;

export const visibleMessageType = (type: string) =>
  type === "in" || type === "out";

export const dropOptimistic = (messages: AppMessage[]) =>
  messages.filter((message) => message.id > 0);

export const lastPersistedMessageId = (messages: AppMessage[]) => {
  let max = 0;
  for (const message of messages) {
    if (message.id > max) {
      max = message.id;
    }
  }
  return max;
};

export const upsertMessages = (
  existing: AppMessage[],
  incoming: AppMessage[],
): AppMessage[] => {
  const byId = new Map<number, AppMessage>();
  const byClientId = new Map<string, number>();

  for (const message of existing) {
    byId.set(message.id, message);
    if (message.clientMessageId) {
      byClientId.set(message.clientMessageId, message.id);
    }
  }

  for (const message of incoming) {
    if (message.clientMessageId) {
      const previousId = byClientId.get(message.clientMessageId);
      if (previousId != null && previousId !== message.id) {
        byId.delete(previousId);
      }
      byClientId.set(message.clientMessageId, message.id);
    }
    byId.set(message.id, message);
  }

  return [...byId.values()].sort((left, right) => {
    if (left.id > 0 && right.id > 0 && left.id !== right.id) {
      return left.id - right.id;
    }
    return left.createdAt.localeCompare(right.createdAt);
  });
};

/** Sustituye la burbuja optimista / fallida por el mensaje confirmado del CRM. */
export const confirmOutboundMessage = (
  messages: AppMessage[],
  sent: AppMessage,
): AppMessage[] => {
  const clientId = sent.clientMessageId?.trim() || null;
  const filtered = messages.filter((message) => {
    if (clientId && message.clientMessageId === clientId) {
      return false;
    }
    if (message.id === sent.id) {
      return false;
    }
    return true;
  });
  const confirmed: AppMessage = {
    ...sent,
    status:
      sent.status === "pending" || sent.status === "sent"
        ? "delivered"
        : sent.status,
    clientMessageId: sent.clientMessageId ?? clientId,
  };
  return upsertMessages(filtered, [confirmed]);
};

export const patchOutboundStatus = (
  messages: AppMessage[],
  clientMessageId: string,
  status: AppMessage["status"],
): AppMessage[] =>
  messages.map((message) =>
    message.clientMessageId === clientMessageId
      ? { ...message, status }
      : message,
  );

/**
 * Si el servidor ya tiene un `client_message_id` pendiente/fallido local,
 * confirma la burbuja y evita duplicados tras timeout + Reenviar.
 */
export const reconcileMessagesByClientId = (
  messages: AppMessage[],
): { messages: AppMessage[]; resolvedClientIds: string[] } => {
  const serverByClientId = new Map<string, AppMessage>();
  for (const message of messages) {
    if (message.id > 0 && message.clientMessageId) {
      serverByClientId.set(message.clientMessageId, message);
    }
  }

  const resolvedClientIds: string[] = [];
  let next = messages;

  for (const message of messages) {
    if (message.id >= 0 || !message.clientMessageId) {
      continue;
    }
    const server = serverByClientId.get(message.clientMessageId);
    if (!server) {
      continue;
    }
    resolvedClientIds.push(message.clientMessageId);
    next = confirmOutboundMessage(next, {
      ...server,
      clientMessageId: message.clientMessageId,
    });
  }

  return { messages: next, resolvedClientIds };
};

export const mergeChatSnapshot = (
  previous: ChatSnapshot | undefined,
  incoming: ChatSnapshot,
  options?: { replace?: boolean },
): ChatSnapshot => {
  if (!previous || options?.replace) {
    const base = {
      conversation: incoming.conversation,
      messages: upsertMessages([], incoming.messages),
    };
    const reconciled = reconcileMessagesByClientId(base.messages);
    return { ...base, messages: reconciled.messages };
  }

  const pendingOptimistic = previous.messages.filter(
    (message) => message.id < 0,
  );
  const merged = upsertMessages(
    [...dropOptimistic(previous.messages), ...pendingOptimistic],
    incoming.messages,
  );
  const reconciled = reconcileMessagesByClientId(merged);

  return {
    conversation: incoming.conversation,
    messages: reconciled.messages,
  };
};
