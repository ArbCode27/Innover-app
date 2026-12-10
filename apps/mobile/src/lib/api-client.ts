import {
  API_BASE_URL,
  APP_CHANNEL_SECRET,
  ORGANIZATION_SLUG,
  hasChannelSecret,
} from "@/lib/app-env";
import {
  mapBillingSystem,
  resolveServiceLinked,
} from "@/lib/map-api-billing";
import { mapApiConversation, mapRealtime } from "@/lib/map-api-message";
import {
  toAppOrganization,
  type ApiOrganizationPayload,
} from "@/lib/map-api-organization";
import {
  multipartResultToResponse,
  postMultipartFile,
} from "@/lib/multipart-upload";
import {
  clearBiometricSession,
  clearSession,
  loadAccessToken,
} from "@/lib/session-storage";
import {
  API_ERROR_CODES,
  NETWORK_NOTICE,
  TIMEOUT_NOTICE,
} from "@/lib/user-notice";
import type {
  ApiBillingResponse,
  ApiContractsResponse,
  ApiConversation,
  ApiErrorBody,
  ApiHomeResponse,
  ApiMeResponse,
  ApiPayBootstrapResponse,
  ApiPaymentInstructionsResponse,
  ApiPaymentsResponse,
  ApiRealtimePayload,
  AppChannelOrganization,
  AppChannelSession,
  GetMessagesResponse,
  GetTicketResponse,
  GetTicketsResponse,
  LoginWithCedulaApiInput,
  RefreshRealtimeResponse,
  RegisterDeviceInput,
  RegisterDeviceResponse,
  SendMediaInput,
  SendMessageResponse,
} from "@/types/app-channel";
import type {
  PonIncidentAction,
  PonIncidentsResponse,
} from "@/types/domain";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class UnauthorizedError extends ApiError {
  constructor(
    message = "Tu sesión expiró. Inicia sesión de nuevo.",
    code?: string,
  ) {
    super(message, 401, code);
    this.name = "UnauthorizedError";
  }
}

export class NetworkError extends ApiError {
  /**
   * Mensaje del fallo nativo de `fetch` (si existe).
   * El `message` de usuario sigue siendo genérico; features pueden
   * enriquecer el copy con `causeMessage` (p. ej. transcripción).
   */
  constructor(readonly causeMessage?: string) {
    super(NETWORK_NOTICE.description, 0, API_ERROR_CODES.NETWORK);
    this.name = "NetworkError";
  }
}

/** Abort por tiempo de espera del cliente — no implica que el dispositivo esté offline. */
export class TimeoutError extends ApiError {
  constructor(readonly causeMessage?: string) {
    super(TIMEOUT_NOTICE.description, 0, API_ERROR_CODES.TIMEOUT);
    this.name = "TimeoutError";
  }
}

type UnauthorizedListener = () => void;

let unauthorizedListener: UnauthorizedListener | null = null;

export const setUnauthorizedListener = (
  listener: UnauthorizedListener | null,
) => {
  unauthorizedListener = listener;
};

const notifyUnauthorized = () => {
  unauthorizedListener?.();
};

const LOGIN_NO_LOGOUT_CODES: ReadonlySet<string> = new Set([
  API_ERROR_CODES.WRONG_PASSWORD,
  API_ERROR_CODES.INVALID_SECRET,
]);

const fallbackMessageForStatus = (status: number) => {
  if (status === 400) {
    return "Revisa los datos e inténtalo de nuevo.";
  }
  if (status === 401) {
    return "No pudimos validar tu acceso. Inténtalo de nuevo.";
  }
  if (status === 403) {
    return "Tu acceso a la app no está activo. Comunícate con tu proveedor.";
  }
  if (status === 404) {
    return "No encontramos esa cédula en el sistema de tu proveedor.";
  }
  if (status === 413) {
    return "El archivo es demasiado grande. Inténtalo con uno más liviano.";
  }
  if (status === 503) {
    return "Ese servicio no está disponible ahora. Inténtalo más tarde.";
  }
  return "No se pudo completar la solicitud. Inténtalo de nuevo.";
};

