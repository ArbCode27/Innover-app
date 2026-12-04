import { useAuthSession } from "@/features/auth/auth-session";
import { useIncidentAlertBannerStore } from "@/features/supervisor/incident-alert-banner-store";
import { createAppRealtimeClient } from "@/lib/app-realtime-client";
import { safeHaptics } from "@/lib/haptics";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { AppState, type AppStateStatus } from "react-native";

export type RealtimeConnectionStatus =
  | "connected"
  | "connecting"
  | "polling"
  | "disconnected";

export const useSupervisorIncidentsRealtime = (organizationId?: string | null) => {
  const queryClient = useQueryClient();
  const { session } = useAuthSession();
  const showBanner = useIncidentAlertBannerStore((state) => state.showBanner);

  const [status, setStatus] = React.useState<RealtimeConnectionStatus>("connecting");
  const isLive = status === "connected";
  const isLiveRef = React.useRef(isLive);

  const orgId = organizationId || session?.organization.id || null;

  React.useEffect(() => {
    isLiveRef.current = isLive;
  }, [isLive]);

  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (!orgId) {
      timer = setTimeout(() => setStatus("polling"), 0);
      return () => clearTimeout(timer);
    }

    let supabase: SupabaseClient | null = null;

    try {
      if (session?.realtime) {
        supabase = createAppRealtimeClient(session.realtime);
      } else {
        supabase = getSupabaseBrowserClient();
      }
    } catch (err) {
      if (__DEV__) {
        console.warn("[realtime-incidents] cliente supabase no disponible, usando polling:", err);
      }
      timer = setTimeout(() => setStatus("polling"), 0);
    }

    if (!supabase) {
      timer = setTimeout(() => setStatus("polling"), 0);
      return () => clearTimeout(timer);
    }

    let channel: RealtimeChannel | null = null;
    let cancelled = false;

    const channelName = `crm-incidents-${orgId}`;

    let invalidateTimer: ReturnType<typeof setTimeout> | null = null;
    let invalidateQueued = false;
    const silentInvalidate = () => {
      if (invalidateTimer) {
        invalidateQueued = true;
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: ["supervisor-incidents"],
        exact: false,
      });
      invalidateTimer = setTimeout(() => {
        invalidateTimer = null;
        if (!invalidateQueued) {
          return;
        }
        invalidateQueued = false;
        void queryClient.invalidateQueries({
          queryKey: ["supervisor-incidents"],
          exact: false,
        });
      }, 500);
    };

    channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pon_incident_alerts",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          silentInvalidate();
        },
      )
      .on(
        "broadcast",
        { event: "incident_push" },
        (payload) => {
          silentInvalidate();
          const p = (payload?.payload || {}) as {
            title?: string;
            body?: string;
            board?: number;
            port?: number;
            severity?: "critical" | "warning" | "normal";
          };
          void safeHaptics.error();
          showBanner({
            title: p.title || `Alerta PON: Tarjeta ${p.board ?? "?"} • Puerto ${p.port ?? "?"}`,
            body: p.body || "Corte masivo o degradación crítica detectada en la red FTTH.",
            board: p.board,
            port: p.port,
            severity: p.severity || "critical",
          });
        },
      )
      .on(
        "broadcast",
        { event: "incident_resolved" },
        (payload) => {
          silentInvalidate();
          const p = (payload?.payload || {}) as {
            title?: string;
            body?: string;
            board?: number;
            port?: number;
          };
          void safeHaptics.success();
          showBanner({
            title: p.title || `Red normalizada: Tarjeta ${p.board ?? "?"} • Puerto ${p.port ?? "?"}`,
            body: p.body || "El servicio ha sido restaurado y los parámetros ópticos están en rango.",
            board: p.board,
            port: p.port,
            severity: "normal",
          });
        },
      );

    channel.subscribe((subStatus) => {
      if (cancelled) return;
      if (subStatus === "SUBSCRIBED") {
        isLiveRef.current = true;
        setStatus("connected");
      } else if (subStatus === "CHANNEL_ERROR" || subStatus === "TIMED_OUT") {
        isLiveRef.current = false;
        setStatus("polling");
      } else if (subStatus === "CLOSED") {
        isLiveRef.current = false;
        setStatus("disconnected");
      }
    });

    // Fallback de polling periódico cuando realtime no está conectado.
    // Lee el ref: meter `isLive` en las deps desuscribía el canal al conectar.
    const pollInterval = setInterval(() => {
      if (!isLiveRef.current && AppState.currentState === "active") {
        silentInvalidate();
      }
    }, 60_000);

    const handleAppState = (next: AppStateStatus) => {
      if (next === "active") {
        silentInvalidate();
      }
    };
    const appSub = AppState.addEventListener("change", handleAppState);

    return () => {
      cancelled = true;
      appSub.remove();
      clearInterval(pollInterval);
      if (invalidateTimer) {
        clearTimeout(invalidateTimer);
      }
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [orgId, queryClient, session?.realtime, showBanner]);

  return { isLive, status };
};
