export type AppRole = "customer" | "technician" | "supervisor";

export type ClientAccountStatus =
  | "Al día"
  | "Con deuda"
  | "Suspendido"
  | "Prospecto";

/** Proveedor de facturación. Solo para lógica interna; no mostrar en UI. */
export type BillingSystem = "wispro" | "sae" | null;

export type ConversationStatus = "abierto" | "proceso" | "resuelto";

export type MessageType = "in" | "out" | "note";

export type MessageSenderType = "client" | "agent" | "bot" | "technician";

export type MessageMediaType =
  | "audio"
  | "image"
  | "video"
  | "document"
  | "location";

export type ConversationChannel = "app";

export type ConversationActorType = "customer" | "technician";

export type CasoStatus = "open" | "scheduled" | "done" | "cancelled";

export type CasoPriority = "low" | "medium" | "high" | "urgent";

export type PaymentStatus =
  | "RECIBIDO"
  | "EN_PROCESO"
  | "APROBADO"
  | "RECHAZADO"
  | "DUPLICADO"
  | "ERROR";

export type AppProfile = {
  userId: string;
  role: AppRole;
  displayName: string;
  clientId: number | null;
  technicianId: string | null;
  supervisorId: string | null;
  loginCedula: string | null;
};

export type AccountQuote = {
  accountStatus: ClientAccountStatus;
  serviceSuspended: boolean;
  hasDebt: boolean;
  debtUsdFormatted: string | null;
  debtBsFormatted: string | null;
  bcvRateDisplay: string | null;
  officeClosed: boolean;
  nextOpenLabel: string | null;
  planName: string | null;
  zone: string | null;
  periodLabel: string | null;
  dueHint: string | null;
  /** true si hay vínculo a Wispro o SAE. */
  serviceLinked: boolean;
  billingSystem: BillingSystem;
  /** Corte de ciclo cuando aplica; mostrar sin nombrar proveedor. */
  fechaCorte: string | null;
  /** Monto de suscripción cuando aplica. */
  suscripcion: string | null;
  billingStale: boolean;
  contractState: string | null;
  contractStateLabel: string | null;
  contractId: string | null;
  pendingInvoices: AppPendingInvoice[];
};

export type AppPendingInvoice = {
  id: string;
  invoiceNumber: string | null;
  state: string | null;
  balanceUsdFormatted: string;
  amountUsdFormatted: string;
  firstDueDate: string | null;
  periodTo: string | null;
  concept: string | null;
};

export type AppPaymentRecord = {
  id: string;
  status: PaymentStatus | string;
  amountFormatted: string | null;
  bank: string | null;
  paymentDate: string | null;
  transactionCode: string | null;
  createdAt: string | null;
  receiptMediaUrl: string | null;
};

/** Claves de método publicadas por el CRM (`organization_payment_methods` / SAE). */
export type PaymentMethodId =
  | "pago_movil"
  | "transferencia"
  | "zelle"
  | "binance"
  | "paypal";

export type PaymentMethodSource = "manual" | "sae";

export type PaymentCopyField = {
  label: string;
  value: string;
};

/** Opción de lista: una fila por método manual o por cuenta SAE publicada. */
export type PaymentMethodOption = {
  /** Clave estable: `method_key` (manual) o `sae:<id_cuba>`. */
  optionId: string;
  methodKey: PaymentMethodId;
  title: string;
  description: string | null;
  source: PaymentMethodSource;
};

export type PaymentInstructions = {
  optionId: string;
  methodKey: PaymentMethodId;
  methodTitle: string;
  bankName: string;
  /** Monto principal (Bs en métodos locales; USD en Zelle/Binance/PayPal). */
  confirmAmountLabel: string;
  /** USD de apoyo cuando el principal es Bs; null si no aplica. */
  confirmAmountSecondary: string | null;
  amountLine: string;
  fields: PaymentCopyField[];
  updatedAtLabel: string;
};

export type ContractSnapshot = {
  holderName: string | null;
  cedula: string | null;
  cedulaDisplay: string | null;
  planName: string | null;
  zone: string | null;
  contractState: string | null;
  contractStateLabel: string | null;
  contractId: string | null;
  accountStatus: ClientAccountStatus;
  serviceLinked: boolean;
  billingSystem: BillingSystem;
  pppoeUsername: string | null;
  ipAddress: string | null;
};

export type AppMessage = {
  id: number;
  conversationId: number;
  type: Exclude<MessageType, "note">;
  content: string;
  senderType: MessageSenderType;
  sentBy: string | null;
  status: "pending" | "sent" | "delivered" | "read" | "failed";
  createdAt: string;
  /** Idempotencia app↔CRM (`client_message_id`). */
  clientMessageId?: string | null;
  mediaType?: MessageMediaType | null;
  mediaUrl?: string | null;
  mimeType?: string | null;
  caption?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
  locationAddress?: string | null;
};