export const readApiErrorBody = async (
  res: Response,
  fallback: string,
): Promise<{ error: string; code?: string }> => {
  const data = (await res.json().catch(() => ({}))) as Partial<ApiErrorBody> & {
    message?: string;
  };
  const error =
    (typeof data.error === "string" && data.error.trim()) ||
    fallback;
  const code =
    typeof data.code === "string" && data.code.trim()
      ? data.code.trim()
      : undefined;
  return { error, code };
};

export const readApiError = async (res: Response, fallback: string) => {
  const { error } = await readApiErrorBody(res, fallback);
  return error;
};

const expireSession = async () => {
  await clearSession();
  await clearBiometricSession();
  notifyUnauthorized();
};

const shouldExpireSession = (
  status: number,
  code: string | undefined,
  expireOnUnauthorized: boolean,
) => {
  if (code && LOGIN_NO_LOGOUT_CODES.has(code)) {
    return false;
  }
  if (code === API_ERROR_CODES.SESSION_EXPIRED) {
    return true;
  }
  return status === 401 && expireOnUnauthorized;
};

const handleResponse = async <T>(
  response: Response,
  options?: { expireOnUnauthorized?: boolean },
): Promise<T> => {
  if (!response.ok) {
    const parsed = await readApiErrorBody(
      response,
      fallbackMessageForStatus(response.status),
    );
    if (
      shouldExpireSession(
        response.status,
        parsed.code,
        options?.expireOnUnauthorized !== false,
      )
    ) {
      await expireSession();
    }
    if (response.status === 401) {
      throw new UnauthorizedError(parsed.error, parsed.code);
    }
    throw new ApiError(parsed.error, response.status, parsed.code);
  }
  return (await response.json()) as T;
};

const nativeFetchMessage = (error: unknown): string | undefined => {
  if (error instanceof Error) {
    const message = error.message.trim();
    return message.length > 0 ? message : undefined;
  }
  if (typeof error === "string") {
    const message = error.trim();
    return message.length > 0 ? message : undefined;
  }
  return undefined;
};

/** Lecturas generales: fallar antes de ~12s (evita skeletons eternos). */
const DEFAULT_REQUEST_TIMEOUT_MS = 12_000;

/**
 * GET hilo de chat: cold start Vercel + findOrCreate + JWT realtime.
 * Alineado al POST de texto para no marcar TIMEOUT en la 1.ª apertura.
 */
const CHAT_READ_TIMEOUT_MS = 20_000;

/** POST texto chat: contrato app↔CRM (cold start Vercel holgado). */
const CHAT_TEXT_TIMEOUT_MS = 20_000;

/** Adjuntos chat: 60s; sin tope el upload podía colgarse sin feedback. */
const MULTIPART_REQUEST_TIMEOUT_MS = 60_000;

const isAbortLike = (error: unknown) => {
  if (!error || typeof error !== "object") {
    return false;
  }
  const maybe = error as { name?: string; message?: string };
  const message = (maybe.message ?? "").toLowerCase();
  return (
    maybe.name === "AbortError" ||
    message === "aborted" ||
    message.includes("aborted")
  );
};

const throwTransportError = (
  error: unknown,
  context: { url: string; timedOut: boolean; label: string },
): never => {
  const causeMessage = nativeFetchMessage(error);
  if (__DEV__) {
    console.warn(`[api] ${context.label}`, {
      url: context.url,
      timedOut: context.timedOut,
      causeMessage,
      error,
    });
  }
  if (context.timedOut || isAbortLike(error)) {
    throw new TimeoutError(causeMessage);
  }
  throw new NetworkError(causeMessage);
};

const request = async (
  url: string,
  init?: RequestInit,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
): Promise<Response> => {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: init?.signal ?? controller.signal,
    });
  } catch (error) {
    return throwTransportError(error, { url, timedOut, label: "transport" });
  } finally {
    clearTimeout(timer);
  }
};

const authorizedHeaders = async (): Promise<Record<string, string>> => {
  const token = await loadAccessToken();
  if (!token) {
    await expireSession();
    throw new UnauthorizedError();
  }
  return { Authorization: `Bearer ${token}` };
};

