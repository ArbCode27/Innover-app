import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";

const PERSIST_KEY = "innover-query-cache-v1";

/** Solo queries de lectura del cliente / cotización — no drafts ni realtime volátil. */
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
]);

export const shouldPersistQueryKey = (queryKey: readonly unknown[]) => {
  const root = queryKey[0];
  return typeof root === "string" && PERSISTABLE_ROOT_KEYS.has(root);
};

export const queryPersister: Persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: PERSIST_KEY,
  throttleTime: 2_000,
});

export const persistDehydrateOptions = {
  shouldDehydrateQuery: (query: {
    queryKey: readonly unknown[];
    state: { status: string };
  }) =>
    query.state.status === "success" && shouldPersistQueryKey(query.queryKey),
};

/** Tipado auxiliar para pruebas / limpieza. */
export type { PersistedClient };
