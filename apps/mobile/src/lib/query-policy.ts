/**
 * Política de frescura por dominio.
 * La UI pinta caché primero; la red solo corre si la query está stale
 * o el usuario pide refresh / hay evento Realtime-push.
 */

export const QUERY_STALE = {
  /** Home / saldo: SWR corto. */
  home: 1000 * 60 * 3,
  billing: 1000 * 60 * 3,
  /** Wizard de pago. */
  payBootstrap: 1000 * 60 * 5,
  /** Contrato y FAQ cambian poco. */
  contract: 1000 * 60 * 30,
  faq: 1000 * 60 * 30,
  organization: 1000 * 60 * 60,
  payments: 1000 * 60 * 5,
  /** Tickets abonado. */
  customerTickets: 1000 * 60 * 2,
  /** Cola de campo (técnico / equipo supervisor). */
  fieldQueue: 1000 * 60,
  fieldCaso: 1000 * 30,
  supervisorMetrics: 1000 * 60 * 3,
  /** Prefetch de rangos de métricas en background. */
  supervisorMetricsPrefetch: 1000 * 60 * 5,
  supervisorIncidents: 1000 * 60,
  supervisorTicketDetail: 1000 * 60,
  /** Chat: largo si Realtime live; corto si solo poll. */
  chatLive: 1000 * 60 * 10,
  chatPolling: 1000 * 15,
} as const;

/** Mínimo entre catch-ups “suaves” (focus / foreground / subscribe). */
export const CATCH_UP_DEBOUNCE_MS = 20_000;

/** Poll REST solo cuando Realtime no está live y hay red. */
export const CHAT_POLL_WHEN_OFFLINE_MS = 8_000;

/** Mensajes a conservar al persistir el hilo en disco. */
export const CHAT_PERSIST_MESSAGE_LIMIT = 120;