type SessionApiResponse = {
  token: string;
  role?: "customer" | "technician" | "supervisor";
  organization: ApiOrganizationPayload;
  client: {
    id: number;
    name: string;
    phone: string | null;
    cedula?: string | null;
    app_enabled?: boolean;
    zone?: string | null;
    service_linked?: boolean;
    billing_system?: "wispro" | "sae" | null;
    wispro_linked?: boolean;
    wispro_id?: string | null;
    sae_linked?: boolean;
    sae_abonado_id?: string | null;
    account?: string | null;
    plan?: string | null;
    debt?: number | null;
    has_debt?: boolean;
    service_suspended?: boolean;
    contract_state?: string | null;
    contract_state_label?: string | null;
    contract_id?: string | null;
    plan_name?: string | null;
    ppp_profile?: string | null;
    calculated_at?: string | null;
    fecha_corte?: string | null;
    suscripcion?: string | null;
  } | null;
  technician?: {
    id: string;
    name: string;
    phone: string | null;
    document: string | null;
    is_supervisor: boolean;
    app_enabled: boolean;
  } | null;
  conversation: ApiConversation | null;
  realtime?: ApiRealtimePayload | null;
};

const toSession = (payload: SessionApiResponse): AppChannelSession => {
  const role =
    payload.role ||
    (payload.technician ? "technician" : "customer");

  return {
    token: payload.token,
    role,
    organization: toAppOrganization(payload.organization),
    client: payload.client
      ? {
          id: payload.client.id,
          name: payload.client.name,
          phone: payload.client.phone,
          cedula: payload.client.cedula ?? undefined,
          appEnabled: payload.client.app_enabled,
          zone: payload.client.zone ?? null,
          serviceLinked: resolveServiceLinked(payload.client),
          billingSystem: mapBillingSystem(payload.client.billing_system),
          wisproLinked: Boolean(payload.client.wispro_linked),
          wisproId: payload.client.wispro_id ?? null,
          saeLinked: Boolean(payload.client.sae_linked),
          saeAbonadoId: payload.client.sae_abonado_id ?? null,
          account: payload.client
            .account as NonNullable<AppChannelSession["client"]>["account"],
          plan: payload.client.plan ?? null,
          debt: payload.client.debt ?? null,
          hasDebt: Boolean(payload.client.has_debt),
          serviceSuspended: Boolean(payload.client.service_suspended),
          contractState: payload.client.contract_state ?? null,
          contractStateLabel: payload.client.contract_state_label ?? null,
          contractId: payload.client.contract_id ?? null,
          planName: payload.client.plan_name ?? null,
          pppProfile: payload.client.ppp_profile ?? null,
          calculatedAt: payload.client.calculated_at ?? null,
          fechaCorte: payload.client.fecha_corte ?? null,
          suscripcion: payload.client.suscripcion ?? null,
        }
      : null,
    technician: payload.technician
      ? {
          id: payload.technician.id,
          name: payload.technician.name,
          phone: payload.technician.phone,
          document: payload.technician.document,
          isSupervisor: Boolean(payload.technician.is_supervisor),
          appEnabled: payload.technician.app_enabled !== false,
        }
      : null,
    conversation: payload.conversation
      ? mapApiConversation(payload.conversation)
      : null,
    realtime: mapRealtime(payload.realtime),
  };
};

const requestMultipart = async (
  input: Parameters<typeof postMultipartFile>[0],
  timeoutMs = MULTIPART_REQUEST_TIMEOUT_MS,
): Promise<Awaited<ReturnType<typeof postMultipartFile>>> => {
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      const abortError = new Error("aborted");
      abortError.name = "AbortError";
      reject(abortError);
    }, timeoutMs);
  });

  try {
    return await Promise.race([postMultipartFile(input), timeoutPromise]);
  } catch (error) {
    return throwTransportError(error, {
      url: input.url,
      timedOut: timedOut || isAbortLike(error),
      label: "multipart",
    });
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
};

