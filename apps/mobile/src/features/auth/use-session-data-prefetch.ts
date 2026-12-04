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
  fetchCustomerOpenTicket,
  fetchCustomerTickets,
} from "@/features/customer/ticket-gateway";
import { fetchCustomerPayments } from "@/features/customer/payments-gateway";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

/**
 * Prefetch en background al tener sesión de cliente.
 * Así Contrato / Mi ticket / Facturación abren con caché caliente.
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
