import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { ScreenState } from "@/components/screen-state";
import { useAuthSession } from "@/features/auth/auth-session";
import { AccountStatusBadge } from "@/features/customer/account-status-badge";
import {
  fetchAccountQuote,
  fetchContractSnapshot,
  initialContractFromClientSession,
  initialQuoteFromClientSession,
} from "@/features/customer/account-quote-gateway";
import {
  organizationDisplayName,
  organizationLegalDisplayName,
} from "@/lib/map-api-organization";
import { noticeFromUnknown } from "@/lib/user-notice";
import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react-native";
import {
  FileText,
  IdCard,
  Info,
  MapPin,
  Network,
  UserRound,
  Wifi,
} from "lucide-react-native";
import { ScrollView, View } from "react-native";

const ContractField = ({
  icon: FieldIcon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) => (
  <View className="flex-row items-start gap-3 rounded-3xl border border-border/60 bg-muted/20 px-3.5 py-3">
    <View className="size-10 items-center justify-center rounded-full bg-primary/10">
      <Icon as={FieldIcon} size={16} className="text-primary" />
    </View>
    <View className="min-w-0 flex-1 gap-0.5">
      <Text className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </Text>
      <Text className="text-sm font-semibold leading-snug text-foreground">
        {value}
      </Text>
    </View>
  </View>
);

export const CustomerContractScreen = () => {
  const { session } = useAuthSession();
  const organizationName = organizationDisplayName(session?.organization);
  const organizationLegalName = organizationLegalDisplayName(
    session?.organization,
  );
  const contractQuery = useQuery({
    queryKey: ["contract-snapshot"],
    queryFn: fetchContractSnapshot,
    initialData: () => initialContractFromClientSession(session?.client),
  });
  const quoteQuery = useQuery({
    queryKey: ["account-quote"],
    queryFn: () => fetchAccountQuote(),
    initialData: () => initialQuoteFromClientSession(session?.client),
  });

  const contract = contractQuery.data;
  const hasContractContent = Boolean(contract);
  const showBlockingLoad = contractQuery.isPending && !hasContractContent;
  const showBlockingError = contractQuery.isError && !hasContractContent;
  const planName =
    contract?.planName?.trim() ||
    quoteQuery.data?.planName?.trim() ||
    null;
  const contractBadge =
    planName ||
    contract?.contractStateLabel ||
    (contract?.serviceLinked === false ? "Sin vínculo" : null);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4 pb-10"
    >
      <View className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-md shadow-black/5">
        <View className="h-1 w-full bg-primary" />

        <View className="gap-3.5 p-4">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5">
              <Icon as={FileText} size={13} className="text-primary" />
              <Text className="text-[10px] font-extrabold uppercase tracking-wider text-primary">
                Solo lectura
              </Text>
            </View>
            {contract ? (
              <AccountStatusBadge status={contract.accountStatus} />
            ) : null}
          </View>

          <View className="gap-1">
            <Text className="text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
              {organizationName}
            </Text>
            <Text className="text-2xl font-black tracking-tight text-foreground">
              Tu contrato
            </Text>
            <Text className="text-sm text-muted-foreground">
              Datos del servicio asociados a tu cuenta. No se pueden editar
              desde la app.
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center gap-2">
            {contractBadge ? (
              <Badge
                variant="outline"
                className="border-border/70 bg-muted/30 px-2.5 py-1"
              >
                <Text className="text-[10px] font-bold text-muted-foreground">
                  {contractBadge}
                </Text>
              </Badge>
            ) : null}
            {contract?.contractStateLabel ? (
              <Badge
                variant="outline"
                className="border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1"
              >
                <Text className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  {contract.contractStateLabel}
                </Text>
              </Badge>
            ) : null}
          </View>
        </View>
      </View>

      <ScreenState
        isLoading={showBlockingLoad}
        errorNotice={
          showBlockingError
            ? noticeFromUnknown(
                contractQuery.error,
                "No se pudo cargar el contrato",
              )
            : null
        }
        onRetry={() => {
          void contractQuery.refetch();
        }}
      >
        {contractQuery.isError && hasContractContent ? (
          <Alert icon={Info} className="mb-1">
            <AlertTitle className="text-xs font-bold">
              {
                noticeFromUnknown(
                  contractQuery.error,
                  "No se pudo actualizar el contrato",
                ).title
              }
            </AlertTitle>
            <AlertDescription className="text-[11px] leading-relaxed text-muted-foreground">
              Mostramos la última información disponible. Toca reintentar o
              vuelve a entrar a esta sección.
            </AlertDescription>
          </Alert>
        ) : null}
        {contract ? (
          <View className="gap-4">
            {!contract.serviceLinked ? (
              <Alert icon={Info}>
                <AlertTitle>Cuenta no vinculada</AlertTitle>
                <AlertDescription>
                  Aún no hay un contrato de servicio asociado. Contacta a
                  soporte por el chat para vincular tu cuenta.
                </AlertDescription>
              </Alert>
            ) : null}

            <Card className="border-border/60 bg-card shadow-md shadow-black/5">
              <CardHeader className="gap-1 pb-2">
                <CardTitle className="text-base font-black">Titular</CardTitle>
                <CardDescription className="text-xs">
                  Persona natural registrada en el contrato
                </CardDescription>
              </CardHeader>
              <CardContent className="gap-2.5">
                <ContractField
                  icon={UserRound}
                  label="Nombre"
                  value={contract.holderName ?? "No disponible"}
                />
                <ContractField
                  icon={IdCard}
                  label="Cédula"
                  value={
                    contract.cedulaDisplay ||
                    contract.cedula ||
                    "No disponible"
                  }
                />
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card shadow-md shadow-black/5">
              <CardHeader className="gap-1 pb-2">
                <CardTitle className="text-base font-black">Servicio</CardTitle>
                <CardDescription className="text-xs">
                  Plan contratado y zona de cobertura
                </CardDescription>
              </CardHeader>
              <CardContent className="gap-2.5">
                <ContractField
                  icon={Wifi}
                  label="Plan"
                  value={
                    contract.serviceLinked
                      ? planName ?? "Plan contratado"
                      : "Sin plan asignado"
                  }
                />
                <ContractField
                  icon={MapPin}
                  label="Zona"
                  value={contract.zone ?? "No disponible"}
                />
                {quoteQuery.data?.fechaCorte ? (
                  <ContractField
                    icon={FileText}
                    label="Fecha de corte"
                    value={quoteQuery.data.fechaCorte}
                  />
                ) : null}
                {quoteQuery.data?.suscripcion ? (
                  <ContractField
                    icon={FileText}
                    label="Suscripción"
                    value={quoteQuery.data.suscripcion}
                  />
                ) : null}
                {contract.pppoeUsername ? (
                  <ContractField
                    icon={Network}
                    label="Usuario PPPoE"
                    value={contract.pppoeUsername}
                  />
                ) : null}
                {contract.ipAddress ? (
                  <ContractField
                    icon={Network}
                    label="IP de acceso"
                    value={contract.ipAddress}
                  />
                ) : null}
              </CardContent>
            </Card>

            <Alert icon={Info}>
              <AlertTitle>Consulta informativa</AlertTitle>
              <AlertDescription>
                Si necesitas un cambio de plan, titular o dirección, escríbenos
                por el chat de la app o acércate a una oficina de{" "}
                {organizationLegalName}.
              </AlertDescription>
            </Alert>
          </View>
        ) : null}
      </ScreenState>
    </ScrollView>
  );
};
