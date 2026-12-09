import { sendClientDraft } from "@/features/chat/app-chat-gateway";
import { catchUpChannel } from "@/features/chat/catch-up";
import { CHAT_QUERY_KEY } from "@/features/chat/chat-cache";
import { chatTelemetry } from "@/features/chat/chat-telemetry";
import { isTimeoutFailure } from "@/lib/user-notice";
import type { ChatSnapshot } from "@/types/app-channel";
import type { AppMessage, OutboundClientDraft } from "@/types/domain";
import type { QueryClient } from "@tanstack/react-query";

/** Busca en el snapshot un mensaje del CRM con el mismo client_message_id. */
export const findByClientMessageId = (
  messages: AppMessage[],
  clientMessageId: string,
): AppMessage | undefined => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (
      message &&
      message.id > 0 &&
      message.clientMessageId === clientMessageId
    ) {
      return message;
    }
  }
  return undefined;
};

const recoverByClientMessageId = async (
  queryClient: QueryClient,
  draft: OutboundClientDraft,
  _role: string | null | undefined,
): Promise<AppMessage | null> => {
  await catchUpChannel(queryClient, { force: true });
  const snapshot = queryClient.getQueryData<ChatSnapshot>(CHAT_QUERY_KEY);
  if (!snapshot) {
    return null;
  }
  const recovered = findByClientMessageId(
    snapshot.messages,
    draft.clientMessageId,
  );
  if (recovered) {
    chatTelemetry("reconcile_hit", {
      clientMessageId: draft.clientMessageId,
      messageId: recovered.id,
    });
  }
  return recovered ?? null;
};

/**
 * Envía el draft. Si aborta por timeout, confirma vía catch-up + client_message_id
 * (idempotencia). Si no aparece en el CRM, relanza el error para marcar failed.
 */
export const sendDraftWithTimeoutRecovery = async (
  queryClient: QueryClient,
  draft: OutboundClientDraft,
  role: string | null | undefined,
): Promise<{ message: AppMessage; duplicate: boolean }> => {
  const startedAt = Date.now();
  chatTelemetry("send_start", {
    clientMessageId: draft.clientMessageId,
    mediaType: draft.mediaType ?? "text",
  });

  try {
    const result = await sendClientDraft(draft);
    chatTelemetry("send_ok", {
      clientMessageId: draft.clientMessageId,
      durationMs: Date.now() - startedAt,
      duplicate: result.duplicate,
      messageId: result.message.id,
    });
    return result;
  } catch (error) {
    if (!isTimeoutFailure(error)) {
      chatTelemetry("send_error", {
        clientMessageId: draft.clientMessageId,
        durationMs: Date.now() - startedAt,
      });
      throw error;
    }

    chatTelemetry("send_timeout", {
      clientMessageId: draft.clientMessageId,
      durationMs: Date.now() - startedAt,
    });

    const recovered = await recoverByClientMessageId(queryClient, draft, role);
    if (recovered) {
      chatTelemetry("send_ok", {
        clientMessageId: draft.clientMessageId,
        durationMs: Date.now() - startedAt,
        duplicate: true,
        messageId: recovered.id,
        recoveredAfterTimeout: true,
      });
      return { message: recovered, duplicate: true };
    }

    throw error;
  }
};
