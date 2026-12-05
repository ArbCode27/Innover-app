type ChatTelemetryPayload = Record<string, string | number | boolean | null | undefined>;

/** Telemetría mínima del chat. Nunca loguear tokens. */
export const chatTelemetry = (
  event:
    | "send_start"
    | "send_ok"
    | "send_timeout"
    | "send_error"
    | "send_retry"
    | "realtime_status"
    | "queue_drain"
    | "reconcile_hit",
  payload?: ChatTelemetryPayload,
) => {
  const safe = payload
    ? Object.fromEntries(
        Object.entries(payload).filter(
          ([key]) => !/token|authorization|secret|password/i.test(key),
        ),
      )
    : undefined;
  console.info(`[chat] ${event}`, safe ?? {});
};
