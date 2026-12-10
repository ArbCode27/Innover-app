import { useGlassTabBarClearance } from "@/components/glass-tab-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { useAuthSession } from "@/features/auth/auth-session";
import {
  acknowledgeSupervisorIncident,
  fetchSupervisorIncidents,
  resolveSupervisorIncident,
  simulateSupervisorPushAlert,
} from "@/features/supervisor/incidents-gateway";
import { useSupervisorIncidentsRealtime } from "@/features/supervisor/use-supervisor-incidents-realtime";
import { safeHaptics } from "@/lib/haptics";
import { QUERY_STALE } from "@/lib/query-policy";
import { cn } from "@/lib/utils";
import type {
  PonDisconnectedClient,
  PonIncident,
  PonIncidentMetrics,
  PonPortSummary,
} from "@/types/domain";
import type { RouteProp } from "@react-navigation/native";
import { useRoute } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  Gauge,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Users,
  WifiOff,
  ZapOff,
} from "lucide-react-native";
import * as React from "react";
import {
  Animated,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type RouteParams = {
  board?: number;
  port?: number;
};

// ==========================================
// COMPONENTES AUXILIARES
// ==========================================

const IncidentsExecutiveHeader = ({
  isLive,
  realtimeStatus,
  isRefreshing,
  onRefresh,
  onSimulate,
}: {
  isLive: boolean;
  realtimeStatus: string;
  isRefreshing: boolean;
  onRefresh: () => void;
  onSimulate: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const spinAnim = React.useMemo(() => new Animated.Value(0), []);

  React.useEffect(() => {
    if (isRefreshing) {
      Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: Platform.OS !== "web",
        }),
      ).start();
    } else {
      spinAnim.stopAnimation();
      spinAnim.setValue(0);
    }
  }, [isRefreshing, spinAnim]);

  const spin = React.useMemo(
    () =>
      spinAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "360deg"],
      }),
    [spinAnim],
  );

  return (
    <View
      style={{ paddingTop: Math.max(insets.top, 16) + 4 }}
      className="gap-2.5 border-b border-border/70 bg-card px-4 pb-3"
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text
            variant="h3"
            className="text-lg font-bold tracking-tight text-foreground"
          >
            Centro de Incidencias PON
          </Text>
          <Text className="text-xs text-muted-foreground">
            Monitoreo en tiempo real de infraestructura FTTH
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          {__DEV__ ? (
            <Button
              variant="outline"
              size="sm"
              onPress={onSimulate}
              accessibilityLabel="Simular alerta push de incidencia"
              className="min-h-10 h-10 px-2.5"
            >
              <Icon as={Radio} size={15} className="text-priority-high" />
              <Text className="text-xs font-semibold">Simular</Text>
            </Button>
          ) : null}

          <Button
            variant="outline"
            size="sm"
            onPress={onRefresh}
            disabled={isRefreshing}
            accessibilityLabel="Actualizar incidencias de red"
            className="min-h-11 min-w-11 h-11 w-11 p-0"
          >
            <Animated.View style={{ transform: [{ rotate: spin }] }}>
              <Icon as={RefreshCw} size={16} className="text-foreground" />
            </Animated.View>
          </Button>
        </View>
      </View>

      {/* Chip de estado de conexión en vivo */}
      <View className="flex-row items-center gap-2">
        <View
          className={cn(
            "flex-row items-center gap-1.5 rounded-full border px-2.5 py-0.5",
            isLive
              ? "border-priority-low/40 bg-priority-low/10"
              : realtimeStatus === "polling"
                ? "border-priority-high/40 bg-priority-high/10"
                : "border-border bg-muted/60",
          )}
        >
          <View
            className={cn(
              "size-2 rounded-full",
              isLive
                ? "animate-pulse bg-priority-low"
                : realtimeStatus === "polling"
                  ? "bg-priority-high"
                  : "bg-muted-foreground",
            )}
          />
          <Text
            className={cn(
              "text-xs font-semibold",
              isLive
                ? "text-priority-low"
                : realtimeStatus === "polling"
                  ? "text-priority-high"
                  : "text-muted-foreground",
            )}
          >
            {isLive
              ? "En Vivo · Realtime Conectado"
              : realtimeStatus === "polling"
                ? "Modo Polling Activo"
                : "Reconectando canal..."}
          </Text>
        </View>
      </View>
    </View>
  );
};

