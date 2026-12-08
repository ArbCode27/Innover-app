import type {
  CustomerStackParamList,
  CustomerTabParamList,
} from "@/app/navigation-types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { InnoverIcon } from "@/components/brand-logo";
import { useGlassTabBarContentPadding } from "@/components/glass-tab-bar";
import { ScreenState } from "@/components/screen-state";
import { useAuthSession } from "@/features/auth/auth-session";
import { AccountStatusBadge } from "@/features/customer/account-status-badge";
import {
  fetchAccountQuote,
  initialQuoteFromClientSession,
} from "@/features/customer/account-quote-gateway";
import { fetchHomeFaqPreview } from "@/features/customer/faq-gateway";
import {
  CUSTOMER_HOME_QUERY_KEY,
  fetchHomeBootstrap,
} from "@/features/customer/home-gateway";
import { prefetchPayWizard } from "@/features/customer/pay-bootstrap-gateway";
import {
  chromeForSeverity,
  resolveHomeLinkState,
  SIMULATOR_LABEL,
} from "@/features/customer/service-notice-appearance";
import { SERVICE_NOTICE_KINDS } from "@/features/customer/service-notice-gateway";
import {
  canPresentLocalServiceNotice,
  presentLocalServiceNotice,
} from "@/features/customer/local-service-notification";
import { ServiceNoticeRow } from "@/features/customer/service-notice-row";
import type { UserNotice } from "@/lib/user-notice";
import {
  selectActiveNotice,
  useServiceNoticeStore,
} from "@/features/customer/service-notice-store";
import {
  customerOpenTicketQueryKey,
  customerTicketsQueryKey,
} from "@/features/chat/chat-cache";
import { fetchCustomerTicket } from "@/features/customer/ticket-gateway";
import { TicketStageStepper } from "@/features/customer/ticket-stage-stepper";
import { organizationLegalDisplayName } from "@/lib/map-api-organization";
import { noticeFromUnknown } from "@/lib/user-notice";
import { cn } from "@/lib/utils";
import { displayTicketStatus } from "@/features/customer/ticket-status-badge";
import { formatTicketWindowBreakdown } from "@/features/customer/format-window";
import type { AccountQuote, AppCaso, HomeBootstrap } from "@/types/domain";
import {
  useNavigation,
  type CompositeNavigationProp,
} from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react-native";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronRight,
  CreditCard,
  FileText,
  Headphones,
  HelpCircle,
  Info,
  Bell,
  MapPin,
  RefreshCw,
  Ticket,
  Wifi,
} from "lucide-react-native";
import * as React from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";

const PLAN_BENEFITS = [
  "Velocidad simétrica real sin límites de descarga ni consumo",
  "Latencia ultra baja",
  "Streaming simultáneo en múltiples pantallas sin pausas",
  "Instalación certificada con fibra drop de alta resistencia",
  "Soporte técnico directo y monitoreo continuo 24/7",
] as const;

type QuickActionProps = {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  tone?: "primary" | "muted" | "danger";
};

const QuickAction = ({
  icon,
  label,
  onPress,
  tone = "muted",
}: QuickActionProps) => {
  const toneClass =
    tone === "primary"
      ? "bg-primary"
      : tone === "danger"
        ? "bg-destructive/10"
        : "bg-card";
  const iconClass =
    tone === "primary"
      ? "text-primary-foreground"
      : tone === "danger"
        ? "text-destructive"
        : "text-foreground";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="w-[72px] items-center gap-2 active:opacity-80">
      <View
        className={cn(
          "size-14 items-center justify-center rounded-full border border-border/60 shadow-sm shadow-black/5",
          toneClass,
        )}>
        <Icon as={icon} size={20} className={iconClass} />
      </View>
      <Text className="text-center text-[11px] font-semibold text-foreground">
        {label}
      </Text>
    </Pressable>
  );
};

