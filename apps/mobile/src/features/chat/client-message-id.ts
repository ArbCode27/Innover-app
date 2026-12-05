const CLIENT_MESSAGE_ID_MIN = 8;
const CLIENT_MESSAGE_ID_MAX = 80;

/**
 * UUID v4 (o fallback) para `client_message_id` del contrato app↔CRM.
 * Longitud 8–80; UUID = 36.
 */
export const createClientMessageId = (): string => {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);
    const version = bytes[6] ?? 0;
    const variant = bytes[8] ?? 0;
    bytes[6] = (version & 0x0f) | 0x40;
    bytes[8] = (variant & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0"));
    return [
      hex.slice(0, 4).join(""),
      hex.slice(4, 6).join(""),
      hex.slice(6, 8).join(""),
      hex.slice(8, 10).join(""),
      hex.slice(10, 16).join(""),
    ].join("-");
  }

  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

export const isValidClientMessageId = (value: string | null | undefined) => {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  return (
    trimmed.length >= CLIENT_MESSAGE_ID_MIN &&
    trimmed.length <= CLIENT_MESSAGE_ID_MAX
  );
};

/** Id local negativo estable a partir del client_message_id (burbuja optimista). */
export const localIdFromClientMessageId = (clientMessageId: string): number => {
  let hash = 0;
  for (let index = 0; index < clientMessageId.length; index += 1) {
    hash = (hash << 5) - hash + clientMessageId.charCodeAt(index);
    hash |= 0;
  }
  if (hash === 0) {
    return -1;
  }
  return hash > 0 ? -hash : hash;
};