const IncidentsMetricsGrid = ({
  metrics,
}: {
  metrics: PonIncidentMetrics;
}) => {
  return (
    <View className="gap-2.5 px-4 pt-3">
      <View className="flex-row gap-2.5">
        {/* Abonados Desconectados */}
        <Card className="flex-1 gap-2 border-destructive/30 bg-destructive/10 p-3.5 shadow-none">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-bold text-destructive">
              Desconectados
            </Text>
            <Icon as={Users} size={16} className="text-destructive" />
          </View>
          <Text className="text-2xl font-black text-destructive">
            {metrics.totalOffline}
          </Text>
          <Text className="text-[11px] text-destructive/80" numberOfLines={1}>
            Abonados sin enlace
          </Text>
        </Card>

        {/* Cortes de Fibra (LOS) */}
        <Card className="flex-1 gap-2 border-destructive/20 bg-card p-3.5 shadow-none">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-foreground">
              Cortes Fibra
            </Text>
            <Icon as={ZapOff} size={16} className="text-destructive" />
          </View>
          <Text className="text-2xl font-black text-destructive">
            {metrics.totalLos}
          </Text>
          <Text className="text-[11px] text-muted-foreground" numberOfLines={1}>
            LOS (Sin luz óptica)
          </Text>
        </Card>
      </View>

      <View className="flex-row gap-2.5">
        {/* Potencia Crítica */}
        <Card className="flex-1 gap-2 border-priority-high/30 bg-card p-3.5 shadow-none">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-foreground">
              Potencia Crítica
            </Text>
            <Icon as={Gauge} size={16} className="text-priority-high" />
          </View>
          <Text className="text-2xl font-black text-priority-high">
            {metrics.totalAlteredPower}
          </Text>
          <Text className="text-[11px] text-muted-foreground" numberOfLines={1}>
            Atenuación ≤ -29 dBm
          </Text>
        </Card>

        {/* Puertos en Alerta */}
        <Card className="flex-1 gap-2 border-border bg-card p-3.5 shadow-none">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-foreground">
              Puertos en Alerta
            </Text>
            <Icon as={Cpu} size={16} className="text-primary" />
          </View>
          <Text className="text-2xl font-black text-foreground">
            {metrics.totalPortsInAlert}
          </Text>
          <Text className="text-[11px] text-muted-foreground" numberOfLines={1}>
            Puertos PON afectados
          </Text>
        </Card>
      </View>
    </View>
  );
};