export class ApiClient {
  loginWithCedula = async (input: LoginWithCedulaApiInput) => {
    if (!hasChannelSecret()) {
      throw new ApiError(
        __DEV__
          ? "La app no está configurada. Reinicia Expo desde apps/mobile."
          : "No pudimos entrar. Inténtalo más tarde o comunícate con tu proveedor.",
        401,
        API_ERROR_CODES.APP_SECRET_MISSING,
      );
    }

    const response = await request(`${API_BASE_URL}/api/app/session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-app-secret": APP_CHANNEL_SECRET,
      },
      body: JSON.stringify({
        action: "login",
        cedula: input.cedula,
        password: input.password,
      }),
    });

    const payload = await handleResponse<SessionApiResponse>(response, {
      expireOnUnauthorized: false,
    });
    return toSession(payload);
  };

  refreshRealtime = async (): Promise<RefreshRealtimeResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(`${API_BASE_URL}/api/app/realtime-token`, {
      method: "GET",
      headers,
    });
    return handleResponse<RefreshRealtimeResponse>(response);
  };

  getMessages = async (afterId?: number): Promise<GetMessagesResponse> => {
    const headers = await authorizedHeaders();
    const query =
      afterId != null && afterId > 0
        ? `?after_id=${encodeURIComponent(String(afterId))}`
        : "";
    const response = await request(
      `${API_BASE_URL}/api/app/messages${query}`,
      {
        method: "GET",
        headers,
      },
      CHAT_READ_TIMEOUT_MS,
    );
    return handleResponse<GetMessagesResponse>(response);
  };

  sendText = async (
    content: string,
    clientMessageId: string,
  ): Promise<SendMessageResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/messages`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content,
          client_message_id: clientMessageId,
        }),
      },
      CHAT_TEXT_TIMEOUT_MS,
    );
    return handleResponse<SendMessageResponse>(response);
  };

  sendMedia = async (input: SendMediaInput): Promise<SendMessageResponse> => {
    const headers = await authorizedHeaders();
    const fields: Record<string, string> = {
      media_type: input.mediaType,
      client_message_id: input.clientMessageId,
    };
    const caption = input.caption?.trim();
    if (caption) {
      fields.caption = caption;
    }

    const upload = await requestMultipart({
      url: `${API_BASE_URL}/api/app/messages`,
      headers,
      uri: input.uri,
      fileName: input.fileName,
      mimeType: input.mimeType,
      fieldName: "file",
      fields,
    });
    return handleResponse<SendMessageResponse>(
      multipartResultToResponse(upload),
    );
  };

  getTickets = async (status?: string): Promise<GetTicketsResponse> => {
    const headers = await authorizedHeaders();
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const response = await request(`${API_BASE_URL}/api/app/tickets${query}`, {
      method: "GET",
      headers,
    });
    return handleResponse<GetTicketsResponse>(response);
  };

  getTicket = async (ticketId: string): Promise<GetTicketResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/tickets/${encodeURIComponent(ticketId)}`,
      {
        method: "GET",
        headers,
      },
    );
    return handleResponse<GetTicketResponse>(response);
  };

  registerDevice = async (
    input: RegisterDeviceInput,
  ): Promise<RegisterDeviceResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(`${API_BASE_URL}/api/app/devices`, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        push_token: input.pushToken,
        platform: input.platform,
      }),
    });
    return handleResponse<RegisterDeviceResponse>(response);
  };

  getMe = async (options?: { refresh?: boolean }): Promise<ApiMeResponse> => {
    const headers = await authorizedHeaders();
    const query = options?.refresh ? "?refresh=1" : "";
    const response = await request(`${API_BASE_URL}/api/app/me${query}`, {
      method: "GET",
      headers,
    });
    return handleResponse<ApiMeResponse>(response);
  };

  /** Bootstrap lean de Inicio (saldo + ticket activo + conexión). */
  getHome = async (): Promise<ApiHomeResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(`${API_BASE_URL}/api/app/home`, {
      method: "GET",
      headers,
    });
    return handleResponse<ApiHomeResponse>(response);
  };

  /**
   * Destino + monto + métodos para el wizard de pago.
   * Snapshot local; no bloquea en Wispro/SAE.
   */
  getPayBootstrap = async (): Promise<ApiPayBootstrapResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(`${API_BASE_URL}/api/app/pay-bootstrap`, {
      method: "GET",
      headers,
    });
    return handleResponse<ApiPayBootstrapResponse>(response);
  };

  getBilling = async (options?: {
    refresh?: boolean;
  }): Promise<ApiBillingResponse> => {
    const headers = await authorizedHeaders();
    const query = options?.refresh ? "?refresh=1" : "";
    const response = await request(`${API_BASE_URL}/api/app/billing${query}`, {
      method: "GET",
      headers,
    });
    return handleResponse<ApiBillingResponse>(response);
  };

  getContracts = async (): Promise<ApiContractsResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(`${API_BASE_URL}/api/app/contracts`, {
      method: "GET",
      headers,
    });
    return handleResponse<ApiContractsResponse>(response);
  };

  getPayments = async (): Promise<ApiPaymentsResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(`${API_BASE_URL}/api/app/payments`, {
      method: "GET",
      headers,
    });
    return handleResponse<ApiPaymentsResponse>(response);
  };

  /**
   * Perfil para la pantalla de acceso, antes de tener token.
   * El mismo `GET /api/app/organization`, con el secreto de canal.
   */
  getOrganizationPreview = async (): Promise<AppChannelOrganization> => {
    if (!hasChannelSecret()) {
      throw new ApiError(
        "No pudimos identificar al proveedor. Inténtalo más tarde.",
        401,
        API_ERROR_CODES.APP_SECRET_MISSING,
      );
    }
    const query = ORGANIZATION_SLUG
      ? `?slug=${encodeURIComponent(ORGANIZATION_SLUG)}`
      : "";
    const response = await request(
      `${API_BASE_URL}/api/app/organization${query}`,
      {
        method: "GET",
        headers: { "x-app-secret": APP_CHANNEL_SECRET },
      },
    );
    const payload = await handleResponse<{
      organization: ApiOrganizationPayload;
    }>(response, { expireOnUnauthorized: false });
    return toAppOrganization(payload.organization);
  };

  getOrganization = async (): Promise<AppChannelOrganization> => {
    const headers = await authorizedHeaders();
    const response = await request(`${API_BASE_URL}/api/app/organization`, {
      method: "GET",
      headers,
    });
    const payload = await handleResponse<{
      organization: ApiOrganizationPayload;
    }>(response);
    return toAppOrganization(payload.organization);
  };

  getPaymentInstructions = async (options?: {
    method?: string;
  }): Promise<ApiPaymentInstructionsResponse> => {
    const headers = await authorizedHeaders();
    const query =
      options?.method && options.method.trim()
        ? `?method=${encodeURIComponent(options.method.trim())}`
        : "";
    const response = await request(
      `${API_BASE_URL}/api/app/payment-instructions${query}`,
      {
        method: "GET",
        headers,
      },
    );
    return handleResponse<ApiPaymentInstructionsResponse>(response);
  };

  getTechnicianTickets = async (options?: {
    includeDone?: boolean;
  }): Promise<{ tickets: Record<string, unknown>[] }> => {
    const headers = await authorizedHeaders();
    const query = options?.includeDone ? "?include_done=1" : "";
    const response = await request(
      `${API_BASE_URL}/api/app/technician/tickets${query}`,
      { method: "GET", headers },
    );
    return handleResponse(response);
  };

  getTechnicianTicket = async (
    id: string,
  ): Promise<{ ticket: Record<string, unknown> }> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/technician/tickets/${encodeURIComponent(id)}`,
      { method: "GET", headers },
    );
    return handleResponse(response);
  };

  closeTechnicianTicket = async (
    id: string,
    observation: string,
  ): Promise<{ ticket: Record<string, unknown> }> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/technician/tickets/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "close", observation }),
      },
    );
    return handleResponse(response);
  };

  /**
   * Transcribe audio de cierre de visita (STT en servidor).
   * POST /api/app/technician/transcribe — multipart campo `file`, JWT app.
   * No cierra el ticket; solo devuelve `{ text }` para rellenar la observación.
   */
  transcribeTechnicianObservation = async (input: {
    uri: string;
    mimeType: string;
    fileName: string;
  }): Promise<{ text: string }> => {
    const headers = await authorizedHeaders();
    const upload = await requestMultipart({
      url: `${API_BASE_URL}/api/app/technician/transcribe`,
      headers,
      uri: input.uri,
      fileName: input.fileName || "recording.m4a",
      mimeType: input.mimeType || "audio/m4a",
      fieldName: "file",
    });
    return handleResponse<{ text: string }>(
      multipartResultToResponse(upload),
    );
  };

  getTechnicianMessages = async (
    afterId?: number,
  ): Promise<GetMessagesResponse> => {
    const headers = await authorizedHeaders();
    const query =
      afterId != null && afterId > 0
        ? `?after_id=${encodeURIComponent(String(afterId))}`
        : "";
    const response = await request(
      `${API_BASE_URL}/api/app/technician/messages${query}`,
      { method: "GET", headers },
      CHAT_READ_TIMEOUT_MS,
    );
    return handleResponse<GetMessagesResponse>(response);
  };

  sendTechnicianText = async (
    content: string,
    clientMessageId: string,
  ): Promise<SendMessageResponse> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/technician/messages`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content,
          client_message_id: clientMessageId,
        }),
      },
      CHAT_TEXT_TIMEOUT_MS,
    );
    return handleResponse<SendMessageResponse>(response);
  };

  getSupervisorTechnicians = async (): Promise<{
    technicians: {
      id: string;
      name: string;
      phone: string | null;
      document: string | null;
      is_supervisor: boolean;
    }[];
  }> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/supervisor/technicians`,
      { method: "GET", headers },
    );
    return handleResponse(response);
  };

  getSupervisorTickets = async (options?: {
    status?: string;
    technicianId?: string;
  }): Promise<{ tickets: Record<string, unknown>[]; total: number }> => {
    const headers = await authorizedHeaders();
    const params = new URLSearchParams();
    if (options?.status) params.set("status", options.status);
    if (options?.technicianId) {
      params.set("technician_id", options.technicianId);
    }
    const query = params.toString() ? `?${params.toString()}` : "";
    const response = await request(
      `${API_BASE_URL}/api/app/supervisor/tickets${query}`,
      { method: "GET", headers },
      10_000,
    );
    return handleResponse(response);
  };

  getSupervisorMetrics = async (
    range: "today" | "7d" | "30d" = "7d",
  ): Promise<{
    range: string;
    metrics: {
      technician_id: string;
      name: string;
      assigned: number;
      pending: number;
      closed: number;
      close_rate_pct: number;
      avg_close_hours: number | null;
    }[];
  }> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/supervisor/metrics?range=${encodeURIComponent(range)}`,
      { method: "GET", headers },
      10_000,
    );
    return handleResponse(response);
  };

  getSupervisorIncidents = async (options?: {
    board?: number;
    port?: number;
    status?: string;
  }): Promise<PonIncidentsResponse> => {
    const headers = await authorizedHeaders();
    const params = new URLSearchParams();
    if (options?.board != null) {
      params.set("board", String(options.board));
    }
    if (options?.port != null) {
      params.set("port", String(options.port));
    }
    if (options?.status && options.status !== "all") {
      params.set("status", options.status);
    }
    const query = params.toString() ? `?${params.toString()}` : "";
    const response = await request(
      `${API_BASE_URL}/api/app/supervisor/incidents${query}`,
      { method: "GET", headers },
      8_000,
    );
    return handleResponse<PonIncidentsResponse>(response);
  };

  postSupervisorIncidentAction = async (
    body: PonIncidentAction,
  ): Promise<{ success: boolean; [key: string]: unknown }> => {
    const headers = await authorizedHeaders();
    const response = await request(
      `${API_BASE_URL}/api/app/supervisor/incidents`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
    return handleResponse<{ success: boolean; [key: string]: unknown }>(
      response,
    );
  };
}

export const apiClient = new ApiClient();
