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
import { getIsOnline } from "@/lib/network";
import { CATCH_UP_DEBOUNCE_MS } from "@/lib/query-policy";
import type { ChatSnapshot } from "@/types/app-channel";
import type { QueryClient } from "@tanstack/react-query";

let lastCatchUpAt = 0;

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

export type CatchUpOptions = {
  /** Ignora debounce (push, recovery, pull-to-refresh, error de canal). */
  force?: boolean;
};

/**
 * Sync del hilo por delta (`after_id`).
 * No invalida tickets ni billing: eso lo disparan Realtime/push de tickets.
 */
export const catchUpChannel = async (
  queryClient: QueryClient,
  options?: CatchUpOptions,
) => {
  if (!getIsOnline() && !options?.force) {
    return;
  }

  const now = Date.now();
  if (
    !options?.force &&
    lastCatchUpAt > 0 &&
    now - lastCatchUpAt < CATCH_UP_DEBOUNCE_MS
  ) {
    return;
  }
  lastCatchUpAt = now;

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
};
