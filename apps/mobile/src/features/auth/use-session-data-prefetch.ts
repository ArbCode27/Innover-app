import { useAuthSession } from "@/features/auth/auth-session";
import { customerTicketsQueryKey } from "@/features/chat/chat-cache";
import {
  fetchContractSnapshot,
} from "@/features/customer/account-quote-gateway";
import {
  CUSTOMER_HOME_QUERY_KEY,
  fetchHomeBootstrap,
} from "@/features/customer/home-gateway";
import {
  fetchPayBootstrap,
  PAY_BOOTSTRAP_QUERY_KEY,
  seedPayBootstrapCaches,
} from "@/features/customer/pay-bootstrap-gateway";
import { fetchCustomerTickets } from "@/features/customer/ticket-gateway";
import { fetchCustomerPayments } from "@/features/customer/payments-gateway";
import { getIsOnline } from "@/lib/network";
import { QUERY_STALE } from "@/lib/query-policy";
import type { AccountQuote } from "@/types/domain";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

/**
 * Prefetch lean al tener sesión de cliente.
 * 1) `home` (quote + ticket activo).
 * 2) En idle: resto solo si falta o está stale (`ensureQueryData`).
 */
export const useSessionDataPrefetch = () => {
  const { isReady, session, profile } = useAuthSession();
  const queryClient = useQueryClient();
  const token = session?.token;
  const userId = profile?.userId;
  const role = profile?.role;

  React.useEffect(() => {
    if (!isReady || !token || !userId || role !== "customer") {
      return;
    }
    if (!getIsOnline()) {
      return;
    }

    let cancelled = false;
    let secondaryTimer: ReturnType<typeof setTimeout> | null = null;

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
      if (cancelled || !getIsOnline()) {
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
    };

    void warmHome().then(() => {
      if (cancelled) {
        return;
      }
      // Diferir el resto para no competir con el primer paint de Home.
      secondaryTimer = setTimeout(() => {
        warmSecondary();
      }, 750);
    });

    return () => {
      cancelled = true;
      if (secondaryTimer) {
        clearTimeout(secondaryTimer);
      }
    };
  }, [isReady, queryClient, role, token, userId]);
};