const MetricCard = ({
  label,
  value,
  hint,
  accentClass,
  className,
}: {
  label: string;
  value: string;
  hint?: string | null;
  accentClass: string;
  className?: string;
}) => (
  <View
    className={cn(
      "min-w-0 rounded-3xl border border-border/60 bg-card p-3.5 shadow-sm shadow-black/5",
      className,
    )}>
    <View className="mb-2.5 flex-row items-center gap-1.5">
      <View className={cn("size-2 rounded-full opacity-40", accentClass)} />
      <Text className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </Text>
    </View>
    <Text className="text-base font-black tracking-tight text-foreground" numberOfLines={1}>
      {value}
    </Text>
    {hint ? (
      <Text className="mt-0.5 text-[10px] text-muted-foreground" numberOfLines={1}>
        {hint}
      </Text>
    ) : null}
  </View>
);

export const CustomerHomeScreen = () => {
  const { session, profile } = useAuthSession();
  const queryClient = useQueryClient();
  const tabBarContentPadding = useGlassTabBarContentPadding();
  const navigation =
    useNavigation<
      CompositeNavigationProp<
        BottomTabNavigationProp<CustomerTabParamList>,
        NativeStackNavigationProp<CustomerStackParamList>
      >
    >();

  const simulateNotice = useServiceNoticeStore((state) => state.simulate);
  const activeNotice = useServiceNoticeStore(selectActiveNotice);
  const [deviceNotice, setDeviceNotice] = React.useState<UserNotice | null>(
    null,
  );
  const [isSendingDeviceNotice, setIsSendingDeviceNotice] =
    React.useState(false);
  const [isPullRefreshing, setIsPullRefreshing] = React.useState(false);

  const homeQuery = useQuery({
    queryKey: CUSTOMER_HOME_QUERY_KEY,
    queryFn: async () => {
      const bootstrap = await fetchHomeBootstrap();
      queryClient.setQueryData(["account-quote"], bootstrap.quote);
      if (profile?.userId) {
        queryClient.setQueryData(
          customerOpenTicketQueryKey(profile.userId),
          bootstrap.activeTicket,
        );
      }
      return bootstrap;
    },
    enabled: Boolean(profile),
    // Semilla de sesión/caché: pintar ya y revalidar en background.
    initialDataUpdatedAt: 0,
    initialData: () => {
      const quoteFromSession = initialQuoteFromClientSession(session?.client);
      const quote =
        queryClient.getQueryData<AccountQuote>(["account-quote"]) ??
        quoteFromSession;
      const openTicket =
        queryClient.getQueryData<AppCaso | null>(
          customerOpenTicketQueryKey(profile?.userId),
        ) ??
        queryClient
          .getQueryData<AppCaso[]>(customerTicketsQueryKey(profile?.userId))
          ?.find(
            (item) => item.status === "open" || item.status === "scheduled",
          ) ??
        null;
      if (!quote) {
        return undefined;
      }
      return {
        quote,
        activeTicket: openTicket,
        connection: {
          status: quote.serviceSuspended ? "suspended" : "active",
          label: quote.serviceSuspended
            ? "Servicio suspendido"
            : "Fibra óptica activa",
        },
      } satisfies HomeBootstrap;
    },
  });

  const faqQuery = useQuery({
    queryKey: ["customer-faq-preview"],
    queryFn: fetchHomeFaqPreview,
  });

  const handleOpenPay = React.useCallback(() => {
    prefetchPayWizard(queryClient, homeQuery.data?.quote);
    navigation.navigate("Facturación");
  }, [homeQuery.data?.quote, navigation, queryClient]);

  const handleRefresh = () => {
    setIsPullRefreshing(true);
    void Promise.all([
      homeQuery.refetch(),
      queryClient.fetchQuery({
        queryKey: ["account-quote"],
        queryFn: () => fetchAccountQuote({ refresh: true }),
      }),
    ]).finally(() => {
      setIsPullRefreshing(false);
    });
  };

  const handleNoticeCta = (action: "chat" | "ticket" | "chat-confirm") => {
    if (action === "ticket") {
      navigation.navigate("Mi ticket");
      return;
    }
    if (action === "chat-confirm") {
      navigation.navigate("Chat", { intent: "confirm-connection" });
      return;
    }
    navigation.navigate("Chat");
  };

  const handleSendToPhone = async () => {
    if (!activeNotice || isSendingDeviceNotice) {
      return;
    }
    setDeviceNotice(null);
    setIsSendingDeviceNotice(true);
    const result = await presentLocalServiceNotice(activeNotice);
    setIsSendingDeviceNotice(false);
    if (!result.ok) {
      setDeviceNotice(result.notice);
    }
  };

  const quote = homeQuery.data?.quote;
  const openTicket = homeQuery.data?.activeTicket ?? null;
  const connectionLabel = homeQuery.data?.connection.label;
  const openTicketWindow = openTicket
    ? formatTicketWindowBreakdown(openTicket.windowStart, openTicket.windowEnd)
    : null;
  const openTicketWindowLabel =
    openTicket?.windowLabel?.trim() ||
    (openTicketWindow
      ? `${openTicketWindow.dateLabel} · ${openTicketWindow.hoursLabel}`
      : null);
  const linkState = resolveHomeLinkState(
    activeNotice?.kind,
    Boolean(quote?.serviceSuspended),
  );
  const linkChrome =
    linkState === "fiber_cut" || linkState === "billing_cut"
      ? chromeForSeverity("critical")
      : linkState === "power_warning"
        ? chromeForSeverity("warning")
        : linkState === "zone_work"
          ? chromeForSeverity("info")
          : linkState === "restored"
            ? chromeForSeverity("success")
            : { ...chromeForSeverity("success"), label: "Activo" };

  const subscriberName = profile?.displayName?.trim() || "Abonado";
  const subscriberCedula = profile?.loginCedula
    ? `V-${profile.loginCedula.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`
    : null;
  const contractLabel =
    quote?.contractStateLabel ||
    quote?.contractId ||
    (quote?.serviceLinked === false ? "Sin vínculo" : null);
  const zoneName = quote?.zone?.trim() || null;
  const planName = quote?.planName?.trim() || null;
  const debtUsdLabel = quote?.debtUsdFormatted ?? "—";
  const organizationLegalName = organizationLegalDisplayName(
    session?.organization,
  );

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-5"
      contentContainerStyle={tabBarContentPadding}
      refreshControl={
        <RefreshControl
          refreshing={isPullRefreshing}
          onRefresh={handleRefresh}
        />
      }>
      <View className="gap-3">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1 gap-1.5">
            <View className="flex-row flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-primary/20 bg-primary/10 px-2.5 py-1">
                <Text className="text-[10px] font-bold text-primary">
                  Fibra óptica FTTH
                </Text>
              </Badge>
              {subscriberCedula ? (
                <Badge
                  variant="outline"
                  className="border-border/70 bg-card px-2.5 py-1">
                  <Text className="text-[10px] font-bold text-muted-foreground">
                    {subscriberCedula}
                  </Text>
                </Badge>
              ) : null}
            </View>
            <Text className="text-2xl font-black tracking-tight text-foreground">
              {subscriberName}
            </Text>
            <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
              {quote?.accountStatus ? (
                <AccountStatusBadge status={quote.accountStatus} />
              ) : null}
              {zoneName ? (
                <View className="flex-row items-center gap-1">
                  <Icon as={MapPin} size={12} className="text-muted-foreground" />
                  <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                    {zoneName}
                  </Text>
                </View>
              ) : null}
              {contractLabel ? (
                <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                  {contractLabel}
                </Text>
              ) : null}
            </View>
          </View>

          <Pressable
            onPress={handleRefresh}
            accessibilityRole="button"
            accessibilityLabel="Actualizar estado de conexión"
            hitSlop={8}
            className="size-11 items-center justify-center rounded-full border border-border/60 bg-card shadow-sm shadow-black/5 active:bg-muted">
            <Icon
              as={RefreshCw}
              size={14}
              className={
                isPullRefreshing ? "text-primary" : "text-muted-foreground"
              }
            />
          </Pressable>
        </View>

        {quote ? (
          <View className="gap-2.5">
            <View className="flex-row gap-2.5">
              <MetricCard
                className="flex-1"
                label="Estado"
                value={connectionLabel ?? linkChrome.label}
                hint="Conexión"
                accentClass="bg-emerald-500"
              />
              <MetricCard
                className="flex-1"
                label="Saldo"
                value={debtUsdLabel}
                hint={quote.accountStatus}
                accentClass="bg-primary"
              />
            </View>
            <MetricCard
              className="w-full"
              label="Plan"
              value={
                quote.serviceLinked
                  ? planName ?? "Plan contratado"
                  : "Sin plan"
              }
              hint={quote.contractStateLabel}
              accentClass="bg-cyan-500"
            />
          </View>
        ) : null}
      </View>

      <ScreenState
        isLoading={homeQuery.isPending && !homeQuery.data}
        errorNotice={
          homeQuery.isError && !homeQuery.data
            ? noticeFromUnknown(
                homeQuery.error,
                "No se pudo cargar tu cuenta",
              )
            : null
        }
        onRetry={handleRefresh}>
        {homeQuery.isError && homeQuery.data ? (
          <Alert icon={Info} className="border-destructive/40 bg-destructive/5">
            <AlertTitle className="text-xs font-bold">
              {
                noticeFromUnknown(
                  homeQuery.error,
                  "No se pudo actualizar tu cuenta",
                ).title
              }
            </AlertTitle>
            <AlertDescription className="text-[11px] leading-relaxed text-muted-foreground">
              Mostramos la última información disponible. Desliza para
              actualizar.
            </AlertDescription>
          </Alert>
        ) : null}
        {quote ? (
          <View className="gap-5">
            {__DEV__ ? (
              <View className="gap-2 rounded-3xl border border-border/60 bg-card p-3.5 shadow-sm shadow-black/5">
                <Text className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  Simular aviso de red (solo desarrollo)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {SERVICE_NOTICE_KINDS.map((kind) => {
                    const chrome = chromeForSeverity(
                      kind === "fiber_cut"
                        ? "critical"
                        : kind === "power_warning"
                          ? "warning"
                          : kind === "zone_work"
                            ? "info"
                            : "success",
                    );
                    const selected = activeNotice?.kind === kind;
                    return (
                      <Pressable
                        key={kind}
                        onPress={() => {
                          setDeviceNotice(null);
                          simulateNotice(kind);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Simular ${SIMULATOR_LABEL[kind]}`}
                        className={cn(
                          "min-h-11 min-w-[46%] flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border px-2 py-2",
                          selected ? chrome.card : "border-border/60 bg-muted/20",
                        )}>
                        <View className={cn("size-2 rounded-full", chrome.badge)} />
                        <Text
                          className={cn(
                            "text-xs font-bold",
                            selected ? chrome.title : "text-muted-foreground",
                          )}>
                          {SIMULATOR_LABEL[kind]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Button
                  className="mt-1 h-11 min-h-11 w-full flex-row items-center justify-center gap-2 rounded-2xl"
                  disabled={!activeNotice || isSendingDeviceNotice}
                  onPress={() => {
                    void handleSendToPhone();
                  }}
                  accessibilityLabel="Mostrar este aviso en las notificaciones del teléfono">
                  <Icon as={Bell} size={16} className="text-primary-foreground" />
                  <Text className="text-xs font-bold text-primary-foreground">
                    {isSendingDeviceNotice
                      ? "Enviando al teléfono…"
                      : "Mostrar en el teléfono"}
                  </Text>
                </Button>
                {deviceNotice ? (
                  <Text className="text-[11px] leading-relaxed text-destructive">
                    {deviceNotice.title}. {deviceNotice.description}
                  </Text>
                ) : (
                  <Text className="text-[11px] leading-relaxed text-muted-foreground">
                    {canPresentLocalServiceNotice()
                      ? "Elige un aviso y tócalo para verlo en la bandeja de notificaciones del teléfono."
                      : "La bandeja del teléfono no está disponible en Expo Go ni en el navegador. Ábrela en un development build."}
                  </Text>
                )}
              </View>
            ) : null}

            {activeNotice ? <ServiceNoticeRow notice={activeNotice} /> : null}

            <View className="gap-2.5">
              <Text className="px-1 text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Acciones rápidas
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-3 px-1">
                <QuickAction
                  icon={CreditCard}
                  label="Pagar"
                  tone="primary"
                  onPress={handleOpenPay}
                />
                <QuickAction
                  icon={AlertTriangle}
                  label="Falla"
                  tone="danger"
                  onPress={() =>
                    navigation.navigate("Chat", { intent: "report-outage" })
                  }
                />
                <QuickAction
                  icon={Headphones}
                  label="Asesoría"
                  onPress={() => navigation.navigate("Chat")}
                />
                <QuickAction
                  icon={Ticket}
                  label="Ticket"
                  onPress={() => navigation.navigate("Mi ticket")}
                />
                <QuickAction
                  icon={FileText}
                  label="Contrato"
                  onPress={() => navigation.navigate("Contrato")}
                />
              </ScrollView>
            </View>

            <Card
              className={cn(
                "overflow-hidden border bg-card py-0 shadow-md shadow-black/5",
                linkState === "fiber_cut" || linkState === "billing_cut"
                  ? "border-destructive/40"
                  : linkState === "power_warning"
                    ? "border-amber-500/40"
                    : linkState === "zone_work"
                      ? "border-primary/30"
                      : "border-border/60",
              )}>
              <View className={cn("h-1.5 w-full", linkChrome.badge)} />
              <CardHeader className="gap-2 pt-5">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-1 flex-row items-center gap-2">
                    <View className="size-10 items-center justify-center rounded-full bg-muted">
                      <InnoverIcon size={18} tone={linkChrome.tone} />
                    </View>
                    <CardTitle className="text-sm font-bold" numberOfLines={1}>
                      Estado de tu conexión
                    </CardTitle>
                  </View>
                  <View
                    className={cn(
                      "shrink-0 flex-row items-center gap-1.5 rounded-full border px-2.5 py-1",
                      linkChrome.card,
                    )}>
                    <View className={cn("size-1.5 rounded-full", linkChrome.badge)} />
                    <Text className={cn("text-[11px] font-bold", linkChrome.title)}>
                      {linkChrome.label}
                    </Text>
                  </View>
                </View>

                <Text
                  className={cn(
                    "text-xl font-black tracking-tight",
                    linkChrome.title,
                  )}>
                  {activeNotice?.title ??
                    (linkState === "billing_cut"
                      ? "Servicio temporalmente suspendido"
                      : "Fibra óptica activa y estable")}
                </Text>

                <CardDescription className="text-xs leading-relaxed">
                  {activeNotice?.body ??
                    (linkState === "billing_cut"
                      ? "Tu servicio está pausado por factura vencida. Al reportar el comprobante, la reconexión queda en revisión."
                      : "Tu conexión de fibra óptica FTTH está transmitiendo sin pérdidas de paquetes.")}
                </CardDescription>
              </CardHeader>

              <CardContent className="gap-3 pb-5">
                {linkState === "billing_cut" ? (
                  <View className="gap-2 rounded-2xl border border-destructive/25 bg-destructive/10 p-3.5">
                    <Text className="text-xs font-bold text-destructive">
                      Acción requerida para reconexión
                    </Text>
                    <Text className="text-xs leading-relaxed text-muted-foreground">
                      Saldo pendiente: {debtUsdLabel}
                      {quote.debtBsFormatted
                        ? ` (${quote.debtBsFormatted})`
                        : ""}
                      .
                    </Text>
                    <Button
                      className="mt-1 h-12 min-h-12 w-full flex-row items-center justify-center gap-2 rounded-2xl bg-destructive"
                      onPress={handleOpenPay}
                      accessibilityLabel="Reportar pago para reconectar">
                      <Icon
                        as={CreditCard}
                        size={16}
                        className="text-destructive-foreground"
                      />
                      <Text className="text-xs font-bold uppercase tracking-wider text-destructive-foreground">
                        Reportar pago para reconectar
                      </Text>
                    </Button>
                  </View>
                ) : null}

                {linkState === "fiber_cut" ||
                linkState === "power_warning" ||
                linkState === "zone_work" ||
                linkState === "restored" ? (
                  <View className={cn("gap-2.5 rounded-2xl border p-3.5", linkChrome.card)}>
                    {linkState === "power_warning" && openTicket ? (
                      <Text className={cn("text-xs font-bold", linkChrome.title)}>
                        {openTicket.wisproPublicId != null
                          ? `Visita #${openTicket.wisproPublicId}`
                          : "Visita técnica"}{" "}
                        ·{" "}
                        {displayTicketStatus(
                          openTicket.status,
                          openTicket.statusLabel,
                        )}
                      </Text>
                    ) : null}
                    {activeNotice?.cta ? (
                      <Button
                        variant="outline"
                        className="h-11 min-h-11 w-full flex-row items-center justify-center gap-2 rounded-2xl"
                        onPress={() => {
                          const cta = activeNotice.cta;
                          if (!cta) {
                            return;
                          }
                          handleNoticeCta(cta.action);
                        }}
                        accessibilityLabel={activeNotice.cta.label}>
                        <Text className={cn("text-xs font-bold", linkChrome.title)}>
                          {activeNotice.cta.label}
                        </Text>
                        <Icon
                          as={ArrowRight}
                          size={15}
                          className={linkChrome.title}
                        />
                      </Button>
                    ) : null}
                  </View>
                ) : null}
              </CardContent>
            </Card>

            {openTicket ? (
              <Card className="border-border/60 bg-card py-0 shadow-md shadow-black/5">
                <CardHeader className="gap-1.5 pt-5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2 flex-1">
                      <View className="size-10 items-center justify-center rounded-full bg-primary/10">
                        <Icon as={Ticket} size={16} className="text-primary" />
                      </View>
                      <View className="min-w-0 flex-1 gap-0.5">
                        <CardTitle className="text-base font-bold" numberOfLines={1}>
                          {openTicket.wisproPublicId != null
                            ? `Visita #${openTicket.wisproPublicId}`
                            : "Visita técnica"}
                        </CardTitle>
                        <CardDescription numberOfLines={1}>
                          {openTicket.stageLabel ||
                            displayTicketStatus(
                              openTicket.status,
                              openTicket.statusLabel,
                            )}
                        </CardDescription>
                      </View>
                    </View>
                  </View>
                  {openTicket.title ? (
                    <Text className="text-sm font-semibold text-foreground" numberOfLines={2}>
                      {openTicket.title}
                    </Text>
                  ) : null}
                </CardHeader>
                <CardContent className="gap-3 pb-5">
                  {openTicket.stages && openTicket.stages.length > 0 ? (
                    <TicketStageStepper stages={openTicket.stages} />
                  ) : null}
                  <Text className="text-xs text-muted-foreground">
                    {openTicketWindowLabel ??
                      "Horario por confirmar cuando el CRM agende la visita."}
                  </Text>
                  {openTicket.employeeName ? (
                    <Text className="text-xs text-muted-foreground">
                      Técnico: {openTicket.employeeName}
                    </Text>
                  ) : null}
                  <Button
                    variant="outline"
                    className="h-11 min-h-11 w-full flex-row items-center justify-center gap-2 rounded-2xl"
                    onPress={() => {
                      void queryClient.prefetchQuery({
                        queryKey: ["customer-ticket", openTicket.id],
                        queryFn: () => fetchCustomerTicket(openTicket.id),
                      });
                      navigation.navigate("Mi ticket");
                    }}
                    accessibilityLabel={
                      openTicket.ctaLabel?.trim() || "Ver seguimiento del ticket"
                    }>
                    <Icon as={Ticket} size={15} className="text-primary" />
                    <Text className="text-xs font-bold text-primary">
                      {openTicket.ctaLabel?.trim() || "Ver seguimiento"}
                    </Text>
                    <Icon as={ArrowRight} size={15} className="text-primary" />
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            <Card className="border-border/60 bg-card py-0 shadow-md shadow-black/5">
              <CardHeader className="gap-1.5 pt-5">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View className="size-10 items-center justify-center rounded-full bg-primary/10">
                      <Icon as={CreditCard} size={16} className="text-primary" />
                    </View>
                    <CardTitle className="text-base font-bold">
                      Saldo y facturación
                    </CardTitle>
                  </View>
                  <AccountStatusBadge status={quote.accountStatus} />
                </View>
                <CardDescription>
                  Inversión mensual de tu servicio de fibra óptica
                </CardDescription>
              </CardHeader>

              <CardContent className="gap-3 pb-5">
                {!quote.serviceLinked ? (
                  <Alert icon={Info}>
                    <AlertTitle>Cuenta no vinculada</AlertTitle>
                    <AlertDescription>
                      Tu perfil aún no está vinculado al servicio. Contacta a
                      soporte por el chat para asociar tu contrato.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {quote.billingStale ? (
                  <Alert icon={Info}>
                    <AlertTitle>Saldo en revisión</AlertTitle>
                    <AlertDescription>
                      No pudimos actualizar la deuda con el servicio ahora.
                      Mostramos el último saldo conocido.
                    </AlertDescription>
                  </Alert>
                ) : null}

                <View className="overflow-hidden rounded-3xl border border-border/50 bg-muted/30 p-4">
                  <Text className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Saldo pendiente total
                  </Text>
                  <Text className="mt-1 text-3xl font-black tracking-tight text-foreground">
                    {debtUsdLabel}
                  </Text>
                  {quote.debtBsFormatted ? (
                    <Text className="text-sm font-bold text-muted-foreground">
                      {quote.debtBsFormatted}
                    </Text>
                  ) : null}
                  {quote.bcvRateDisplay ? (
                    <View className="mt-2 flex-row items-center gap-1 rounded-xl border border-border/50 bg-card/80 px-2.5 py-1">
                      <Text className="text-[11px] text-muted-foreground">
                        Tasa oficial BCV:
                      </Text>
                      <Text className="text-[11px] font-bold text-foreground">
                        {quote.bcvRateDisplay}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {quote.officeClosed ? (
                  <Alert icon={Info}>
                    <AlertTitle>Oficina fuera de horario</AlertTitle>
                    <AlertDescription>
                      Puedes registrar tu pago las 24 horas. La validación
                      humana se realiza en horario de oficina
                      {quote.nextOpenLabel
                        ? ` (próxima apertura: ${quote.nextOpenLabel})`
                        : "."}
                    </AlertDescription>
                  </Alert>
                ) : null}

                <Button
                  className="h-12 min-h-12 w-full flex-row items-center justify-center gap-2 rounded-2xl bg-primary shadow-md shadow-primary/25"
                  onPress={handleOpenPay}
                  accessibilityLabel="Pagar servicio o enviar comprobante">
                  <Icon
                    as={CreditCard}
                    size={16}
                    className="text-primary-foreground"
                  />
                  <Text className="text-xs font-bold uppercase tracking-wider text-primary-foreground">
                    Pagar servicio
                  </Text>
                  <Icon
                    as={ArrowRight}
                    size={16}
                    className="text-primary-foreground"
                  />
                </Button>
              </CardContent>
            </Card>

            <Card className="overflow-hidden border-border/60 bg-card py-0 shadow-md shadow-black/5">
              <View className="h-1 w-full bg-primary" />
              <CardHeader className="gap-2 pt-5">
                <View className="flex-row items-center justify-between">
                  <View className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1">
                    <Text className="text-[10px] font-black uppercase tracking-wider text-primary">
                      Plan contratado
                    </Text>
                  </View>
                  {quote.contractStateLabel ? (
                    <Text className="text-[10px] font-bold uppercase text-muted-foreground">
                      {quote.contractStateLabel}
                    </Text>
                  ) : null}
                </View>

                <CardTitle className="text-xl font-black tracking-tight text-foreground">
                  {quote.serviceLinked && planName
                    ? planName
                    : quote.serviceLinked
                      ? "Plan contratado"
                      : "Sin plan asignado"}
                </CardTitle>
                <CardDescription>
                  {quote.serviceLinked
                    ? "Datos del plan asociados a tu cuenta en el servicio."
                    : "Cuando tu cuenta esté vinculada, verás aquí el plan activo."}
                </CardDescription>
              </CardHeader>

              <CardContent className="gap-4 pb-5">
                <View className="gap-2 rounded-3xl border border-border/60 bg-muted/20 p-4">
                  {zoneName ? (
                    <View className="flex-row items-start justify-between gap-3">
                      <Text className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        Zona
                      </Text>
                      <Text className="flex-1 text-right text-[11px] font-bold text-foreground">
                        {zoneName}
                      </Text>
                    </View>
                  ) : null}
                  {quote.contractStateLabel ? (
                    <View className="flex-row items-start justify-between gap-3">
                      <Text className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        Estado
                      </Text>
                      <Text className="flex-1 text-right text-[11px] font-bold text-foreground">
                        {quote.contractStateLabel}
                      </Text>
                    </View>
                  ) : null}
                  {quote.fechaCorte ? (
                    <View className="flex-row items-start justify-between gap-3">
                      <Text className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        Fecha de corte
                      </Text>
                      <Text className="flex-1 text-right text-[11px] font-bold text-foreground">
                        {quote.fechaCorte}
                      </Text>
                    </View>
                  ) : null}
                  {quote.suscripcion ? (
                    <View className="flex-row items-start justify-between gap-3">
                      <Text className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        Suscripción
                      </Text>
                      <Text className="flex-1 text-right text-[11px] font-bold text-foreground">
                        {quote.suscripcion}
                      </Text>
                    </View>
                  ) : null}
                  {!zoneName &&
                  !quote.contractStateLabel &&
                  !quote.fechaCorte &&
                  !quote.suscripcion ? (
                    <View className="flex-row items-center gap-2">
                      <Icon as={Wifi} size={14} className="text-muted-foreground" />
                      <Text className="text-xs text-muted-foreground">
                        No hay más detalles de plan disponibles por ahora.
                      </Text>
                    </View>
                  ) : null}
                </View>

                {planName ? (
                  <View className="gap-2">
                    <Text className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                      Incluido en tu servicio
                    </Text>
                    {PLAN_BENEFITS.map((benefit) => (
                      <View key={benefit} className="flex-row items-start gap-2.5">
                        <View className="mt-0.5 size-4 items-center justify-center rounded-full bg-emerald-500/20">
                          <Icon
                            as={Check}
                            size={11}
                            className="text-emerald-600 dark:text-emerald-400"
                          />
                        </View>
                        <Text className="flex-1 text-xs leading-relaxed text-foreground">
                          {benefit}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                <Button
                  variant="outline"
                  className="h-11 min-h-11 w-full flex-row items-center justify-center gap-2 rounded-2xl"
                  onPress={() => navigation.navigate("Contrato")}
                  accessibilityLabel="Ver contrato y especificaciones técnicas">
                  <Icon as={FileText} size={15} className="text-muted-foreground" />
                  <Text className="text-xs font-semibold text-foreground">
                    Ver contrato y especificaciones
                  </Text>
                  <Icon as={ArrowRight} size={14} className="text-muted-foreground" />
                </Button>
              </CardContent>
            </Card>

            <View className="gap-2.5">
              <View className="flex-row items-center justify-between px-1">
                <Text className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  Preguntas frecuentes
                </Text>
                <Pressable
                  onPress={() => navigation.navigate("Ayuda")}
                  accessibilityRole="button"
                  accessibilityLabel="Ver todas las preguntas frecuentes"
                  className="min-h-11 flex-row items-center gap-1 px-1">
                  <Text className="text-xs font-bold text-primary">Ver todas</Text>
                  <Icon as={ChevronRight} size={14} className="text-primary" />
                </Pressable>
              </View>

              {(faqQuery.data ?? []).map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => navigation.navigate("Ayuda", { faqId: item.id })}
                  accessibilityRole="button"
                  accessibilityLabel={item.question}
                  className="min-h-14 flex-row items-center gap-3 rounded-3xl border border-border/60 bg-card px-3.5 py-3 shadow-sm shadow-black/5 active:bg-muted/40">
                  <View className="size-10 items-center justify-center rounded-full bg-primary/10">
                    <Icon as={HelpCircle} size={16} className="text-primary" />
                  </View>
                  <Text className="flex-1 text-sm font-semibold text-foreground">
                    {item.question}
                  </Text>
                  <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
                </Pressable>
              ))}
            </View>

            <View className="items-center gap-1 py-4">
              <Text className="text-[11px] font-bold text-muted-foreground">
                {organizationLegalName} · Red de Fibra Óptica FTTH
              </Text>
              <Text className="text-[10px] text-muted-foreground/70">
                Cobertura de tu proveedor. Estabilidad garantizada por fibra
                directa.
              </Text>
            </View>
          </View>
        ) : null}
      </ScreenState>
    </ScrollView>
  );
};
