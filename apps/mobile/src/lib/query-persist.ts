import { CHAT_QUERY_KEY } from "@/features/chat/chat-cache";
import { CHAT_PERSIST_MESSAGE_LIMIT } from "@/lib/query-policy";
import type { ChatSnapshot } from "@/types/app-channel";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type {
  PersistedClient,
  Persister,
} from "@tanstack/react-query-persist-client";

const PERSIST_KEY = "innover-query-cache-v2";

/** Lecturas del cliente + chat + colas de campo — no drafts ni realtime volátil. */
const PERSISTABLE_ROOT_KEYS = new Set([
  "customer-home",
  "account-quote",
  "contract-snapshot",
  "customer-tickets",
  "customer-open-ticket",
  "customer-ticket",
  "customer-payments",
  "customer-faq",
  "customer-faq-preview",
  "pay-bootstrap",
  "payment-instructions",
  "payment-method-options",
  "chat-snapshot",
  "technician-queue",
  "technician-resolved",
  "technician-caso",
  "supervisor-team",
  "supervisor-technician-queue",
  "supervisor-tickets",
  "supervisor-metrics",
  "supervisor-incidents",
]);

export const shouldPersistQueryKey = (queryKey: readonly unknown[]) => {
  const root = queryKey[0];
  return typeof root === "string" && PERSISTABLE_ROOT_KEYS.has(root);
};

const trimChatSnapshot = (snapshot: ChatSnapshot): ChatSnapshot => {
  if (snapshot.messages.length <= CHAT_PERSIST_MESSAGE_LIMIT) {
    return snapshot;
  }
  return {
    ...snapshot,
    messages: snapshot.messages.slice(-CHAT_PERSIST_MESSAGE_LIMIT),
  };
};

const trimPersistedClient = (client: PersistedClient): PersistedClient => {
  const queries = client.clientState.queries.map((query) => {
    const root = query.queryKey[0];
    if (root !== CHAT_QUERY_KEY[0] || !query.state.data) {
      return query;
    }
    const data = query.state.data as ChatSnapshot;
    if (!data.messages || !Array.isArray(data.messages)) {
      return query;
    }
    return {
      ...query,
      state: {
        ...query.state,
        data: trimChatSnapshot(data),
      },
    };
  });

  return {
    ...client,
    clientState: {
      ...client.clientState,
      queries,
    },
  };
};

const basePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: PERSIST_KEY,
  throttleTime: 2_000,
});

export const queryPersister: Persister = {
  persistClient: async (client) => {
    await basePersister.persistClient(trimPersistedClient(client));
  },
  restoreClient: () => basePersister.restoreClient(),
  removeClient: () => basePersister.removeClient(),
};

export const persistDehydrateOptions = {
  shouldDehydrateQuery: (query: {
    queryKey: readonly unknown[];
    state: { status: string };
  }) =>
    query.state.status === "success" && shouldPersistQueryKey(query.queryKey),
};

/** Tipado auxiliar para pruebas / limpieza. */
export type { PersistedClient };
