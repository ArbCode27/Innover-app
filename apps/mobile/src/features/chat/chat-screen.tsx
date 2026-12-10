import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ScreenState } from "@/components/screen-state";
import { useAuthSession } from "@/features/auth/auth-session";
import { loadMergedChatSnapshot } from "@/features/chat/app-chat-gateway";
import { catchUpChannel } from "@/features/chat/catch-up";
import { CHAT_QUERY_KEY } from "@/features/chat/chat-cache";
import { useChannelLiveStore } from "@/features/chat/channel-live-store";
import type { ChatSnapshot } from "@/types/app-channel";
import { useChatFocusStore } from "@/features/chat/chat-focus-store";
import { ChatComposer } from "@/features/chat/chat-composer";
import { HumanModeNotice } from "@/features/chat/human-mode-notice";
import { useChatUnreadStore } from "@/features/chat/chat-unread-store";
import { useComposerStore } from "@/features/chat/composer-store";
import { pickChatDocument } from "@/features/chat/document-picker";
import {
  pickChatImage,
  pickChatVideo,
  takeChatPhoto,
} from "@/features/chat/image-picker";
import {
  buildChatLocationDraft,
  buildOutageLocationDraft,
} from "@/features/chat/location-sender";
import {
  formatDayLabel,
  MessageBubble,
} from "@/features/chat/message-bubble";
import { useKeyboardHeight } from "@/features/chat/use-keyboard-height";
import { useOutboundSend } from "@/features/chat/use-outbound-send";
import { useVoiceRecorder } from "@/features/chat/use-voice-recorder";
import { ApiError, TimeoutError } from "@/lib/api-client";
import { getIsOnline, useNetworkStore } from "@/lib/network";
import {
  CHAT_POLL_WHEN_OFFLINE_MS,
  QUERY_STALE,
} from "@/lib/query-policy";
import { loadSession } from "@/lib/session-storage";
import { noticeFromUnknown } from "@/lib/user-notice";
import type { AppMessage, MessageMediaType, OutboundClientDraft } from "@/types/domain";
import { useIsFocused, useRoute } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Radio } from "lucide-react-native";
import * as React from "react";
import {
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  View,
  type AppStateStatus,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Realtime caído: poll incremental ≤3s mientras el chat está abierto. */

const sameSenderGroup = (left: AppMessage, right: AppMessage) =>
  left.type === right.type && left.senderType === right.senderType;

const sameDay = (left: string, right: string) =>
  left.slice(0, 10) === right.slice(0, 10);

type ChatListRow = {
  id: string;
  message: AppMessage;
  showDay: boolean;
  showAuthor: boolean;
  isLastInGroup: boolean;
};

const buildChatRows = (messages: AppMessage[]): ChatListRow[] =>
  messages.map((message, index) => {
    const previous = index > 0 ? messages[index - 1] : undefined;
    const next = messages[index + 1];
    const showDay =
      !previous || !sameDay(previous.createdAt, message.createdAt);
    const showAuthor =
      message.type === "out" &&
      (!previous || !sameSenderGroup(previous, message) || showDay);
    const isLastInGroup =
      !next ||
      !sameSenderGroup(message, next) ||
      !sameDay(message.createdAt, next.createdAt);

    return {
      id: message.clientMessageId ?? String(message.id),
      message,
      showDay,
      showAuthor,
      isLastInGroup,
    };
  });

const chatRowPropsAreEqual = (
  previous: { row: ChatListRow; onRetry?: (message: AppMessage) => void },
  next: { row: ChatListRow; onRetry?: (message: AppMessage) => void },
) =>
  previous.row.id === next.row.id &&
  previous.row.message === next.row.message &&
  previous.row.showDay === next.row.showDay &&
  previous.row.showAuthor === next.row.showAuthor &&
  previous.row.isLastInGroup === next.row.isLastInGroup &&
  previous.onRetry === next.onRetry;

const ChatMessageRow = React.memo(function ChatMessageRow({
  row,
  onRetry,
}: {
  row: ChatListRow;
  onRetry?: (message: AppMessage) => void;
}) {
  return (
    <View className="gap-2">
      {row.showDay ? (
        <View className="items-center py-2">
          <View className="rounded-full bg-card px-3 py-1">
            <Text className="text-xs font-medium text-muted-foreground">
              {formatDayLabel(row.message.createdAt)}
            </Text>
          </View>
        </View>
      ) : null}
      <MessageBubble
        message={row.message}
        showAuthor={row.showAuthor}
        isLastInGroup={row.isLastInGroup}
        onRetry={onRetry}
      />
    </View>
  );
}, chatRowPropsAreEqual);

const readChatIntent = (params: object | undefined) => {
  if (!params || !("intent" in params)) {
    return undefined;
  }
  const intent = params.intent;
  if (intent === "report-outage" || intent === "confirm-connection") {
    return intent;
  }
  return undefined;
};

export const ChatScreen = () => {
  const { session, profile, applySession } = useAuthSession();
  const queryClient = useQueryClient();
  const isFocused = useIsFocused();
  const isLive = useChannelLiveStore((state) => state.isLive);
  const isOnline = useNetworkStore((state) => state.isOnline);
  const route = useRoute();
  const draft = useComposerStore((state) => state.draft);
  const setDraft = useComposerStore((state) => state.setDraft);
  const recorder = useVoiceRecorder();
  const listRef = React.useRef<FlatList<ChatListRow>>(null);
  const stickToBottomRef = React.useRef(true);
  const [pickerError, setPickerError] = React.useState<string | null>(null);
  const [pullRefreshing, setPullRefreshing] = React.useState(false);
  const outageDraftRef = React.useRef(false);
  const confirmDraftRef = React.useRef(false);

  const isFieldRole =
    profile?.role === "technician" || profile?.role === "supervisor";

  const {
    sendDraft,
    retryDraft,
    failedDraft,
    lastSendError,
    hydrateQueueIntoCache,
    drainOutboundQueue,
  } = useOutboundSend({
    role: profile?.role,
    isFieldRole,
    conversationId: session?.conversation?.id,
    conversationStatus: session?.conversation?.status,
    conversationHumanMode: session?.conversation?.humanMode,
  });

  React.useEffect(() => {
    useChatFocusStore.getState().setChatFocused(isFocused);
    return () => {
      useChatFocusStore.getState().setChatFocused(false);
    };
  }, [isFocused]);

  const syncChatWithServer = React.useCallback(
    async (options?: { force?: boolean }) => {
      if (!session) {
        return;
      }
      await hydrateQueueIntoCache();
      if (getIsOnline() || options?.force) {
        await catchUpChannel(queryClient, { force: options?.force });
        await drainOutboundQueue();
      }
    },
    [drainOutboundQueue, hydrateQueueIntoCache, queryClient, session],
  );

  // Al enfocar / volver a foreground: sync con debounce (catchUp) + cola local.
  React.useEffect(() => {
    if (!isFocused || !session) {
      return;
    }
    void syncChatWithServer();

    const handleAppState = (next: AppStateStatus) => {
      if (next === "active") {
        void syncChatWithServer();
      }
    };
    const subscription = AppState.addEventListener("change", handleAppState);
    return () => {
      subscription.remove();
    };
  }, [isFocused, session, syncChatWithServer]);

  const snapshotQuery = useQuery({
    queryKey: CHAT_QUERY_KEY,
    queryFn: async () => {
      const current = queryClient.getQueryData<ChatSnapshot>(CHAT_QUERY_KEY);
      return loadMergedChatSnapshot(current);
    },
    enabled: Boolean(session),
    staleTime: isLive ? QUERY_STALE.chatLive : QUERY_STALE.chatPolling,
    refetchOnMount: false,
    refetchOnReconnect: isOnline && !isLive,
    refetchInterval:
      isLive || !isFocused || !isOnline ? false : CHAT_POLL_WHEN_OFFLINE_MS,
    // Cold start: un reintento silencioso ante timeout (el global no reintenta).
    retry: (failureCount, error) => {
      if (error instanceof TimeoutError) {
        return failureCount < 1;
      }
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
        return false;
      }
      return failureCount < 1;
    },
    placeholderData: (previous) => previous,
  });

  const hasSnapshot = Boolean(snapshotQuery.data);
  const showChatLoading =
    !hasSnapshot &&
    (snapshotQuery.isPending || snapshotQuery.isFetching);
  const showBlockingError =
    snapshotQuery.isError && !hasSnapshot && !snapshotQuery.isFetching;

  // Tras GET de campo: subir conversation + realtime al contexto de auth.
  React.useEffect(() => {
    if (!isFieldRole || !snapshotQuery.isSuccess) {
      return;
    }
    let cancelled = false;
    const sync = async () => {
      const stored = await loadSession();
      if (!stored || cancelled) {
        return;
      }
      const needsApply =
        stored.conversation?.id !== session?.conversation?.id ||
        stored.realtime?.accessToken !== session?.realtime?.accessToken ||
        stored.realtime?.conversationId !== session?.realtime?.conversationId;
      if (needsApply) {
        await applySession(stored);
      }
    };
    void sync();
    return () => {
      cancelled = true;
    };
  }, [
    applySession,
    isFieldRole,
    session?.conversation?.id,
    session?.realtime?.accessToken,
    session?.realtime?.conversationId,
    snapshotQuery.dataUpdatedAt,
    snapshotQuery.isSuccess,
  ]);

  React.useEffect(() => {
    if (!isFieldRole) {
      return;
    }
    const messages = snapshotQuery.data?.messages ?? [];
    const incomingIds = messages
      .filter(
        (message) =>
          message.senderType === "agent" || message.senderType === "bot",
      )
      .map((message) => message.id)
      .filter((id) => id > 0);
    useChatUnreadStore.getState().syncFromMessages(incomingIds, isFocused);
  }, [isFieldRole, isFocused, snapshotQuery.data?.messages]);

  const enqueueDraft = React.useCallback(
    (payload: Omit<OutboundClientDraft, "clientMessageId"> & {
      clientMessageId?: string;
    }) => {
      stickToBottomRef.current = true;
      setPickerError(null);
      sendDraft(payload);
    },
    [sendDraft],
  );

  const handleRetryMessage = React.useCallback(
    (message: AppMessage) => {
      if (!message.clientMessageId) {
        return;
      }
      stickToBottomRef.current = true;
      retryDraft({
        content: message.content,
        clientMessageId: message.clientMessageId,
        mediaType: message.mediaType,
        mediaUrl: message.mediaUrl,
        mimeType: message.mimeType,
        caption: message.caption,
        latitude: message.latitude,
        longitude: message.longitude,
        locationName: message.locationName,
      });
    },
    [retryDraft],
  );

  const renderChatRow = React.useCallback(
    ({ item }: { item: ChatListRow }) => (
      <ChatMessageRow row={item} onRetry={handleRetryMessage} />
    ),
    [handleRetryMessage],
  );

  const handleSendText = () => {
    const content = draft.trim();
    if (!content) {
      return;
    }
    enqueueDraft({ content });
  };

  const handlePickedMedia = async (
    mediaType: Exclude<MessageMediaType, "location">,
    fallbackCaption: string,
    pick: () => Promise<{
      uri: string;
      mimeType: string;
      fileName: string;
    } | null>,
  ) => {
    if (isFieldRole) {
      setPickerError(
        "Por ahora el chat de campo solo admite texto. Contacta a oficina por otro canal si necesitas enviar un adjunto.",
      );
      return;
    }
    setPickerError(null);
    try {
      const picked = await pick();
      if (!picked) {
        return;
      }
      const caption = draft.trim() || undefined;
      enqueueDraft({
        content: caption ?? fallbackCaption,
        mediaType,
        mediaUrl: picked.uri,
        mimeType: picked.mimeType,
        fileName: picked.fileName,
        caption,
      });
    } catch (error) {
      setPickerError(
        error instanceof Error
          ? error.message
          : "No se pudo adjuntar el archivo.",
      );
    }
  };

  const handleShareLocation = async (outage: boolean) => {
    if (isFieldRole) {
      setPickerError(
        "Por ahora el chat de campo solo admite texto.",
      );
      return;
    }
    setPickerError(null);
    try {
      const payload = outage
        ? await buildOutageLocationDraft()
        : await buildChatLocationDraft();
      enqueueDraft(payload);
    } catch (error) {
      setPickerError(
        error instanceof Error
          ? error.message
          : "No se pudo compartir la ubicación.",
      );
    }
  };

  const handleToggleVoice = async () => {
    if (isFieldRole) {
      setPickerError(
        "Por ahora el chat de campo solo admite texto.",
      );
      return;
    }
    if (recorder.isRecording) {
      const recorded = await recorder.handleStop();
      if (!recorded) {
        return;
      }
      enqueueDraft({
        content: "Nota de voz",
        mediaType: "audio",
        mediaUrl: recorded.uri,
        mimeType: recorded.mimeType,
        fileName: `audio-${Date.now()}.m4a`,
      });
      return;
    }
    await recorder.handleStart();
  };

  const intent = readChatIntent(
    route.params && typeof route.params === "object" ? route.params : undefined,
  );

  React.useEffect(() => {
    if (isFieldRole) {
      return;
    }
    if (intent === "confirm-connection" && !confirmDraftRef.current) {
      confirmDraftRef.current = true;
      setDraft("Ya tengo internet estable.");
      return;
    }
    if (intent === "report-outage" && !outageDraftRef.current) {
      outageDraftRef.current = true;
      setDraft(
        "Necesito asistencia: tengo una falla en el servicio de internet.",
      );
    }
  }, [intent, isFieldRole, setDraft]);

  const messages = snapshotQuery.data?.messages;
  const rows = React.useMemo(
    () => buildChatRows(messages ?? []),
    [messages],
  );
  const humanMode = snapshotQuery.data?.conversation.humanMode ?? false;
  const handleListScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent;
      const distanceFromBottom =
        contentSize.height - layoutMeasurement.height - contentOffset.y;
      stickToBottomRef.current = distanceFromBottom < 96;
    },
    [],
  );

  const handleContentSizeChange = React.useCallback(() => {
    if (!stickToBottomRef.current) {
      return;
    }
    listRef.current?.scrollToEnd({ animated: false });
  }, []);
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const headerOffset = insets.top + 56;

  React.useEffect(() => {
    if (keyboardHeight <= 0) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [keyboardHeight]);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-muted/40"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={headerOffset}
      style={
        Platform.OS === "android" ? { paddingBottom: keyboardHeight } : undefined
      }
    >
      {humanMode ? (
        <HumanModeNotice isFieldRole={isFieldRole} />
      ) : null}

      {snapshotQuery.isError && hasSnapshot ? (
        <View className="px-4 pt-2">
          <Alert icon={Radio}>
            <AlertTitle>No se pudo actualizar</AlertTitle>
            <AlertDescription>
              Se muestra el hilo guardado. Toca Reintentar o baja para refrescar.
            </AlertDescription>
            <View className="mt-2 pl-6">
              <Button
                size="sm"
                variant="outline"
                onPress={() => {
                  void snapshotQuery.refetch();
                }}
                accessibilityLabel="Reintentar actualizar chat"
              >
                <Text>Reintentar</Text>
              </Button>
            </View>
          </Alert>
        </View>
      ) : null}

      <ScreenState
        isLoading={showChatLoading}
        isEmpty={!showChatLoading && !showBlockingError && rows.length === 0}
        emptyTitle={isFieldRole ? "Sin mensajes con oficina" : "Sin mensajes"}
        emptyDescription={
          isFieldRole
            ? "Escribe a oficina para coordinar visitas o pedir apoyo."
            : "Escribe para empezar la conversación."
        }
        errorNotice={
          showBlockingError
            ? noticeFromUnknown(
                snapshotQuery.error,
                "No se pudo abrir el chat",
              )
            : null
        }
        onRetry={() => {
          void snapshotQuery.refetch();
        }}
      >
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(item) => item.id}
          renderItem={renderChatRow}
          className="flex-1"
          contentContainerClassName="gap-1 px-3 py-3"
          keyboardShouldPersistTaps="handled"
          accessibilityLabel="Lista de mensajes"
          initialNumToRender={12}
          maxToRenderPerBatch={8}
          windowSize={9}
          removeClippedSubviews={Platform.OS === "android"}
          onScroll={handleListScroll}
          scrollEventThrottle={32}
          onContentSizeChange={handleContentSizeChange}
          refreshControl={
            <RefreshControl
              refreshing={pullRefreshing}
              onRefresh={() => {
                setPullRefreshing(true);
                void syncChatWithServer({ force: true }).finally(() => {
                  setPullRefreshing(false);
                });
              }}
            />
          }
        />
      </ScreenState>

      {failedDraft ? (
        <View className="flex-row items-center justify-between gap-3 border-t border-border bg-card px-4 py-2">
          <Text className="flex-1 text-sm text-muted-foreground">
            {lastSendError
              ? noticeFromUnknown(
                  lastSendError,
                  "No se envió el mensaje",
                ).description
              : "No se envió el mensaje. Toca Reenviar cuando tengas señal."}
          </Text>
          <Button
            variant="outline"
            size="sm"
            onPress={() => {
              stickToBottomRef.current = true;
              retryDraft(failedDraft);
            }}
            accessibilityLabel="Reenviar"
          >
            <Text>Reenviar</Text>
          </Button>
        </View>
      ) : null}

      {recorder.errorMessage || pickerError ? (
        <View className="px-4 pb-1">
          <Text className="text-destructive text-sm">
            {recorder.errorMessage ?? pickerError}
          </Text>
        </View>
      ) : null}

      <ChatComposer
        draft={draft}
        onDraftChange={setDraft}
        isSending={false}
        isRecording={recorder.isRecording}
        recordingSeconds={recorder.elapsedSeconds}
        textOnly={isFieldRole}
        placeholder={isFieldRole ? "Escribe a oficina…" : "Mensaje"}
        onSendText={handleSendText}
        onPickImage={() => {
          void handlePickedMedia("image", "Imagen", pickChatImage);
        }}
        onTakePhoto={() => {
          void handlePickedMedia("image", "Imagen", takeChatPhoto);
        }}
        onPickVideo={() => {
          void handlePickedMedia("video", "Video", pickChatVideo);
        }}
        onPickDocument={() => {
          void handlePickedMedia("document", "Archivo", pickChatDocument);
        }}
        onShareLocation={() => {
          void handleShareLocation(false);
        }}
        onToggleVoice={() => {
          void handleToggleVoice();
        }}
      />
    </KeyboardAvoidingView>
  );
};
