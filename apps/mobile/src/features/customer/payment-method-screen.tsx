import type { BillingStackParamList } from "@/app/navigation-types";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { ScreenState } from "@/components/screen-state";
import { fetchAccountQuote } from "@/features/customer/account-quote-gateway";
import {
  fetchPayBootstrap,
  PAY_BOOTSTRAP_QUERY_KEY,
  seedPayBootstrapCaches,
} from "@/features/customer/pay-bootstrap-gateway";
import {
  PaymentMethodRow,
  PaymentStepHeader,
} from "@/features/customer/payment-chrome";
import { mergeAccountQuoteAmounts } from "@/lib/map-api-billing";
import { QUERY_STALE } from "@/lib/query-policy";
import type { AccountQuote, PaymentMethodId, PaymentMethodOption } from "@/types/domain";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Building2,
  CircleDollarSign,
  Smartphone,
  Wallet,
} from "lucide-react-native";
import * as React from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const iconForMethod = (methodKey: PaymentMethodId) => {
  if (methodKey === "pago_movil") {
    return Smartphone;
  }
  if (methodKey === "transferencia") {
    return ArrowLeftRight;
  }
  if (methodKey === "zelle" || methodKey === "paypal") {
    return Wallet;
  }
  if (methodKey === "binance") {
    return CircleDollarSign;
  }
  return Building2;
};

export const PaymentMethodScreen = () => {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const navigation =
    useNavigation<NativeStackNavigationProp<BillingStackParamList>>();

  const accountQuoteQuery = useQuery({
    queryKey: ["account-quote"],
    queryFn: () => fetchAccountQuote(),
    staleTime: QUERY_STALE.billing,
  });

  const bootstrapQuery = useQuery({
    queryKey: PAY_BOOTSTRAP_QUERY_KEY,
    queryFn: async () => {
      const previousQuote =
        queryClient.getQueryData<AccountQuote>(["account-quote"]) ?? null;
      const bootstrap = await fetchPayBootstrap({ previousQuote });
      seedPayBootstrapCaches(queryClient, bootstrap);
      return bootstrap;
    },
    staleTime: QUERY_STALE.payBootstrap,
  });

  const handleSelect = (option: PaymentMethodOption) => {
    navigation.navigate("ConfirmarBanco", {
      optionId: option.optionId,
      methodKey: option.methodKey,
    });
  };

  const quote = bootstrapQuery.data?.quote
    ? mergeAccountQuoteAmounts(
        bootstrapQuery.data.quote,
        accountQuoteQuery.data ?? null,
      )
    : (accountQuoteQuery.data ?? null);
  const methods =
    bootstrapQuery.data?.methods ??
    queryClient.getQueryData<PaymentMethodOption[]>([
      "payment-method-options",
    ]) ??
    [];
  const hasCachedMethods = methods.length > 0;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4 gap-5 pb-8"
      >
        <PaymentStepHeader
          step={1}
          title="¿Cómo vas a pagar?"
          description="Elige el método. Los montos salen de tu saldo en el servidor."
        />

        <ScreenState
          isLoading={bootstrapQuery.isPending && !hasCachedMethods}
          errorMessage={
            bootstrapQuery.isError && !hasCachedMethods
              ? "No se pudieron cargar los métodos de pago."
              : null
          }
          onRetry={() => {
            void bootstrapQuery.refetch();
          }}
        >
          {methods.length === 0 ? (
            <View className="rounded-2xl border border-border/80 bg-card/95 p-4 gap-2">
              <Text className="text-sm font-semibold text-foreground">
                Métodos no configurados
              </Text>
              <Text className="text-sm text-muted-foreground">
                Tu proveedor aún no publicó datos de pago en la app. Solicítalos
                por el chat o vuelve a intentar más tarde.
              </Text>
            </View>
          ) : (
            <View className="gap-3">
              {methods.map((option) => (
                <PaymentMethodRow
                  key={option.optionId}
                  title={option.title}
                  description={option.description}
                  icon={
                    <Icon
                      as={iconForMethod(option.methodKey)}
                      size={20}
                      className="text-primary"
                    />
                  }
                  onPress={() => handleSelect(option)}
                  accessibilityLabel={`Pagar con ${option.title}`}
                />
              ))}
            </View>
          )}
        </ScreenState>
      </ScrollView>

      {quote ? (
        <View
          className="border-t border-border/70 bg-card px-4 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <View className="flex-row items-end justify-between">
            <View className="gap-0.5">
              <Text className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Total a pagar
              </Text>
              <Text className="text-sm font-semibold text-foreground">
                Mensualidad de fibra
              </Text>
            </View>
            <View className="items-end gap-0.5">
              <Text className="text-base font-black text-foreground">
                {quote.debtUsdFormatted ?? "—"}
              </Text>
              {quote.debtBsFormatted ? (
                <Text className="text-xs font-semibold text-muted-foreground">
                  {quote.debtBsFormatted}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
};
