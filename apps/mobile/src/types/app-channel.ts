import type { MessageMediaType, MessageSenderType } from "@/types/domain";

export type AppConversationStatus = "abierto" | "proceso" | "resuelto";

/** Organización principal de una franquicia. */
export type AppChannelParentOrganization = {
  id: string;
  name: string;
  logoUrl: string | null;
};

export type AppChannelOrganization = {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  /** Logo subido en el CRM (`organizations.logo_url`). */
  logoUrl: string | null;
  /** IANA, por ejemplo America/Caracas. */
  timezone: string;
  /** Moneda de facturación, 3 letras. */
  currency: string;
  /**
   * Organización principal. Nulo si esta sesión ya es la principal
   * (`organizations.parent_organization_id`).
   */
  parent: AppChannelParentOrganization | null;
};

export type ClientAccountStatusApi =
  | "Al día"
  | "Con deuda"
  | "Suspendido"
  | "Prospecto";

/** Proveedor de facturación normalizado por Innover-Flow. No mostrar en UI. */
export type BillingSystemApi = "wispro" | "sae" | null;

export type AppChannelClient = {
  id: number;
  name: string;
  phone: string | null;
  cedula?: string | null;
  appEnabled?: boolean;
  zone?: string | null;
  /** Vínculo a Wispro o SAE. Usar este flag para “cuenta no vinculada”. */
  serviceLinked?: boolean;
  billingSystem?: BillingSystemApi;
  wisproLinked?: boolean;
  wisproId?: string | null;
  saeLinked?: boolean;
  saeAbonadoId?: string | null;
  account?: ClientAccountStatusApi | null;
  plan?: string | null;
  debt?: number | null;
  hasDebt?: boolean;
  serviceSuspended?: boolean;
  contractState?: string | null;
  contractStateLabel?: string | null;
  contractId?: string | null;
  planName?: string | null;
  pppProfile?: string | null;
  calculatedAt?: string | null;
  /** Corte de ciclo (SAE). Mostrar como “Fecha de corte” sin nombrar proveedor. */
  fechaCorte?: string | null;
  /** Monto de suscripción (SAE). Mostrar como “Suscripción”. */
  suscripcion?: string | null;
};

export type AppChannelConversation = {
  id: number;
  status: AppConversationStatus | string;
  humanMode: boolean;
};

/** JWT de Supabase Realtime (~1 h). Distinto del Bearer HMAC de 30 días. */
export type AppRealtimeSession = {
  url: string;
  anonKey: string;
  accessToken: string;
  expiresAt: number;
  conversationId: number;
};

export type AppChannelRole = "customer" | "technician" | "supervisor";

export type AppChannelTechnician = {
  id: string;
  name: string;
  phone: string | null;
  document: string | null;
  isSupervisor: boolean;
  appEnabled: boolean;
};

export type AppChannelSession = {
  token: string;
  role: AppChannelRole;
  organization: AppChannelOrganization;
  client: AppChannelClient | null;
  technician: AppChannelTechnician | null;
  conversation: AppChannelConversation | null;
  realtime: AppRealtimeSession | null;
};

export type CreateSessionInput = {
  organizationSlug: string;
  phone: string;
  name?: string;
};

export type LoginWithCedulaApiInput = {
  cedula: string;
  password: string;
};

/** Cuerpo de error de `/api/app/*`. `error` es copy de usuario; `code` es la causa. */
export type ApiErrorBody = {
  error: string;
  code: string;
};

export type ApiErrorCode =
  | "CEDULA_REQUIRED"
  | "PASSWORD_REQUIRED"
  | "CEDULA_INVALID"
  | "CLIENT_NOT_FOUND"
  | "WRONG_PASSWORD"
  | "APP_DISABLED"
  | "ORGANIZATION_INACTIVE"
  | "SESSION_EXPIRED"
  | "INVALID_SECRET"
  | "INVALID_JSON"
  | "VALIDATION_ERROR"
  | "MESSAGE_EMPTY"
  | "MESSAGE_TOO_LONG"
  | "MEDIA_UPLOAD_FAILED"
  | "MESSAGE_SEND_FAILED"
  | "MESSAGE_LOAD_FAILED"
  | "TICKET_NOT_FOUND"
  | "TICKETS_LOAD_FAILED"
  | "DEVICE_REGISTER_FAILED"
  | "SERVICE_UNAVAILABLE"
  | "DUPLICATE_CLIENT"
  | "SESSION_FAILED";

export type ApiRealtimePayload = {
  url: string;
  anon_key: string;
  access_token: string;
  expires_at: number;
  conversation_id: number;
};

export type ApiMessageType = "in" | "out" | "note";

export type ApiMessage = {
  id: number;
  conversation_id: number;
  type: ApiMessageType;
  content: string;
  sender_type: MessageSenderType;
  sent_by: string | null;
  status: string;
  created_at: string;
  /** Idempotencia app↔CRM. */
  client_message_id?: string | null;
  media_url: string | null;
  media_type: MessageMediaType | null;
  mime_type: string | null;
  caption: string | null;
  metadata: Record<string, unknown> | null;
  latitude: number | null;
  longitude: number | null;
  location_name: string | null;
  location_address: string | null;
};

