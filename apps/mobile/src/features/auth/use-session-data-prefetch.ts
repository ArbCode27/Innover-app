import { useAuthSession } from "@/features/auth/auth-session";
import { loadMergedChatSnapshot } from "@/features/chat/app-chat-gateway";
import {
  CHAT_QUERY_KEY,
  customerTicketsQueryKey,
} from "@/features/chat/chat-cache";
import { fetchContractSnapshot } from "@/features/customer/account-quote-gateway";
import {
  CUSTOMER_HOME_QUERY_KEY,
  fetchHomeBootstrap,
} from "@/features/customer/home-gateway";
import {
  fetchPayBootstrap,
  PAY_BOOTSTRAP_QUERY_KEY,
  seedPayBootstrapCaches,
} from "@/features/customer/pay-bootstrap-gateway";
import { fetchCustomerPayments } from "@/features/customer/payments-gateway";
import { fetchCustomerTickets } from "@/features/customer/ticket-gateway";
import {
  fetchSupervisorMetrics,
  fetchTeamSnapshot,
} from "@/features/supervisor/supervisor-gateway";
import {
  fetchTechnicianQueue,
  fetchTechnicianResolved,
} from "@/features/technician/technician-gateway";
import {
  supervisorTeamKey,
  technicianQueueKey,
  technicianResolvedKey,
} from "@/features/technician/use-casos-realtime";
import { TimeoutError } from "@/lib/api-client";
import { getIsOnline } from "@/lib/network";
import { QUERY_STALE } from "@/lib/query-policy";
import type { AccountQuote, AppProfile } from "@/types/domain";
import type { ChatSnapshot } from "@/types/app-channel";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

const warmChatSnapshot = (
  queryClient: ReturnType<typeof useQueryClient>,
) => {
  if (!getIsOnline()) {
    return;
  }
  void queryClient.ensureQueryData({
    queryKey: CHAT_QUERY_KEY,
    queryFn: async () => {
      const current = queryClient.getQueryData<ChatSnapshot>(CHAT_QUERY_KEY);
      return loadMergedChatSnapshot(current);
    },
    staleTime: QUERY_STALE.chatPolling,
    retry: (failureCount, error) => {
      if (error instanceof TimeoutError) {
        return failureCount < 1;
      }
      return failureCount < 1;
    },
  });
};

const warmCustomer = (
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string,
) => {
  const warmHome = async () => {
    await queryClient.prefetchQuery({
      queryKey: CUSTOMER_HOME_QUERY_KEY,
      queryFn: async () => {
        const bootstrap = await fetchHomeBootstrap();
        queryClient.setQueryData(["account-quote"], bootstrap.quote);
        queryClient.setQueryData(
          ["customer-open-ticket", userId],
          bootstrap.activeTicket,
        );
        return bootstrap;
      },
      staleTime: QUERY_STALE.home,
    });
  };

  const warmSecondary = () => {
    if (!getIsOnline()) {
      return;
    }

    void queryClient.ensureQueryData({
      queryKey: ["contract-snapshot"],
      queryFn: fetchContractSnapshot,
      staleTime: QUERY_STALE.contract,
    });

    void queryClient.ensureQueryData({
      queryKey: ["customer-payments"],
      queryFn: fetchCustomerPayments,
      staleTime: QUERY_STALE.payments,
    });

    void queryClient.ensureQueryData({
      queryKey: customerTicketsQueryKey(userId),
      queryFn: () => fetchCustomerTickets(),
      staleTime: QUERY_STALE.customerTickets,
    });

    void queryClient.ensureQueryData({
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

    warmChatSnapshot(queryClient);
  };

  return { warmHome, warmSecondary };
};

const warmTechnician = (
  queryClient: ReturnType<typeof useQueryClient>,
  profile: AppProfile,
) => {
  const employeeId = profile.technicianId;

  const warmPrimary = async () => {
    if (!employeeId) {
      return;
    }
    await queryClient.ensureQueryData({
      queryKey: technicianQueueKey(employeeId),
      queryFn: () => fetchTechnicianQueue(profile),
      staleTime: QUERY_STALE.fieldQueue,
    });
  };

  const warmSecondary = () => {
    if (!getIsOnline() || !employeeId) {
      return;
    }
    void queryClient.ensureQueryData({
      queryKey: technicianResolvedKey(employeeId),
      queryFn: () => fetchTechnicianResolved(profile),
      staleTime: QUERY_STALE.fieldQueue,
    });
    warmChatSnapshot(queryClient);
  };

  return { warmPrimary, warmSecondary };
};

const warmSupervisor = (
  queryClient: ReturnType<typeof useQueryClient>,
  profile: AppProfile,
) => {
  const warmPrimary = async () => {
    await queryClient.ensureQueryData({
      queryKey: supervisorTeamKey(profile.userId),
      queryFn: () => fetchTeamSnapshot(profile),
      staleTime: QUERY_STALE.fieldQueue,
    });
  };

  const warmSecondary = () => {
    if (!getIsOnline()) {
      return;
    }
    void queryClient.ensureQueryData({
      queryKey: ["supervisor-metrics", profile.userId, "7d"],
      queryFn: () => fetchSupervisorMetrics(profile, "7d"),
      staleTime: QUERY_STALE.supervisorMetrics,
    });
    warmChatSnapshot(queryClient);
  };

  return { warmPrimary, warmSecondary };
};

/**
 * Prefetch lean al tener sesión, según rol.
 * Primario al entrar; secundario diferido solo si falta o está stale.
 */
export const useSessionDataPrefetch = () => {
  const { isReady, session, profile } = useAuthSession();
  const queryClient = useQueryClient();
  const token = session?.token;
  const userId = profile?.userId;
  const role = profile?.role;

  React.useEffect(() => {
    if (!isReady || !token || !userId || !profile || !role) {
      return;
    }
    if (!getIsOnline()) {
      return;
    }

    let cancelled = false;
    let secondaryTimer: ReturnType<typeof setTimeout> | null = null;

    const run = async () => {
      if (role === "customer") {
        const { warmHome, warmSecondary } = warmCustomer(queryClient, userId);
        await warmHome();
        if (cancelled) {
          return;
        }
        secondaryTimer = setTimeout(() => {
          if (!cancelled) {
            warmSecondary();
          }
        }, 750);
        return;
      }

      if (role === "technician") {
        const { warmPrimary, warmSecondary } = warmTechnician(
          queryClient,
          profile,
        );
        await warmPrimary();
        if (cancelled) {
          return;
        }
        secondaryTimer = setTimeout(() => {
          if (!cancelled) {
            warmSecondary();
          }
        }, 750);
        return;
      }

      if (role === "supervisor") {
        const { warmPrimary, warmSecondary } = warmSupervisor(
          queryClient,
          profile,
        );
        await warmPrimary();
        if (cancelled) {
          return;
        }
        secondaryTimer = setTimeout(() => {
          if (!cancelled) {
            warmSecondary();
          }
        }, 750);
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (secondaryTimer) {
        clearTimeout(secondaryTimer);
      }
    };
  }, [isReady, profile, queryClient, role, token, userId]);
};
