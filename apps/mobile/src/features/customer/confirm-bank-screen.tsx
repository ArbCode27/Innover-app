import type { BillingStackParamList } from "@/app/navigation-types";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { ScreenState } from "@/components/screen-state";
import { fetchAccountQuote } from "@/features/customer/account-quote-gateway";
import {
  buildPaymentInstructionsFromBootstrap,
  fetchPayBootstrap,
  PAY_BOOTSTRAP_QUERY_KEY,
  seedPayBootstrapCaches,
} from "@/features/customer/pay-bootstrap-gateway";
import {
  PaymentBottomBar,
  PaymentStepHeader,
} from "@/features/customer/payment-chrome";
import type { AccountQuote, PaymentInstructions } from "@/types/domain";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CircleDollarSign } from "lucide-react-native";
import * as React from "react";
import { View } from "react-native";

export const ConfirmBankScreen = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<BillingStackParamList>>();
  const route = useRoute<RouteProp<BillingStackParamList, "ConfirmarBanco">>();
  const { optionId, methodKey } = route.params;
  const queryClient = useQueryClient();

  const cachedInstructions = queryClient.getQueryData<PaymentInstructions>([
    "payment-instructions",
    optionId,
    methodKey,
  ]);

  const accountQuoteQuery = useQuery({
    queryKey: ["account-quote"],
    queryFn: () => fetchAccountQuote(),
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
  });

  const instructions =
    (bootstrapQuery.data
      ? buildPaymentInstructionsFromBootstrap(
          bootstrapQuery.data,
          optionId,
          methodKey,
          accountQuoteQuery.data ?? null,
        )
      : null) ??
    cachedInstructions ??
    null;

  const showBlockingLoad =
    !instructions && bootstrapQuery.isPending;
  const showBlockingError =
    !instructions && bootstrapQuery.isError;

  return (
    <View className="flex-1 bg-background">
      <View className="flex-1 gap-5 p-4">
        <PaymentStepHeader
          step={2}
          title="Confirma el destino y el monto"
          description="Revisa el banco y el importe antes de ver los datos para pagar."
        />

        <ScreenState
          isLoading={showBlockingLoad}
          errorMessage={
            showBlockingError
              ? "No se pudieron cargar los datos de pago."
              : bootstrapQuery.isSuccess && !instructions
                ? "Este método de pago no está disponible. Solicita los datos por el chat."
                : null
          }
          onRetry={() => {
            void bootstrapQuery.refetch();
          }}
        >
          {instructions ? (
            <Card className="overflow-hidden border-border/80 bg-card/95 py-0 shadow-xl shadow-black/10">
              <View className="h-1 w-full bg-primary" />
              <CardContent className="gap-0 px-4 py-2">
                <View className="flex-row items-center gap-3 border-b border-border/70 py-4">
                  <View className="size-12 items-center justify-center rounded-full bg-primary/10">
                    <Icon as={Building2} size={22} className="text-primary" />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Banco
                    </Text>
                    <Text className="text-base font-semibold text-foreground">
                      {instructions.bankName.trim() ||
                        "Solicítalo por el chat"}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center gap-3 py-4">
                  <View className="size-12 items-center justify-center rounded-full bg-primary/10">
                    <Icon
                      as={CircleDollarSign}
                      size={22}
                      className="text-primary"
                    />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Monto
                    </Text>
                    <Text className="text-base font-semibold text-foreground">
                      {instructions.confirmAmountLabel}
                    </Text>
                    {instructions.confirmAmountSecondary ? (
                      <Text className="text-sm font-medium text-muted-foreground">
                        {instructions.confirmAmountSecondary}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </CardContent>
            </Card>
          ) : null}
        </ScreenState>
      </View>

      <PaymentBottomBar
        label="Continuar"
        accessibilityLabel="Continuar al detalle de pago"
        disabled={!instructions}
        onPress={() => {
          navigation.navigate("DatosPago", { optionId, methodKey });
        }}
      />
    </View>
  );
};