export type ApiConversation = {
  id: number;
  status: string;
  human_mode: boolean;
};

export type RefreshRealtimeResponse = {
  realtime: ApiRealtimePayload | null;
  conversation: ApiConversation;
};

export type GetMessagesResponse = {
  conversation: ApiConversation;
  messages: ApiMessage[];
  /** Presente en GET /technician/messages (y a veces en customer). */
  realtime?: ApiRealtimePayload | null;
};

export type SendMessageResponse = {
  success: true;
  /** true si el CRM ya tenía este `client_message_id` (reintento idempotente). */
  duplicate?: boolean;
  message: ApiMessage;
};

export type RegisterDeviceInput = {
  pushToken: string;
  platform: "android" | "ios" | "web";
};

export type RegisterDeviceResponse = {
  success: true;
  device: { id: string; platform: "android" | "ios" | "web" };
};

export type SendMediaInput = {
  uri: string;
  mediaType: Exclude<MessageMediaType, "location">;
  mimeType: string;
  fileName: string;
  clientMessageId: string;
  caption?: string;
  content?: string;
};

export type ChatSnapshot = {
  conversation: AppChannelConversation;
  messages: import("@/types/domain").AppMessage[];
};

export type ApiTicketTechnician = {
  name: string | null;
  phone: string | null;
};

/** Etapas del stepper de visita técnica (home / detalle). */
export type ApiTicketStageKey =
  | "reported"
  | "assigned"
  | "scheduled"
  | "visit"
  | "done";

export type ApiTicketStage = {
  key: ApiTicketStageKey | string;
  label: string;
  reached: boolean;
  current: boolean;
};

export type ApiTicket = {
  id: string;
  public_id: number | null;
  status: import("@/types/domain").CasoStatus | string;
  status_label?: string;
  priority: import("@/types/domain").CasoPriority | string;
  priority_label?: string;
  kind?: string | null;
  kind_label?: string | null;
  title: string;
  cause: string | null;
  description?: string | null;
  technician?: ApiTicketTechnician | null;
  maps_url: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  window_start: string | null;
  window_end: string | null;
  window_label?: string | null;
  closed_at: string | null;
  resolution: string | null;
  created_at?: string;
  updated_at?: string;
  stage?: ApiTicketStageKey | string | null;
  stage_label?: string | null;
  stage_index?: number | null;
  stage_total?: number | null;
  stages?: ApiTicketStage[] | null;
  technician_name?: string | null;
  cta_label?: string | null;
};

/** Card lean de `GET /api/app/home` → `active_ticket`. */
export type ApiHomeTicket = {
  id: string;
  public_id: number | null;
  title: string;
  status: import("@/types/domain").CasoStatus | string;
  status_label?: string;
  priority: import("@/types/domain").CasoPriority | string;
  priority_label?: string;
  kind?: string | null;
  kind_label?: string | null;
  stage: ApiTicketStageKey | string;
  stage_label: string;
  stage_index: number;
  stage_total: number;
  stages: ApiTicketStage[];
  window_start: string | null;
  window_end: string | null;
  window_label: string | null;
  technician_name: string | null;
  cta_label: string;
  created_at?: string;
  updated_at?: string;
};

/** Resumen de billing embebido en home / pay-bootstrap (sin facturas). */
export type ApiBillingSummary = {
  account_status: ClientAccountStatusApi;
  service_suspended: boolean;
  has_debt: boolean;
  debt: number | null;
  debt_usd_formatted: string | null;
  debt_bs_formatted: string | null;
  bcv_rate_display: string | null;
  contract_state?: string | null;
  contract_state_label?: string | null;
  contract_id?: string | null;
  plan_name?: string | null;
  zone?: string | null;
  wispro_linked?: boolean;
  sae_linked?: boolean;
  service_linked?: boolean;
  billing_system?: BillingSystemApi;
  fecha_corte?: string | null;
  suscripcion?: string | null;
  office_closed: boolean;
  next_open_label?: string | null;
  period_label?: string | null;
  due_hint?: string | null;
};

export type ApiHomeConnection = {
  status: "active" | "suspended" | string;
  label: string;
};

/** Bootstrap de inicio: `GET /api/app/home`. */
export type ApiHomeResponse = {
  client: ApiAppClient;
  billing_stale: boolean;
  billing: ApiBillingSummary;
  active_ticket: ApiHomeTicket | null;
  connection: ApiHomeConnection;
};

/** Wizard de pago: `GET /api/app/pay-bootstrap`. */
export type ApiPayBootstrapResponse = {
  billing_stale: boolean;
  debt: number | null;
  debt_usd_formatted: string | null;
  debt_bs_formatted: string | null;
  bcv_rate_display: string | null;
  has_debt: boolean;
  account_status: ClientAccountStatusApi;
  office_closed: boolean;
  next_open_label: string | null;
  due_hint: string | null;
  methods: ApiPaymentInstructionMethod[];
};

