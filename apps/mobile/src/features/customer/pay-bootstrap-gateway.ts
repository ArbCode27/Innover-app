import {
  confirmAmountForMethod,
  confirmAmountSecondaryForMethod,
  amountLineForMethod,
  formatPaymentUpdatedAtLabel,
  toPaymentMethodOption,
} from "@/features/customer/payment-instructions-gateway";
import { apiClient } from "@/lib/api-client";
import {
  mapApiPayBootstrapQuote,
  mergeAccountQuoteAmounts,
} from "@/lib/map-api-billing";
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
  fallbackQuote?: AccountQuote | null,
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

  const quote = mergeAccountQuoteAmounts(bootstrap.quote, fallbackQuote);
  return instructionsFromMethod(method, quote, methodKey, trimmedOptionId);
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
  const previousQuote =
    queryClient.getQueryData<AccountQuote>(["account-quote"]) ?? null;
  const mergedQuote = mergeAccountQuoteAmounts(bootstrap.quote, previousQuote);
  const bootstrapWithAmounts: PayBootstrap = {
    ...bootstrap,
    quote: mergedQuote,
  };

  queryClient.setQueryData(PAY_BOOTSTRAP_QUERY_KEY, bootstrapWithAmounts);
  queryClient.setQueryData(
    ["payment-method-options"],
    bootstrapWithAmounts.methods,
  );
  queryClient.setQueryData<AccountQuote>(["account-quote"], {
    ...mergedQuote,
    pendingInvoices:
      previousQuote?.pendingInvoices ?? mergedQuote.pendingInvoices,
    planName: mergedQuote.planName ?? previousQuote?.planName ?? null,
    zone: mergedQuote.zone ?? previousQuote?.zone ?? null,
    serviceLinked: previousQuote?.serviceLinked ?? mergedQuote.serviceLinked,
    serviceSuspended:
      previousQuote?.serviceSuspended ?? mergedQuote.serviceSuspended,
    billingSystem: previousQuote?.billingSystem ?? mergedQuote.billingSystem,
    fechaCorte: previousQuote?.fechaCorte ?? mergedQuote.fechaCorte,
    suscripcion: previousQuote?.suscripcion ?? mergedQuote.suscripcion,
    contractState: previousQuote?.contractState ?? mergedQuote.contractState,
    contractStateLabel:
      previousQuote?.contractStateLabel ?? mergedQuote.contractStateLabel,
    contractId: previousQuote?.contractId ?? mergedQuote.contractId,
    periodLabel: previousQuote?.periodLabel ?? mergedQuote.periodLabel,
  });

  for (const method of bootstrapWithAmounts.instructionMethods) {
    const option = toPaymentMethodOption(method);
    if (!option) {
      continue;
    }
    const instructions = instructionsFromMethod(
      method,
      mergedQuote,
      option.methodKey,
      option.optionId,
    );
    queryClient.setQueryData(
      ["payment-instructions", option.optionId, option.methodKey],
      instructions,
    );
  }
};
