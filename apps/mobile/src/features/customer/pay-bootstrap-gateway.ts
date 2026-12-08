import {
  confirmAmountForMethod,
  amountLineForMethod,
  formatPaymentUpdatedAtLabel,
  toPaymentMethodOption,
} from "@/features/customer/payment-instructions-gateway";
import { apiClient } from "@/lib/api-client";
import { mapApiPayBootstrapQuote } from "@/lib/map-api-billing";
import type { ApiPaymentInstructionMethod } from "@/types/app-channel";
import type {
  AccountQuote,
  PayBootstrap,
  PaymentInstructions,
  PaymentMethodId,
  PaymentMethodOption,
} from "@/types/domain";
import type { QueryClient } from "@tanstack/react-query";

export const PAY_BOOTSTRAP_QUERY_KEY = ["pay-bootstrap"] as const;

export const fetchPayBootstrap = async (options?: {
  previousQuote?: AccountQuote | null;
}): Promise<PayBootstrap> => {
  const payload = await apiClient.getPayBootstrap();
  const methods = (payload.methods || [])
    .map(toPaymentMethodOption)
    .filter((item): item is PaymentMethodOption => Boolean(item));

  return {
    quote: mapApiPayBootstrapQuote(payload, options?.previousQuote),
    methods,
    instructionMethods: payload.methods || [],
  };
};

export const buildPaymentInstructionsFromBootstrap = (
  bootstrap: PayBootstrap,
  optionId: string,
  methodKey: PaymentMethodId,
): PaymentInstructions | null => {
  const trimmedOptionId = optionId.trim();
  if (!trimmedOptionId) {
    return null;
  }

  const method = bootstrap.instructionMethods.find(
    (item) => String(item.id || "").trim() === trimmedOptionId,
  );
  if (!method) {
    return null;
  }

  const resolved = toPaymentMethodOption(method);
  if (!resolved || resolved.methodKey !== methodKey) {
    return null;
  }

  return instructionsFromMethod(method, bootstrap.quote, methodKey, trimmedOptionId);
};

const instructionsFromMethod = (
  method: ApiPaymentInstructionMethod,
  quote: AccountQuote,
  methodKey: PaymentMethodId,
  optionId: string,
): PaymentInstructions => {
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
    optionId,
    methodKey,
    methodTitle: String(method.title || "").trim() || methodKey,
    bankName: method.bank_name?.trim() || "",
    confirmAmountLabel: confirmAmountForMethod(quote, methodKey, currency),
    amountLine,
    fields,
    updatedAtLabel: formatPaymentUpdatedAtLabel(method.updated_at),
  };
};

/**
 * Prefetch del wizard al gesto “Pagar”.
 * Siembra `pay-bootstrap`, métodos y cotización sin bloquear la navegación.
 */
export const prefetchPayWizard = (
  queryClient: QueryClient,
  previousQuote?: AccountQuote | null,
) => {
  const existingQuote =
    previousQuote ??
    queryClient.getQueryData<AccountQuote>(["account-quote"]) ??
    null;

  void queryClient.prefetchQuery({
    queryKey: PAY_BOOTSTRAP_QUERY_KEY,
    queryFn: async () => {
      const bootstrap = await fetchPayBootstrap({
        previousQuote: existingQuote,
      });
      seedPayBootstrapCaches(queryClient, bootstrap);
      return bootstrap;
    },
  });
};

export const seedPayBootstrapCaches = (
  queryClient: QueryClient,
  bootstrap: PayBootstrap,
) => {
  queryClient.setQueryData(PAY_BOOTSTRAP_QUERY_KEY, bootstrap);
  queryClient.setQueryData(["payment-method-options"], bootstrap.methods);
  queryClient.setQueryData<AccountQuote>(["account-quote"], (previous) => ({
    ...bootstrap.quote,
    pendingInvoices:
      previous?.pendingInvoices ?? bootstrap.quote.pendingInvoices,
    planName: bootstrap.quote.planName ?? previous?.planName ?? null,
    zone: bootstrap.quote.zone ?? previous?.zone ?? null,
    serviceLinked: previous?.serviceLinked ?? bootstrap.quote.serviceLinked,
    serviceSuspended:
      previous?.serviceSuspended ?? bootstrap.quote.serviceSuspended,
    billingSystem: previous?.billingSystem ?? bootstrap.quote.billingSystem,
    fechaCorte: previous?.fechaCorte ?? bootstrap.quote.fechaCorte,
    suscripcion: previous?.suscripcion ?? bootstrap.quote.suscripcion,
    contractState: previous?.contractState ?? bootstrap.quote.contractState,
    contractStateLabel:
      previous?.contractStateLabel ?? bootstrap.quote.contractStateLabel,
    contractId: previous?.contractId ?? bootstrap.quote.contractId,
    periodLabel: previous?.periodLabel ?? bootstrap.quote.periodLabel,
  }));

  for (const method of bootstrap.instructionMethods) {
    const option = toPaymentMethodOption(method);
    if (!option) {
      continue;
    }
    const instructions = instructionsFromMethod(
      method,
      bootstrap.quote,
      option.methodKey,
      option.optionId,
    );
    queryClient.setQueryData(
      ["payment-instructions", option.optionId, option.methodKey],
      instructions,
    );
  }
};
