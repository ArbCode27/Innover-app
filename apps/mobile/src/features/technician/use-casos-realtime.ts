import { useAuthSession } from "@/features/auth/auth-session";
import { useChannelLiveStore } from "@/features/chat/channel-live-store";
import { getIsOnline } from "@/lib/network";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { AppState } from "react-native";

export const technicianQueueKey = (employeeId: string | null) =>
  ["technician-queue", employeeId] as const;

export const technicianResolvedKey = (employeeId: string | null) =>
  ["technician-resolved", employeeId] as const;

export const technicianCasoKey = (
  employeeId: string | null,
  casoId: string | undefined,
) => ["technician-caso", employeeId, casoId] as const;

export const supervisorTeamKey = (userId: string | null | undefined) =>
  ["supervisor-team", userId] as const;

export const supervisorTicketKey = (
  userId: string | null | undefined,
  casoId: string | undefined,
) => ["supervisor-ticket", userId, casoId] as const;

/**
 * Un solo poll de respaldo para colas de campo (técnico / supervisor).
 * Montar desde SessionServices — no desde cada tab — para evitar intervalos duplicados.
 * Con Realtime live, `useAppChannelRealtime` ya invalida las queries.
 */
export const useFieldQueuePollBackup = () => {
  const queryClient = useQueryClient();
  const { session, profile } = useAuthSession();
  const isLive = useChannelLiveStore((state) => state.isLive);
  const role = profile?.role;
  const enabled =
    role === "technician" || role === "supervisor"
      ? Boolean(
          role === "technician"
            ? profile?.technicianId
            : profile?.supervisorId || profile?.userId,
        )
      : false;

  React.useEffect(() => {
    if (!enabled) {
      return;
    }

    if (isLive && session?.realtime) {
      return;
    }

    const timer = setInterval(() => {
      if (AppState.currentState !== "active" || !getIsOnline()) {
        return;
      }
      if (role === "technician") {
        void queryClient.invalidateQueries({ queryKey: ["technician-queue"] });
        void queryClient.invalidateQueries({
          queryKey: ["technician-resolved"],
        });
      } else if (role === "supervisor") {
        void queryClient.invalidateQueries({ queryKey: ["supervisor-team"] });
      }
    }, 60_000);

    return () => {
      clearInterval(timer);
    };
  }, [enabled, isLive, queryClient, role, session?.realtime]);
};

/**
 * @deprecated El poll vive en `useFieldQueuePollBackup` (SessionServices).
 * No-op para no duplicar intervalos si alguna pantalla aún lo importa.
 */
export const useTechnicianCasosRealtime = (_employeeId: string | null) => {
  // Poll único: useFieldQueuePollBackup
};
