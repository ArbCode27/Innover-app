import {
  CHAT_QUERY_KEY,
  confirmOutboundMessage,
  patchOutboundStatus,
} from "@/features/chat/chat-cache";
import { chatTelemetry } from "@/features/chat/chat-telemetry";
import {
  createClientMessageId,
  localIdFromClientMessageId,
} from "@/features/chat/client-message-id";
import {
  loadOutboundQueue,
  markOutboundQueueFailed,
  markOutboundQueuePending,
  removeOutboundQueueItem,
  upsertOutboundQueueItem,
  type OutboundQueueItem,
} from "@/features/chat/outbound-queue";
import { sendDraftWithTimeoutRecovery } from "@/features/chat/send-recovery";
import { useComposerStore } from "@/features/chat/composer-store";
import type { ChatSnapshot } from "@/types/app-channel";
import type { AppMessage, OutboundClientDraft } from "@/types/domain";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

type UseOutboundSendOptions = {
  role: string | null | undefined;
  isFieldRole: boolean;
  conversationId: number | null | undefined;
  conversationStatus: string | null | undefined;
  conversationHumanMode: boolean | null | undefined;
};

const toDraft = (item: OutboundQueueItem): OutboundClientDraft => ({
  content: item.content,
  clientMessageId: item.clientMessageId,
  mediaType: item.mediaType,
  mediaUrl: item.mediaUrl,
  mimeType: item.mimeType,
  fileName: item.fileName,
  caption: item.caption,
  latitude: item.latitude,
  longitude: item.longitude,
  locationName: item.locationName,
});

