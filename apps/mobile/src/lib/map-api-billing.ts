import type {
  ApiAppClient,
  ApiBillingResponse,
  ApiContractsResponse,
  ApiPayment,
  ApiPendingInvoice,
  AppChannelClient,
  AppChannelSession,
  BillingSystemApi,
} from "@/types/app-channel";
import type {
  AccountQuote,
  AppPaymentRecord,
  AppPendingInvoice,
  BillingSystem,
  ClientAccountStatus,
  ContractSnapshot,
} from "@/types/domain";

const ACCOUNT_STATUSES = new Set<ClientAccountStatus>([
  "Al día",
  "Con deuda",
  "Suspendido",
  "Prospecto",
]);

export const mapAccountStatus = (
  value: string | null | undefined,
): ClientAccountStatus => {
  if (value && ACCOUNT_STATUSES.has(value as ClientAccountStatus)) {
    return value as ClientAccountStatus;
  }
  return "Prospecto";
};

export const mapBillingSystem = (
  value: BillingSystemApi | string | null | undefined,
): BillingSystem => {
  if (value === "wispro" || value === "sae") {
    return value;
  }
  return null;
};

/**
 * Compat con backends viejos que no mandan `service_linked`:
 * service_linked = wispro_linked || sae_linked || wispro_id || sae_abonado_id.
 */
export const resolveServiceLinked = (input: {
  service_linked?: boolean | null;
  wispro_linked?: boolean | null;
  sae_linked?: boolean | null;
  wispro_id?: string | null;
  sae_abonado_id?: string | null;
}): boolean => {
  if (typeof input.service_linked === "boolean") {
    return input.service_linked;
  }
  return Boolean(
    input.wispro_linked ||
      input.sae_linked ||
      input.wispro_id ||
      input.sae_abonado_id,
  );
};

export const mapApiAppClient = (client: ApiAppClient): AppChannelClient => {
  const wisproLinked = Boolean(client.wispro_linked);
  const saeLinked = Boolean(client.sae_linked);
  return {
    id: client.id,
    name: client.name,
    phone: client.phone,
    cedula: client.cedula ?? undefined,
    appEnabled: client.app_enabled,
    zone: client.zone,
    serviceLinked: resolveServiceLinked(client),
    billingSystem: mapBillingSystem(client.billing_system),
    wisproLinked,
    wisproId: client.wispro_id,
    saeLinked,
    saeAbonadoId: client.sae_abonado_id ?? null,
    account: client.account,
    plan: client.plan,
    debt: client.debt,
    hasDebt: client.has_debt,
    serviceSuspended: client.service_suspended,
    contractState: client.contract_state,
    contractStateLabel: client.contract_state_label,
    contractId: client.contract_id,
    planName: client.plan_name,
    pppProfile: client.ppp_profile,
    calculatedAt: client.calculated_at,
    fechaCorte: client.fecha_corte ?? null,
    suscripcion: client.suscripcion ?? null,
  };
};

export const mapApiPendingInvoice = (
  invoice: ApiPendingInvoice,
): AppPendingInvoice => ({
  id: invoice.id,
  invoiceNumber: invoice.invoice_number,
  state: invoice.state,
  balanceUsdFormatted: invoice.balance_usd_formatted,
  amountUsdFormatted: invoice.amount_usd_formatted,
  firstDueDate: invoice.first_due_date,
  periodTo: invoice.period_to,
  concept: invoice.concept,
});

export const mapApiBilling = (payload: ApiBillingResponse): AccountQuote => ({
  accountStatus: mapAccountStatus(payload.account_status),
  serviceSuspended: Boolean(payload.service_suspended),
  hasDebt: Boolean(payload.has_debt),
  debtUsdFormatted: payload.debt_usd_formatted,
  debtBsFormatted: payload.debt_bs_formatted,
  bcvRateDisplay: payload.bcv_rate_display,
  officeClosed: Boolean(payload.office_closed),
  nextOpenLabel: payload.next_open_label,
  planName: payload.plan_name,
  zone: payload.zone,
  periodLabel: payload.period_label,
  dueHint: payload.due_hint,
  serviceLinked: resolveServiceLinked({
    service_linked: payload.service_linked,
    wispro_linked: payload.wispro_linked,
    sae_linked: payload.sae_linked,
    wispro_id: payload.client?.wispro_id,
    sae_abonado_id: payload.client?.sae_abonado_id,
  }),
  billingSystem: mapBillingSystem(
    payload.billing_system ?? payload.client?.billing_system,
  ),
  fechaCorte: payload.fecha_corte ?? payload.client?.fecha_corte ?? null,
  suscripcion: payload.suscripcion ?? payload.client?.suscripcion ?? null,
  billingStale: Boolean(payload.billing_stale),
  contractState: payload.contract_state,
  contractStateLabel: payload.contract_state_label,
  contractId: payload.contract_id,
  pendingInvoices: (payload.pending_invoices || []).map(mapApiPendingInvoice),
});

