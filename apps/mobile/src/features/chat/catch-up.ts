import { fetchConversationSnapshot } from "@/features/chat/app-chat-gateway";
import {
  CHAT_QUERY_KEY,
  lastPersistedMessageId,
  mergeChatSnapshot,
} from "@/features/chat/chat-cache";
import { chatTelemetry } from "@/features/chat/chat-telemetry";
import {
  loadOutboundQueue,
  removeOutboundQueueItem,
} from "@/features/chat/outbound-queue";
import {
  invalidateCustomerTickets,
  invalidateFieldTicketQueries,
} from "@/features/customer/ticket-notification";
import type { ChatSnapshot } from "@/types/app-channel";
import type { QueryClient } from "@tanstack/react-query";

const pruneResolvedQueueItems = async (snapshot: ChatSnapshot | undefined) => {
  if (!snapshot) {
    return;
  }
  const queue = await loadOutboundQueue();
  if (queue.length === 0) {
    return;
  }
  let resolved = 0;
  for (const item of queue) {
    const onServer = snapshot.messages.some(
      (message) =>
        message.id > 0 && message.clientMessageId === item.clientMessageId,
    );
    if (onServer) {
      resolved += 1;
      await removeOutboundQueueItem(item.clientMessageId);
    }
  }
  if (resolved > 0) {
    chatTelemetry("reconcile_hit", { count: resolved });
  }
};

export const catchUpChannel = async (
  queryClient: QueryClient,
  role?: string | null,
) => {
  const current = queryClient.getQueryData<ChatSnapshot>(CHAT_QUERY_KEY);
  const afterId = current ? lastPersistedMessageId(current.messages) : 0;

  try {
    const snapshot = await fetchConversationSnapshot(
      afterId > 0 ? afterId : undefined,
    );
    queryClient.setQueryData<ChatSnapshot>(CHAT_QUERY_KEY, (previous) =>
      mergeChatSnapshot(previous, snapshot, { replace: afterId <= 0 }),
    );
    await pruneResolvedQueueItems(
      queryClient.getQueryData<ChatSnapshot>(CHAT_QUERY_KEY),
    );
  } catch {
    // El query del chat muestra el error si el GET inicial falló.
  }

  if (!role || role === "customer") {
    await invalidateCustomerTickets(queryClient);
  } else if (role === "technician" || role === "supervisor") {
    invalidateFieldTicketQueries(queryClient);
  }
};