export const useOutboundSend = ({
  role,
  isFieldRole,
  conversationId,
  conversationStatus,
  conversationHumanMode,
}: UseOutboundSendOptions) => {
  const queryClient = useQueryClient();
  const setDraft = useComposerStore((state) => state.setDraft);
  const markFailed = useComposerStore((state) => state.markFailed);
  const clearFailed = useComposerStore((state) => state.clearFailed);
  const failedDraft = useComposerStore((state) => state.failedDraft);
  const inFlightRef = React.useRef(new Set<string>());
  const [isFlushing, setIsFlushing] = React.useState(false);
  const [lastSendError, setLastSendError] = React.useState<unknown>(null);

  const applyDelivered = React.useCallback(
    (sent: AppMessage) => {
      clearFailed();
      setLastSendError(null);
      queryClient.setQueryData<ChatSnapshot>(CHAT_QUERY_KEY, (current) => {
        if (!current) {
          return {
            conversation: {
              id: sent.conversationId,
              status: conversationStatus ?? "abierto",
              humanMode: conversationHumanMode ?? false,
            },
            messages: [sent],
          };
        }
        return {
          ...current,
          messages: confirmOutboundMessage(current.messages, sent),
        };
      });
    },
    [
      clearFailed,
      conversationHumanMode,
      conversationStatus,
      queryClient,
    ],
  );

  const ensureOptimistic = React.useCallback(
    (draft: OutboundClientDraft, status: AppMessage["status"]) => {
      const localId = localIdFromClientMessageId(draft.clientMessageId);
      queryClient.setQueryData<ChatSnapshot>(CHAT_QUERY_KEY, (current) => {
        if (!current) {
          return current;
        }
        const without = current.messages.filter(
          (message) => message.clientMessageId !== draft.clientMessageId,
        );
        const optimistic: AppMessage = {
          id: localId,
          conversationId: current.conversation.id,
          type: "in",
          content: draft.content,
          senderType: isFieldRole ? "technician" : "client",
          sentBy: null,
          status,
          createdAt: new Date().toISOString(),
          clientMessageId: draft.clientMessageId,
          mediaType: draft.mediaType,
          mediaUrl: draft.mediaUrl,
          mimeType: draft.mimeType,
          caption: draft.caption,
          latitude: draft.latitude,
          longitude: draft.longitude,
          locationName: draft.locationName,
        };
        return {
          ...current,
          messages: [...without, optimistic],
        };
      });
      return localId;
    },
    [isFieldRole, queryClient],
  );

  const markLocalFailed = React.useCallback(
    (draft: OutboundClientDraft, error: unknown) => {
      queryClient.setQueryData<ChatSnapshot>(CHAT_QUERY_KEY, (current) => {
        if (!current) {
          return current;
        }
        const hasBubble = current.messages.some(
          (message) => message.clientMessageId === draft.clientMessageId,
        );
        if (!hasBubble) {
          return current;
        }
        return {
          ...current,
          messages: patchOutboundStatus(
            current.messages,
            draft.clientMessageId,
            "failed",
          ),
        };
      });
      void markOutboundQueueFailed(draft.clientMessageId);
      setLastSendError(error);
      markFailed(draft);
    },
    [markFailed, queryClient],
  );

  const dispatchSend = React.useCallback(
    async (draft: OutboundClientDraft, options?: { isRetry?: boolean }) => {
      if (inFlightRef.current.has(draft.clientMessageId)) {
        return;
      }
      inFlightRef.current.add(draft.clientMessageId);
      setIsFlushing(true);

      if (options?.isRetry) {
        chatTelemetry("send_retry", {
          clientMessageId: draft.clientMessageId,
        });
        await markOutboundQueuePending(draft.clientMessageId);
        ensureOptimistic(draft, "pending");
      }

      try {
        const result = await sendDraftWithTimeoutRecovery(
          queryClient,
          draft,
          role,
        );
        await removeOutboundQueueItem(draft.clientMessageId);
        applyDelivered({
          ...result.message,
          clientMessageId:
            result.message.clientMessageId ?? draft.clientMessageId,
          status: "delivered",
        });
      } catch (error) {
        markLocalFailed(draft, error);
      } finally {
        inFlightRef.current.delete(draft.clientMessageId);
        setIsFlushing(inFlightRef.current.size > 0);
      }
    },
    [
      applyDelivered,
      ensureOptimistic,
      markLocalFailed,
      queryClient,
      role,
    ],
  );

  const sendDraft = React.useCallback(
    (partial: Omit<OutboundClientDraft, "clientMessageId"> & {
      clientMessageId?: string;
    }) => {
      const clientMessageId =
        partial.clientMessageId?.trim() || createClientMessageId();
      const draft: OutboundClientDraft = {
        ...partial,
        clientMessageId,
        content: partial.content,
      };

      // Composer libre de inmediato: no espera red.
      setDraft("");
      clearFailed();
      setLastSendError(null);

      const localId = ensureOptimistic(draft, "pending");
      void upsertOutboundQueueItem({
        ...draft,
        localId,
        conversationId: conversationId ?? null,
        createdAt: new Date().toISOString(),
        status: "pending",
      });

      void dispatchSend(draft);
    },
    [
      clearFailed,
      conversationId,
      dispatchSend,
      ensureOptimistic,
      setDraft,
    ],
  );

  const retryDraft = React.useCallback(
    (draft: OutboundClientDraft) => {
      // Reenviar SIEMPRE reutiliza el mismo client_message_id.
      void dispatchSend(draft, { isRetry: true });
    },
    [dispatchSend],
  );

  const hydrateQueueIntoCache = React.useCallback(async () => {
    const queue = await loadOutboundQueue();
    if (queue.length === 0) {
      return;
    }
    queryClient.setQueryData<ChatSnapshot>(CHAT_QUERY_KEY, (current) => {
      if (!current) {
        return current;
      }
      let messages = current.messages;
      for (const item of queue) {
        const onServer = messages.some(
          (message) =>
            message.id > 0 && message.clientMessageId === item.clientMessageId,
        );
        if (onServer) {
          continue;
        }
        const localIndex = messages.findIndex(
          (message) => message.clientMessageId === item.clientMessageId,
        );
        if (localIndex >= 0) {
          messages = patchOutboundStatus(
            messages,
            item.clientMessageId,
            item.status === "failed" ? "failed" : "pending",
          );
          continue;
        }
        const optimistic: AppMessage = {
          id: item.localId || localIdFromClientMessageId(item.clientMessageId),
          conversationId: current.conversation.id,
          type: "in",
          content: item.content,
          senderType: isFieldRole ? "technician" : "client",
          sentBy: null,
          status: item.status === "failed" ? "failed" : "pending",
          createdAt: item.createdAt,
          clientMessageId: item.clientMessageId,
          mediaType: item.mediaType,
          mediaUrl: item.mediaUrl,
          mimeType: item.mimeType,
          caption: item.caption,
          latitude: item.latitude,
          longitude: item.longitude,
          locationName: item.locationName,
        };
        messages = [...messages, optimistic];
      }
      return { ...current, messages };
    });
  }, [isFieldRole, queryClient]);

  const drainOutboundQueue = React.useCallback(async () => {
    const queue = await loadOutboundQueue();
    const pending = queue.filter(
      (item) => item.status === "pending" || item.status === "failed",
    );
    if (pending.length === 0) {
      return;
    }
    chatTelemetry("queue_drain", { count: pending.length });
    for (const item of pending) {
      if (inFlightRef.current.has(item.clientMessageId)) {
        continue;
      }
      await dispatchSend(toDraft(item), {
        isRetry: item.status === "failed",
      });
    }
  }, [dispatchSend]);

  return {
    sendDraft,
    retryDraft,
    failedDraft,
    lastSendError,
    isFlushing,
    hydrateQueueIntoCache,
    drainOutboundQueue,
  };
};