export const initialQuoteFromClientSession = (
  client: AppChannelSession["client"] | null | undefined,
): AccountQuote | undefined => {
  if (!client) {
    return undefined;
  }

  const debtUsdFormatted =
    typeof client.debt === "number" && client.debt > 0
      ? `$${client.debt.toFixed(2).replace(".", ",")}`
      : client.hasDebt
        ? "—"
        : "$0,00";

  return {
    accountStatus: mapAccountStatus(client.account),
    serviceSuspended: Boolean(client.serviceSuspended),
    hasDebt: Boolean(client.hasDebt),
    debtUsdFormatted,
    debtBsFormatted: null,
    bcvRateDisplay: null,
    officeClosed: false,
    nextOpenLabel: null,
    planName: client.planName ?? client.plan ?? null,
    zone: client.zone ?? null,
    periodLabel: null,
    dueHint: null,
    pendingInvoices: [],
    serviceLinked: resolveServiceLinked({
      service_linked: client.serviceLinked,
      wispro_linked: client.wisproLinked,
      sae_linked: client.saeLinked,
      wispro_id: client.wisproId,
      sae_abonado_id: client.saeAbonadoId,
    }),
    billingSystem: mapBillingSystem(client.billingSystem),
    fechaCorte: client.fechaCorte ?? null,
    suscripcion: client.suscripcion ?? null,
    contractState: client.contractState ?? null,
    contractStateLabel: client.contractStateLabel ?? null,
    contractId: client.contractId ?? null,
    billingStale: false,
  };
};

/** Semilla de Contrato desde la sesión para no bloquear la UI en el primer GET. */
export const initialContractFromClientSession = (
  client: AppChannelSession["client"] | null | undefined,
): ContractSnapshot | undefined => {
  if (!client) {
    return undefined;
  }

  return {
    holderName: client.name ?? null,
    cedula: client.cedula ?? null,
    cedulaDisplay: client.cedula ?? null,
    planName: client.planName ?? client.plan ?? null,
    zone: client.zone ?? null,
    contractState: client.contractState ?? null,
    contractStateLabel: client.contractStateLabel ?? null,
    contractId: client.contractId ?? null,
    accountStatus: mapAccountStatus(client.account),
    serviceLinked: resolveServiceLinked({
      service_linked: client.serviceLinked,
      wispro_linked: client.wisproLinked,
      sae_linked: client.saeLinked,
      wispro_id: client.wisproId,
      sae_abonado_id: client.saeAbonadoId,
    }),
    billingSystem: mapBillingSystem(client.billingSystem),
    pppoeUsername: null,
    ipAddress: null,
  };
};

export const mapApiContracts = (
  payload: ApiContractsResponse,
): ContractSnapshot => {
  const primary = payload.primary;
  const planName =
    primary?.plan_label ||
    primary?.ppp_profile ||
    primary?.plan_name ||
    payload.plan ||
    null;
  return {
    holderName: payload.holder_name,
    cedula: payload.cedula,
    cedulaDisplay: payload.cedula_display,
    planName,
    zone: payload.zone,
    contractState: primary?.state ?? null,
    contractStateLabel: primary?.state_label ?? null,
    contractId: primary?.id ?? null,
    accountStatus: mapAccountStatus(payload.account_status),
    serviceLinked: resolveServiceLinked({
      service_linked: payload.service_linked,
      wispro_linked: payload.wispro_linked,
      sae_linked: payload.sae_linked,
    }),
    billingSystem: mapBillingSystem(payload.billing_system),
    pppoeUsername: primary?.pppoe_username ?? null,
    ipAddress: null,
  };
};

export const mapApiPayment = (payment: ApiPayment): AppPaymentRecord => ({
  id: payment.id,
  status: payment.status,
  amountFormatted: payment.amount_formatted,
  bank: payment.bank,
  paymentDate: payment.payment_date,
  transactionCode: payment.transaction_code,
  createdAt: payment.created_at,
  receiptMediaUrl: payment.receipt_media_url,
});