const PonPortFilterChips = ({
  ports,
  selectedBoard,
  selectedPort,
  totalOffline,
  onSelect,
}: {
  ports: PonPortSummary[];
  selectedBoard: number | null;
  selectedPort: number | null;
  totalOffline: number;
  onSelect: (board: number | null, port: number | null) => void;
}) => {
  const isAllSelected = selectedBoard == null && selectedPort == null;

  return (
    <View className="gap-2 pt-2">
      <View className="flex-row items-center justify-between px-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Filtro por Tarjeta y Puerto PON
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        {/* Opción Todos */}
        <Pressable
          onPress={() => {
            void safeHaptics.selection();
            onSelect(null, null);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: isAllSelected }}
          accessibilityLabel={`Ver todos los puertos, ${totalOffline} desconectados`}
          className={cn(
            "min-h-11 flex-row items-center gap-2 rounded-xl border px-3.5 py-2",
            isAllSelected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card active:bg-secondary",
          )}
        >
          <Icon
            as={Server}
            size={14}
            className={isAllSelected ? "text-primary-foreground" : "text-muted-foreground"}
          />
          <Text
            className={cn(
              "text-xs font-bold",
              isAllSelected ? "text-primary-foreground" : "text-foreground",
            )}
          >
            Todos ({totalOffline})
          </Text>
        </Pressable>

        {/* Chips de puertos específicos */}
        {ports.map((p) => {
          const isSelected =
            selectedBoard === p.board && selectedPort === p.port;
          const isHealthy = p.healthRatio >= 85;
          const isCritical = p.healthRatio < 60 || p.hasActiveAlert;

          return (
            <Pressable
              key={`port-${p.board}-${p.port}`}
              onPress={() => {
                void safeHaptics.selection();
                onSelect(p.board, p.port);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Tarjeta ${p.board} Puerto ${p.port}, ${p.affected} afectados, salud ${p.healthRatio} por ciento`}
              className={cn(
                "min-h-11 flex-col justify-center rounded-xl border px-3 py-1.5",
                isSelected
                  ? "border-primary bg-secondary/90 ring-2 ring-primary/40"
                  : p.hasActiveAlert
                    ? "border-destructive/40 bg-card active:bg-secondary"
                    : "border-border bg-card active:bg-secondary",
              )}
            >
              <View className="flex-row items-center gap-1.5">
                {p.hasActiveAlert ? (
                  <View className="size-2 rounded-full bg-destructive" />
                ) : null}
                <Text
                  className={cn(
                    "text-xs font-bold",
                    isSelected ? "text-foreground" : "text-foreground",
                  )}
                >
                  T{p.board} : P{p.port}
                </Text>
                <Badge
                  variant={p.affected > 0 ? "destructive" : "secondary"}
                  className="h-4 px-1"
                >
                  <Text className="text-[10px] font-bold">
                    {p.affected}
                  </Text>
                </Badge>
              </View>

              {/* Barra de progreso de salud en miniatura */}
              <View className="mt-1 flex-row items-center gap-1.5">
                <View className="h-1.5 w-10 overflow-hidden rounded-full bg-muted">
                  <View
                    style={{ width: `${Math.min(100, Math.max(5, p.healthRatio))}%` }}
                    className={cn(
                      "h-full rounded-full",
                      isCritical
                        ? "bg-destructive"
                        : isHealthy
                          ? "bg-priority-low"
                          : "bg-priority-high",
                    )}
                  />
                </View>
                <Text className="text-[10px] font-medium text-muted-foreground">
                  {p.healthRatio}%
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const PonStatusFilterChips = ({
  status,
  onSelect,
}: {
  status: string;
  onSelect: (status: string) => void;
}) => {
  const options = [
    { key: "all", label: "Todos" },
    { key: "LOS", label: "LOS (Corte)" },
    { key: "Potencia alterada", label: "Potencia alterada" },
    { key: "Power fail", label: "Fallo de energía" },
    { key: "Offline", label: "Sin conexión" },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 6, paddingTop: 6 }}
    >
      {options.map((opt) => {
        const isSelected = status === opt.key;
        return (
          <Pressable
            key={opt.key}
            onPress={() => {
              void safeHaptics.selection();
              onSelect(opt.key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`Filtrar por estado ${opt.label}`}
            className={cn(
              "min-h-11 flex-row items-center rounded-lg border px-3 py-1",
              isSelected
                ? "border-primary bg-primary/10"
                : "border-border bg-card active:bg-secondary",
            )}
          >
            <Text
              className={cn(
                "text-xs font-semibold",
                isSelected ? "text-primary" : "text-muted-foreground",
              )}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

type PonPortSection = {
  key: string;
  board: number;
  port: number;
  data: PonDisconnectedClient[];
};

const PonSectionHeader = ({
  board,
  port,
  count,
}: {
  board: number;
  port: number;
  count: number;
}) => {
  return (
    <View className="flex-row items-center justify-between px-4 pb-1 pt-3.5">
      <View className="flex-row items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5">
        <Icon as={Server} size={12} className="text-primary" />
        <Text className="text-xs font-bold text-primary">
          Tarjeta {board} · Puerto {port}
        </Text>
      </View>
      <Text className="text-[11px] font-semibold text-muted-foreground">
        {count} {count === 1 ? "abonado afectado" : "abonados afectados"}
      </Text>
    </View>
  );
};

const PonClientCard = ({
  client,
}: {
  client: PonDisconnectedClient;
}) => {
  const isLos = client.incidentType === "LOS";
  const isAlteredPower = client.incidentType === "Potencia alterada";
  const isPowerFail = client.incidentType === "Power fail";

  const statusLabel = client.status || client.incidentType;

  return (
    <Card className="flex-row items-center justify-between border-border/80 bg-card px-3.5 py-2.5 shadow-none">
      {/* Información del Cliente: Nombre y Tiempo Desconectado */}
      <View className="min-w-0 flex-1 pr-3 gap-1">
        <Text
          variant="h4"
          className="text-sm font-bold text-foreground"
          numberOfLines={1}
        >
          {client.name}
        </Text>
        <View className="flex-row items-center gap-1.5">
          <Icon as={Clock} size={12} className="text-muted-foreground" />
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            Desconectado: {client.durationText}
          </Text>
        </View>
      </View>

      {/* Status en la OLT */}
      <View className="items-end gap-1">
        <Badge
          variant={isLos ? "destructive" : isAlteredPower ? "secondary" : "outline"}
          className={cn(
            "flex-row items-center gap-1 px-2 py-0.5",
            isLos && "border-destructive/30 bg-destructive/15",
            isAlteredPower && "border-priority-high/30 bg-priority-high/15",
            isPowerFail && "border-border bg-secondary",
          )}
        >
          <Icon
            as={isLos ? ZapOff : isAlteredPower ? Activity : WifiOff}
            size={11}
            className={cn(
              isLos && "text-destructive",
              isAlteredPower && "text-priority-high",
              isPowerFail && "text-muted-foreground",
              !isLos && !isAlteredPower && !isPowerFail && "text-muted-foreground",
            )}
          />
          <Text
            className={cn(
              "text-xs font-bold",
              isLos && "text-destructive",
              isAlteredPower && "text-priority-high",
              isPowerFail && "text-secondary-foreground",
              !isLos && !isAlteredPower && !isPowerFail && "text-foreground",
            )}
          >
            {statusLabel}
          </Text>
        </Badge>
        {client.rxSignal != null ? (
          <Text className="text-[10px] font-mono text-muted-foreground">
            {client.rxSignal.toFixed(1)} dBm
          </Text>
        ) : null}
      </View>
    </Card>
  );
};

const PonContingencyBar = ({
  incident,
  isAcknowledging,
  onAcknowledge,
  onResolve,
}: {
  incident: PonIncident;
  isAcknowledging: boolean;
  onAcknowledge: (incidentId: string) => void;
  onResolve: (board: number, port: number) => void;
}) => {
  const isAcknowledged = Boolean(incident.acknowledgedAt);

  return (
    <View className="border-t border-destructive/40 bg-card p-3 shadow-2xl shadow-black/30">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2.5">
          <View className="size-8 items-center justify-center rounded-full bg-destructive/15">
            <Icon as={Flame} size={18} className="text-destructive" />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>
              Contingencia Activa · T{incident.board}:P{incident.port}
            </Text>
            <Text className="text-[11px] text-muted-foreground" numberOfLines={1}>
              {incident.affectedCount} clientes afectados · {incident.durationText}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1.5">
          {!isAcknowledged ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isAcknowledging}
              onPress={() => onAcknowledge(incident.id)}
              accessibilityLabel="Reconocer alerta por gerencia"
              className="min-h-11 h-11 border-border px-3"
            >
              <Text className="text-xs font-semibold">Reconocer</Text>
            </Button>
          ) : (
            <Badge variant="secondary" className="h-8 gap-1 px-2">
              <Icon as={Check} size={12} className="text-priority-low" />
              <Text className="text-[11px] font-semibold text-priority-low">
                Reconocida
              </Text>
            </Badge>
          )}

          <Button
            variant="default"
            size="sm"
            onPress={() => onResolve(incident.board, incident.port)}
            accessibilityLabel="Marcar contingencia como resuelta y normalizada"
            className="min-h-11 h-11 bg-priority-low px-3 active:bg-priority-low/90"
          >
            <Icon as={CheckCircle2} size={15} className="text-white" />
            <Text className="text-xs font-bold text-white">Normalizar</Text>
          </Button>
        </View>
      </View>
    </View>
  );
};

const PonEmptyState = ({
  hasFilters,
  onResetFilters,
}: {
  hasFilters: boolean;
  onResetFilters: () => void;
}) => {
  return (
    <View className="items-center justify-center gap-3 py-16 px-6">
      <View className="size-16 items-center justify-center rounded-full border border-priority-low/30 bg-priority-low/10">
        <Icon as={ShieldCheck} size={36} className="text-priority-low" />
      </View>
      <Text
        variant="h4"
        className="text-center text-lg font-bold text-foreground"
      >
        Red FTTH 100% Operativa
      </Text>
      <Text className="max-w-xs text-center text-xs text-muted-foreground">
        No se registran caídas de fibra (LOS) ni abonados con degradación óptica
        en este momento.
      </Text>
      {hasFilters ? (
        <Button
          variant="outline"
          size="sm"
          onPress={onResetFilters}
          accessibilityLabel="Limpiar filtros y ver todos los puertos"
          className="mt-2 min-h-11 px-4"
        >
          <Text className="text-xs font-semibold">Ver Todos los Puertos</Text>
        </Button>
      ) : null}
    </View>
  );
};

const IncidentsSkeletonLoader = () => {
  return (
    <View className="gap-4 p-4" accessibilityLabel="Cargando incidencias de red">
      <View className="flex-row gap-3">
        <Skeleton className="h-24 flex-1 rounded-xl" />
        <Skeleton className="h-24 flex-1 rounded-xl" />
      </View>
      <View className="flex-row gap-3">
        <Skeleton className="h-24 flex-1 rounded-xl" />
        <Skeleton className="h-24 flex-1 rounded-xl" />
      </View>
      <Skeleton className="h-10 w-full rounded-xl" />
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-36 w-full rounded-xl" />
    </View>
  );
};

// ==========================================
// PANTALLA PRINCIPAL
// ==========================================

export const SupervisorIncidentsScreen = () => {
  const { session, profile } = useAuthSession();
  const queryClient = useQueryClient();
  const glassClearance = useGlassTabBarClearance();
  const route = useRoute<RouteProp<{ params?: RouteParams }, "params">>();

  // Filtros de navegación
  const routeBoard = route.params?.board ?? null;
  const routePort = route.params?.port ?? null;

  const [customFilter, setCustomFilter] = React.useState<{
    board: number | null;
    port: number | null;
    routeKey: string;
  } | null>(null);

  const routeKey = `${routeBoard}-${routePort}`;
  const isCustom = customFilter != null && customFilter.routeKey === routeKey;

  const selectedBoard = isCustom ? customFilter.board : routeBoard;
  const selectedPort = isCustom ? customFilter.port : routePort;

  const [selectedStatus, setSelectedStatus] = React.useState<string>("all");

  const handleSelectPort = (board: number | null, port: number | null) => {
    setCustomFilter({ board, port, routeKey });
  };

  // Estados de diálogo y acciones
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [isAcknowledging, setIsAcknowledging] = React.useState(false);
  const [resolveTarget, setResolveTarget] = React.useState<{
    board: number;
    port: number;
  } | null>(null);

  // Suscripción Supabase Realtime
  const { isLive, status: realtimeStatus } = useSupervisorIncidentsRealtime(
    session?.organization.id,
  );

  // Consulta de datos de incidencias
  const query = useQuery({
    queryKey: [
      "supervisor-incidents",
      profile?.userId,
      selectedBoard,
      selectedPort,
      selectedStatus,
    ],
    queryFn: () =>
      fetchSupervisorIncidents(profile, {
        board: selectedBoard ?? undefined,
        port: selectedPort ?? undefined,
        status: selectedStatus,
      }),
    enabled: profile?.role === "supervisor",
    staleTime: QUERY_STALE.supervisorIncidents,
    placeholderData: (previous) => previous,
  });

  const handleManualRefresh = async () => {
    void safeHaptics.impactLight();
    setIsRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSimulateAlert = async () => {
    void safeHaptics.impactMedium();
    await simulateSupervisorPushAlert(profile, 1, 3);
    setCustomFilter({ board: 1, port: 3, routeKey });
    await queryClient.invalidateQueries({
      queryKey: ["supervisor-incidents"],
    });
  };

  const handleAcknowledge = async (incidentId: string) => {
    void safeHaptics.impactMedium();
    setIsAcknowledging(true);
    try {
      await acknowledgeSupervisorIncident(profile, incidentId);
      await queryClient.invalidateQueries({
        queryKey: ["supervisor-incidents"],
      });
      void safeHaptics.success();
    } finally {
      setIsAcknowledging(false);
    }
  };

  const handleConfirmResolve = async () => {
    if (!resolveTarget) return;
    void safeHaptics.impactHeavy();
    try {
      await resolveSupervisorIncident(
        profile,
        resolveTarget.board,
        resolveTarget.port,
      );
      setResolveTarget(null);
      await queryClient.invalidateQueries({
        queryKey: ["supervisor-incidents"],
      });
      void safeHaptics.success();
    } catch (error) {
      console.warn("Fallo al normalizar incidencia:", error);
    }
  };

  const data = query.data;
  const metrics: PonIncidentMetrics = data?.metrics ?? {
    totalOnus: 0,
    totalOnline: 0,
    totalLos: 0,
    totalAlteredPower: 0,
    totalPowerFail: 0,
    totalOffline: 0,
    totalPortsInAlert: 0,
  };

  const clients = React.useMemo(
    () => data?.disconnectedClients ?? [],
    [data?.disconnectedClients],
  );
  const portsSummary = data?.portsSummary ?? [];
  const activeIncidents = React.useMemo(
    () => data?.incidents ?? [],
    [data?.incidents],
  );

  // Agrupación de abonados dividida por Tarjeta y Puerto
  const sections = React.useMemo<PonPortSection[]>(() => {
    const map = new Map<string, PonPortSection>();
    for (const client of clients) {
      const key = `${client.board}-${client.port}`;
      let sec = map.get(key);
      if (!sec) {
        sec = {
          key,
          board: client.board,
          port: client.port,
          data: [],
        };
        map.set(key, sec);
      }
      sec.data.push(client);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.board !== b.board) return a.board - b.board;
      return a.port - b.port;
    });
  }, [clients]);

  // Incidencia activa correspondiente al puerto actual (o la primera si se ve todos)
  const activeIncidentForSelection = React.useMemo(() => {
    if (selectedBoard != null && selectedPort != null) {
      return (
        activeIncidents.find(
          (inc) =>
            inc.board === selectedBoard &&
            inc.port === selectedPort &&
            inc.status === "active",
        ) ?? null
      );
    }
    return activeIncidents[0] ?? null;
  }, [activeIncidents, selectedBoard, selectedPort]);

  const hasActiveFilters =
    selectedBoard != null || selectedPort != null || selectedStatus !== "all";

  return (
    <View className="flex-1 bg-background">
      {/* Cabecera Ejecutiva */}
      <IncidentsExecutiveHeader
        isLive={isLive}
        realtimeStatus={realtimeStatus}
        isRefreshing={isRefreshing}
        onRefresh={handleManualRefresh}
        onSimulate={handleSimulateAlert}
      />

      {query.isPending && !query.data ? (
        <IncidentsSkeletonLoader />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => String(item.id)}
          stickySectionHeadersEnabled={false}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleManualRefresh}
              tintColor="hsl(var(--primary))"
            />
          }
          contentContainerStyle={{
            paddingBottom: glassClearance + (activeIncidentForSelection ? 70 : 20),
          }}
          ListHeaderComponent={
            <View className="gap-3 pb-2">
              {/* Tarjetas de Métricas KPI */}
              <IncidentsMetricsGrid metrics={metrics} />

              {/* Selector horizontal de Tarjeta y Puerto PON */}
              <PonPortFilterChips
                ports={portsSummary}
                selectedBoard={selectedBoard}
                selectedPort={selectedPort}
                totalOffline={metrics.totalOffline}
                onSelect={handleSelectPort}
              />

              {/* Selector de estado de incidencia */}
              <PonStatusFilterChips
                status={selectedStatus}
                onSelect={setSelectedStatus}
              />

              {/* Título de la sección de abonados */}
              <View className="flex-row items-center justify-between px-4 pt-2">
                <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {selectedBoard != null && selectedPort != null
                    ? `Abonados en T${selectedBoard} : P${selectedPort} (${clients.length})`
                    : `Abonados con Afectación Óptica (${clients.length})`}
                </Text>
                {hasActiveFilters ? (
                  <Pressable
                    onPress={() => {
                      void safeHaptics.selection();
                      handleSelectPort(null, null);
                      setSelectedStatus("all");
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Restablecer filtros"
                  >
                    <Text className="text-xs font-semibold text-primary">
                      Restablecer
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            <PonEmptyState
              hasFilters={hasActiveFilters}
              onResetFilters={() => {
                handleSelectPort(null, null);
                setSelectedStatus("all");
              }}
            />
          }
          renderSectionHeader={({ section }) => (
            <PonSectionHeader
              board={section.board}
              port={section.port}
              count={section.data.length}
            />
          )}
          renderItem={({ item }) => (
            <View className="px-4 py-1">
              <PonClientCard client={item} />
            </View>
          )}
        />
      )}

      {/* Banner flotante inferior de Contingencia Activa */}
      {activeIncidentForSelection ? (
        <View
          style={{ bottom: glassClearance }}
          className="absolute left-0 right-0 z-40"
        >
          <PonContingencyBar
            incident={activeIncidentForSelection}
            isAcknowledging={isAcknowledging}
            onAcknowledge={handleAcknowledge}
            onResolve={(board, port) => setResolveTarget({ board, port })}
          />
        </View>
      ) : null}

      {/* Diálogo de Confirmación para Marcar Incidencia Normalizada */}
      <AlertDialog
        open={Boolean(resolveTarget)}
        onOpenChange={(open) => {
          if (!open) setResolveTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar Servicio Normalizado?</AlertDialogTitle>
            <AlertDialogDescription>
              {resolveTarget
                ? `Se marcará la contingencia en Tarjeta ${resolveTarget.board} · Puerto ${resolveTarget.port} como resuelta. Los abonados volverán a estado operativo.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancelar</Text>
            </AlertDialogCancel>
            <AlertDialogAction
              onPress={handleConfirmResolve}
              className="bg-priority-low active:bg-priority-low/90"
            >
              <Text className="text-white">Confirmar Normalización</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  );
};
