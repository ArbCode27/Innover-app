import { useAuthSession } from "@/features/auth/auth-session";
import {
  customerOpenTicketQueryKey,
  customerTicketsQueryKey,
} from "@/features/chat/chat-cache";
import {
  fetchAccountQuote,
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
import {
  fetchCustomerOpenTicket,
  fetchCustomerTickets,
} from "@/features/customer/ticket-gateway";
import { fetchCustomerPayments } from "@/features/customer/payments-gateway";
import type { AccountQuote, HomeBootstrap } from "@/types/domain";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

/**
 * Prefetch en background al tener sesión de cliente.
 * Home bundle primero; el resto calienta Contrato / Mi ticket / Facturación.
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

    void queryClient.prefetchQuery({
      queryKey: CUSTOMER_HOME_QUERY_KEY,
      queryFn: async () => {
        const bootstrap = await fetchHomeBootstrap();
        queryClient.setQueryData(["account-quote"], bootstrap.quote);
        queryClient.setQueryData(
          customerOpenTicketQueryKey(userId),
          bootstrap.activeTicket,
        );
        return bootstrap;
      },
    });

    void queryClient.prefetchQuery({
      queryKey: PAY_BOOTSTRAP_QUERY_KEY,
      queryFn: async () => {
        const previousQuote =
          queryClient.getQueryData<AccountQuote>(["account-quote"]) ??
          queryClient.getQueryData<HomeBootstrap>(CUSTOMER_HOME_QUERY_KEY)
            ?.quote ??
          null;
        const bootstrap = await fetchPayBootstrap({ previousQuote });
        seedPayBootstrapCaches(queryClient, bootstrap);
        return bootstrap;
      },
    });

    void queryClient.prefetchQuery({
      queryKey: ["account-quote"],
      queryFn: () => fetchAccountQuote(),
    });
    void queryClient.prefetchQuery({
      queryKey: ["contract-snapshot"],
      queryFn: fetchContractSnapshot,
    });
    void queryClient.prefetchQuery({
      queryKey: customerTicketsQueryKey(userId),
      queryFn: () => fetchCustomerTickets(),
    });
    void queryClient.prefetchQuery({
      queryKey: customerOpenTicketQueryKey(userId),
      queryFn: fetchCustomerOpenTicket,
    });
    void queryClient.prefetchQuery({
      queryKey: ["customer-payments"],
      queryFn: fetchCustomerPayments,
    });
  }, [isReady, queryClient, role, token, userId]);
};