export type OutboundClientDraft = {
  content: string;
  /** Obligatorio en cada POST; Reenviar reutiliza el mismo. */
  clientMessageId: string;
  mediaType?: MessageMediaType | null;
  mediaUrl?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  caption?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
};

export type TicketStageKey =
  | "reported"
  | "assigned"
  | "scheduled"
  | "visit"
  | "done";

export type TicketStage = {
  key: TicketStageKey | string;
  label: string;
  reached: boolean;
  current: boolean;
};

export type AppCaso = {
  id: string;
  wisproIssueId: string | null;
  wisproPublicId: number | null;
  title: string;
  cause: string | null;
  status: CasoStatus;
  priority: CasoPriority;
  clientName: string | null;
  clientPhone: string | null;
  mapsUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  addressText: string | null;
  windowStart: string | null;
  windowEnd: string | null;
  windowLabel?: string | null;
  facadeMediaUrl: string | null;
  resolutionObservation: string | null;
  employeeId: string | null;
  employeeName: string | null;
  closedAt: string | null;
  technicianPhone?: string | null;
  description?: string | null;
  kindLabel?: string | null;
  statusLabel?: string | null;
  priorityLabel?: string | null;
  stage?: TicketStageKey | string | null;
  stageLabel?: string | null;
  stageIndex?: number | null;
  stageTotal?: number | null;
  stages?: TicketStage[] | null;
  ctaLabel?: string | null;
};

export type HomeConnection = {
  status: "active" | "suspended" | string;
  label: string;
};

export type HomeBootstrap = {
  quote: AccountQuote;
  activeTicket: AppCaso | null;
  connection: HomeConnection;
};

export type PayBootstrap = {
  quote: AccountQuote;
  methods: PaymentMethodOption[];
  /** Métodos crudos para armar instrucciones sin un segundo GET. */
  instructionMethods: import("@/types/app-channel").ApiPaymentInstructionMethod[];
};

export type TeamTicketFilter = "pending" | "done" | "today";

export type TechnicianDirectoryEntry = {
  id: string;
  name: string;
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type AppDevicePlatform = "android" | "ios" | "web";

export type AppDevice = {
  id: string;
  platform: AppDevicePlatform;
  label: string;
  lastSeenAt: string;
  isCurrent: boolean;
};

export type ServiceNoticeKind =
  | "fiber_cut"
  | "power_warning"
  | "zone_work"
  | "service_restored";

export type ServiceNoticeSeverity = "critical" | "warning" | "info" | "success";

export type ServiceNoticeCtaAction = "chat" | "ticket" | "chat-confirm";

export type ServiceNotice = {
  id: string;
  kind: ServiceNoticeKind;
  severity: ServiceNoticeSeverity;
  title: string;
  body: string;
  createdAt: string;
  cta?: {
    label: string;
    action: ServiceNoticeCtaAction;
  };
};

export type PonIncidentType =
  | "massive_outage"
  | "altered_power"
  | "mixed"
  | "resolved"
  | "LOS"
  | "Potencia alterada"
  | "Power fail"
  | "Offline"
  | string;

export type PonIncidentStatus = "active" | "resolved" | string;

export type PonIncident = {
  id: string;
  board: number;
  port: number;
  incidentType: PonIncidentType;
  affectedCount: number;
  losCount: number;
  alteredCount: number;
  status: PonIncidentStatus;
  firstDetectedAt: string;
  lastAlertSentAt?: string | null;
  acknowledgedAt: string | null;
  durationText: string;
  clientsCount: number;
};

export type PonIncidentMetrics = {
  totalOnus: number;
  totalOnline: number;
  totalLos: number;
  totalAlteredPower: number;
  totalPowerFail: number;
  totalOffline: number;
  totalPortsInAlert: number;
};

export type PonPortSummary = {
  board: number;
  port: number;
  total: number;
  online: number;
  affected: number;
  healthRatio: number;
  hasActiveAlert: boolean;
};

export type PonDisconnectedClient = {
  id: number;
  clientId: number;
  name: string;
  phone: string | null;
  cedula: string | null;
  zone: string | null;
  board: number;
  port: number;
  sn: string;
  onuExternalId: string;
  status: string;
  rxSignal: number | null;
  incidentType: "LOS" | "Potencia alterada" | "Power fail" | "Offline";
  startedAt: string;
  durationMs?: number;
  durationText: string;
};

export type PonIncidentsResponse = {
  metrics: PonIncidentMetrics;
  incidents: PonIncident[];
  portsSummary: PonPortSummary[];
  disconnectedClients: PonDisconnectedClient[];
};

export type PonIncidentAction =
  | { action: "acknowledge"; incidentId: string }
  | { action: "resolve"; board: number; port: number }
  | { action: "simulate_push"; board?: number; port?: number };

