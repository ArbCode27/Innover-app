import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { AudioMessagePlayer } from "@/features/chat/audio-message-player";
import { cn } from "@/lib/utils";
import type { AppMessage } from "@/types/domain";
import {
  Check,
  CheckCheck,
  FileText,
  Film,
  MapPin,
  TriangleAlert,
} from "lucide-react-native";
import * as React from "react";
import { Image, Linking, Pressable, View } from "react-native";

const formatMessageTime = (isoString?: string) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("es-VE", {
    hour: "numeric",
    minute: "2-digit",
  });
};

export const formatDayLabel = (isoString: string) => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (left: Date, right: Date) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();
  if (sameDay(date, today)) return "Hoy";
  if (sameDay(date, yesterday)) return "Ayer";
  return date.toLocaleDateString("es-VE", {
    day: "numeric",
    month: "long",
  });
};

const incomingAuthor = (message: AppMessage) => {
  if (message.senderType === "bot") {
    return message.sentBy || "Nova";
  }
  if (message.senderType === "agent") {
    return message.sentBy || "Asesor";
  }
  return null;
};

type MessageBubbleProps = {
  message: AppMessage;
  showAuthor: boolean;
  isLastInGroup: boolean;
  onRetry?: (message: AppMessage) => void;
};

export const MessageBubble = React.memo(function MessageBubble({
  message,
  showAuthor,
  isLastInGroup,
  onRetry,
}: MessageBubbleProps) {
  const isMine = message.type === "in";
  const author = incomingAuthor(message);
  const body = message.caption?.trim() || message.content;
  const showBody =
    Boolean(body) &&
    message.mediaType !== "audio" &&
    message.mediaType !== "location";

  const handleOpenLocation = () => {
    if (message.latitude == null || message.longitude == null) {
      return;
    }
    void Linking.openURL(
      `https://maps.google.com/?q=${message.latitude},${message.longitude}`,
    );
  };

  const handleOpenMedia = () => {
    if (!message.mediaUrl) {
      return;
    }
    void Linking.openURL(message.mediaUrl);
  };

  return (
    <View
      className={cn("max-w-[82%]", isMine ? "self-end" : "self-start")}
    >
      {showAuthor && author ? (
        <Text className="mb-1 px-1 text-[11px] font-semibold text-primary">
          {author}
        </Text>
      ) : null}
      <View
        className={cn(
          "gap-1.5 px-2.5 py-1.5 shadow-sm",
          isMine
            ? "bg-secondary"
            : "border border-border/60 bg-card",
          isMine
            ? isLastInGroup
              ? "rounded-2xl rounded-br-sm"
              : "rounded-2xl"
            : isLastInGroup
              ? "rounded-2xl rounded-bl-sm"
              : "rounded-2xl",
        )}
      >
        {message.mediaType === "image" && message.mediaUrl ? (
          <Pressable
            onPress={handleOpenMedia}
            accessibilityRole="imagebutton"
            accessibilityLabel="Abrir imagen"
          >
            <Image
              source={{ uri: message.mediaUrl }}
              className="h-44 w-full rounded-xl"
              resizeMode="cover"
            />
          </Pressable>
        ) : null}
        {message.mediaType === "video" && message.mediaUrl ? (
          <Pressable
            onPress={handleOpenMedia}
            accessibilityRole="button"
            accessibilityLabel="Abrir video"
            className="min-w-[200px] overflow-hidden rounded-xl bg-background"
          >
            <View className="h-28 items-center justify-center bg-primary/10">
              <Icon as={Film} size={28} className="text-primary" />
            </View>
            <View className="gap-0.5 px-3 py-2">
              <Text className="text-sm font-semibold text-foreground">
                Video
              </Text>
              <Text className="text-xs text-muted-foreground">
                Toca para abrir
              </Text>
            </View>
          </Pressable>
        ) : null}
        {message.mediaType === "audio" && message.mediaUrl ? (
          <AudioMessagePlayer uri={message.mediaUrl} />
        ) : null}
        {message.mediaType === "document" && message.mediaUrl ? (
          <Pressable
            onPress={handleOpenMedia}
            accessibilityRole="button"
            accessibilityLabel="Abrir archivo"
            className="min-w-[200px] flex-row items-center gap-3 rounded-xl bg-background px-3 py-2"
          >
            <Icon as={FileText} size={22} className="text-primary" />
            <View className="flex-1">
              <Text className="text-sm font-semibold text-foreground">
                Archivo
              </Text>
              <Text className="text-xs text-muted-foreground">
                Toca para abrir
              </Text>
            </View>
          </Pressable>
        ) : null}
        {message.mediaType === "location" ? (
          <Pressable
            onPress={handleOpenLocation}
            accessibilityRole="button"
            accessibilityLabel="Abrir ubicación en Maps"
            className="min-w-[200px] overflow-hidden rounded-xl bg-background"
          >
            <View className="h-24 items-center justify-center bg-primary/10">
              <Icon as={MapPin} size={28} className="text-primary" />
            </View>
            <View className="gap-0.5 px-3 py-2">
              <Text className="text-sm font-semibold text-foreground">
                {message.locationName || "Ubicación"}
              </Text>
              <Text className="text-xs text-muted-foreground">
                Abrir en Maps
              </Text>
            </View>
          </Pressable>
        ) : null}
        {showBody ? (
          <Text className="text-[15px] leading-5 text-foreground">{body}</Text>
        ) : null}
        <View className="flex-row items-center justify-end gap-1 pt-0.5">
          {message.status === "failed" ? (
            <View className="flex-row items-center gap-1.5">
              <Icon as={TriangleAlert} size={12} className="text-destructive" />
              <Text className="text-xs text-destructive">No se envió</Text>
              {onRetry && message.clientMessageId ? (
                <Pressable
                  onPress={() => onRetry(message)}
                  accessibilityRole="button"
                  accessibilityLabel="Reenviar"
                  hitSlop={8}
                  className="min-h-11 justify-center px-1"
                >
                  <Text className="text-xs font-semibold text-primary">
                    Reenviar
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {message.createdAt ? (
            <Text className="text-xs text-muted-foreground">
              {formatMessageTime(message.createdAt)}
            </Text>
          ) : null}
          {isMine && message.status === "pending" ? (
            <Icon as={Check} size={12} className="text-muted-foreground" />
          ) : null}
          {isMine &&
          (message.status === "sent" ||
            message.status === "delivered" ||
            message.status === "read") ? (
            <Icon as={CheckCheck} size={12} className="text-primary" />
          ) : null}
        </View>
      </View>
    </View>
  );
});
