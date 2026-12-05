import type { OutboundClientDraft } from "@/types/domain";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "innover-chat-outbound-queue-v1";

export type OutboundQueueItem = OutboundClientDraft & {
  localId: number;
  conversationId: number | null;
  createdAt: string;
  status: "pending" | "failed";
};

const readQueue = async (): Promise<OutboundQueueItem[]> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is OutboundQueueItem =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof (item as OutboundQueueItem).clientMessageId === "string" &&
            typeof (item as OutboundQueueItem).content === "string",
        ),
    );
  } catch {
    return [];
  }
};

const writeQueue = async (items: OutboundQueueItem[]) => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
};

export const loadOutboundQueue = () => readQueue();

export const upsertOutboundQueueItem = async (item: OutboundQueueItem) => {
  const current = await readQueue();
  const next = [
    ...current.filter(
      (entry) => entry.clientMessageId !== item.clientMessageId,
    ),
    item,
  ];
  await writeQueue(next);
  return next;
};

export const markOutboundQueueFailed = async (clientMessageId: string) => {
  const current = await readQueue();
  const next = current.map((item) =>
    item.clientMessageId === clientMessageId
      ? { ...item, status: "failed" as const }
      : item,
  );
  await writeQueue(next);
  return next;
};

export const markOutboundQueuePending = async (clientMessageId: string) => {
  const current = await readQueue();
  const next = current.map((item) =>
    item.clientMessageId === clientMessageId
      ? { ...item, status: "pending" as const }
      : item,
  );
  await writeQueue(next);
  return next;
};

export const removeOutboundQueueItem = async (clientMessageId: string) => {
  const current = await readQueue();
  const next = current.filter(
    (item) => item.clientMessageId !== clientMessageId,
  );
  await writeQueue(next);
  return next;
};

export const clearOutboundQueue = async () => {
  await AsyncStorage.removeItem(STORAGE_KEY);
};
