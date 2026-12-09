import { fetchAccountQuote } from "@/features/customer/account-quote-gateway";
import { apiClient } from "@/lib/api-client";
import type { ApiPaymentInstructionMethod } from "@/types/app-channel";
import type {
  AccountQuote,
  PaymentInstructions,
  PaymentMethodId,
  PaymentMethodOption,
  PaymentMethodSource,
} from "@/types/domain";

const isPaymentMethodId = (value: string): value is PaymentMethodId =>
  value === "pago_movil" ||
  value === "transferencia" ||
  value === "zelle" ||
  value === "binance" ||
  value === "paypal";

const isUsdMethod = (methodKey: PaymentMethodId, currency: string | null) =>
  currency === "USD" ||
  methodKey === "zelle" ||
  methodKey === "binance" ||
  methodKey === "paypal";

export const hasPendingDebt = (quote: AccountQuote) =>
  quote.hasDebt ||
  quote.accountStatus === "Con deuda" ||
  quote.accountStatus === "Suspendido";

export const paymentStatusLabel = (quote: AccountQuote) => {
  if (quote.accountStatus === "Suspendido") {
    return "Vencida";
  }
  if (quote.accountStatus === "Con deuda" || quote.hasDebt) {
    return "Por pagar";
  }
  return "Al día";
};

export const amountLineForMethod = (
  quote: AccountQuote,
  methodKey: PaymentMethodId,
  currency: string | null,
) => {
  const usd = quote.debtUsdFormatted?.trim() || null;
  if (isUsdMethod(methodKey, currency)) {
    return usd ?? "—";
  }
  const bs = quote.debtBsFormatted?.trim() || null;
  if (bs && usd) {
    return `${bs} / ${usd}`;
  }
  return bs ?? usd ?? "—";
};

export const confirmAmountForMethod = (
  quote: AccountQuote,
  methodKey: PaymentMethodId,
  currency: string | null,
) => {
  if (isUsdMethod(methodKey, currency)) {
    return quote.debtUsdFormatted?.trim() || "—";
  }
  return (
    quote.debtBsFormatted?.trim() ||
    quote.debtUsdFormatted?.trim() ||
    "—"
  );
};

/** USD de apoyo cuando el monto principal del paso 2 es Bs. */
export const confirmAmountSecondaryForMethod = (
  quote: AccountQuote,
  methodKey: PaymentMethodId,
  currency: string | null,
): string | null => {
  if (isUsdMethod(methodKey, currency)) {
    return null;
  }
  const bs = quote.debtBsFormatted?.trim() || null;
  const usd = quote.debtUsdFormatted?.trim() || null;
  if (bs && usd) {
    return usd;
  }
  return null;
};

export const formatPaymentUpdatedAtLabel = (iso: string | null) => {
  if (!iso) return "Actualizado por tu proveedor";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Actualizado por tu proveedor";
  return `Actualizado ${date.toLocaleString("es-VE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

const resolveMethodKey = (
  method: ApiPaymentInstructionMethod,
): PaymentMethodId | null => {
  const fromKey = method.method_key?.trim() ?? "";
  if (fromKey && isPaymentMethodId(fromKey)) {
    return fromKey;
  }
  const fromId = method.id?.trim() ?? "";
  if (fromId && isPaymentMethodId(fromId)) {
    return fromId;
  }
  return null;
};

const resolveSource = (
  method: ApiPaymentInstructionMethod,
): PaymentMethodSource => {
  if (method.source === "sae") return "sae";
  if (method.source === "manual") return "manual";
  if ((method.id || "").startsWith("sae:")) return "sae";
  return "manual";
};

export const toPaymentMethodOption = (
  method: ApiPaymentInstructionMethod,
): PaymentMethodOption | null => {
  const optionId = String(method.id || "").trim();
  const methodKey = resolveMethodKey(method);
  if (!optionId || !methodKey) return null;
  return {
    optionId,
    methodKey,
    title: String(method.title || "").trim() || methodKey,
    description: method.description?.trim() || null,
    source: resolveSource(method),
  };
};

export const fetchPaymentMethodOptions = async (): Promise<
  PaymentMethodOption[]
> => {
  const payload = await apiClient.getPaymentInstructions();
  return (payload.methods || [])
    .map(toPaymentMethodOption)
    .filter((item): item is PaymentMethodOption => Boolean(item));
};

export const fetchPaymentInstructions = async (
  optionId: string,
  methodKey: PaymentMethodId,
): Promise<PaymentInstructions> => {
  const trimmedOptionId = optionId.trim();
  if (!trimmedOptionId || !isPaymentMethodId(methodKey)) {
    throw new Error(
      "Este método de pago no está disponible. Solicita los datos por el chat.",
    );
  }

  const [quote, payload] = await Promise.all([
    fetchAccountQuote(),
    apiClient.getPaymentInstructions({ method: methodKey }),
  ]);

  const method = (payload.methods || []).find(
    (item) => String(item.id || "").trim() === trimmedOptionId,
  );
  const resolvedKey = method ? resolveMethodKey(method) : null;
  if (!method || !resolvedKey || resolvedKey !== methodKey) {
    throw new Error(
      "Este método de pago no está disponible. Solicita los datos por el chat.",
    );
  }

  const currency = method.currency?.trim() || null;
  const amountLine = amountLineForMethod(quote, methodKey, currency);
  const serverFields = (method.fields || [])
    .map((field) => ({
      label: String(field.label || "").trim(),
      value: String(field.value || "").trim(),
    }))
    .filter((field) => field.label && field.value);

  const fields = [
    { label: "Monto", value: amountLine },
    ...serverFields.filter(
      (field) => field.label.toLowerCase() !== "monto",
    ),
  ];

  return {
    optionId: trimmedOptionId,
    methodKey,
    methodTitle: String(method.title || "").trim() || methodKey,
    bankName: method.bank_name?.trim() || "",
    confirmAmountLabel: confirmAmountForMethod(quote, methodKey, currency),
    confirmAmountSecondary: confirmAmountSecondaryForMethod(
      quote,
      methodKey,
      currency,
    ),
    amountLine,
    fields,
    updatedAtLabel: formatPaymentUpdatedAtLabel(method.updated_at),
  };
};