export type GetTicketsResponse = {
  tickets: ApiTicket[];
};

export type GetTicketResponse = {
  ticket: ApiTicket;
};

export type ApiAppClient = {
  id: number;
  name: string;
  phone: string | null;
  cedula: string | null;
  app_enabled: boolean;
  zone: string | null;
  service_linked?: boolean;
  billing_system?: BillingSystemApi;
  wispro_linked: boolean;
  wispro_id: string | null;
  sae_linked?: boolean;
  sae_abonado_id?: string | null;
  account: ClientAccountStatusApi;
  plan: string | null;
  debt: number | null;
  has_debt: boolean;
  service_suspended: boolean;
  contract_state: string | null;
  contract_state_label: string | null;
  contract_id: string | null;
  plan_name: string | null;
  ppp_profile: string | null;
  calculated_at: string | null;
  fecha_corte?: string | null;
  suscripcion?: string | null;
};

export type ApiPendingInvoice = {
  id: string;
  invoice_number: string | null;
  state: string | null;
  balance_usd_formatted: string;
  amount_usd_formatted: string;
  first_due_date: string | null;
  period_to: string | null;
  concept: string | null;
};

export type ApiBillingResponse = {
  client: ApiAppClient;
  account_status: ClientAccountStatusApi;
  service_suspended: boolean;
  has_debt: boolean;
  debt: number | null;
  debt_usd_formatted: string | null;
  debt_bs_formatted: string | null;
  bcv_rate_display: string | null;
  contract_state: string | null;
  contract_state_label: string | null;
  contract_id: string | null;
  plan_name: string | null;
  ppp_profile: string | null;
  zone: string | null;
  service_linked?: boolean;
  billing_system?: BillingSystemApi;
  wispro_linked: boolean;
  sae_linked?: boolean;
  fecha_corte?: string | null;
  suscripcion?: string | null;
  billing_stale: boolean;
  office_closed: boolean;
  next_open_label: string | null;
  period_label: string | null;
  due_hint: string | null;
  pending_invoices: ApiPendingInvoice[];
};

export type ApiMeResponse = {
  client: ApiAppClient;
  billing_stale: boolean;
  billing: {
    account_status: ClientAccountStatusApi;
    service_suspended: boolean;
    has_debt: boolean;
    debt: number | null;
    debt_usd_formatted: string | null;
    debt_bs_formatted: string | null;
    bcv_rate_display: string | null;
    contract_state: string | null;
    contract_state_label: string | null;
    plan_name: string | null;
    zone: string | null;
    service_linked?: boolean;
    billing_system?: BillingSystemApi;
    wispro_linked: boolean;
    sae_linked?: boolean;
    fecha_corte?: string | null;
    suscripcion?: string | null;
    office_closed: boolean;
    next_open_label: string | null;
    period_label: string | null;
    due_hint: string | null;
  };
};

export type ApiContract = {
  id: string;
  state: string | null;
  state_label: string | null;
  plan_name: string | null;
  ppp_profile: string | null;
  plan_label: string | null;
  pppoe_username: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_primary: boolean;
};

export type ApiContractsResponse = {
  service_linked?: boolean;
  billing_system?: BillingSystemApi;
  wispro_linked: boolean;
  sae_linked?: boolean;
  holder_name: string | null;
  cedula: string | null;
  cedula_display: string | null;
  zone: string | null;
  account_status: ClientAccountStatusApi;
  /** Plan resuelto del cliente (PPP / plan) cuando el contrato no trae nombre. */
  plan?: string | null;
  primary: ApiContract | null;
  contracts: ApiContract[];
};

export type ApiPayment = {
  id: string;
  status: string;
  amount_formatted: string | null;
  bank: string | null;
  payment_date: string | null;
  transaction_code: string | null;
  created_at: string | null;
  receipt_media_url: string | null;
};

export type ApiPaymentsResponse = {
  payments: ApiPayment[];
};

/** Claves de cobro del CRM (manual + uso SAE). */
export type ApiPaymentMethodKey =
  | "pago_movil"
  | "transferencia"
  | "zelle"
  | "binance"
  | "paypal";

/**
 * Instrucción de pago del endpoint `/api/app/payment-instructions`.
 * Manual: `id` = method_key. SAE: `id` = `sae:<id_cuba>` + `method_key` + `source: "sae"`.
 */
export type ApiPaymentInstructionMethod = {
  id: string;
  method_key?: ApiPaymentMethodKey | null;
  title: string;
  description: string | null;
  bank_name: string | null;
  currency: "VES" | "USD";
  source?: "manual" | "sae" | null;
  fields: { label: string; value: string }[];
  updated_at: string | null;
};

export type ApiPaymentInstructionsResponse = {
  methods: ApiPaymentInstructionMethod[];
};
