import { apiClient } from "@/lib/api-client";
import { mapApiHomeBilling } from "@/lib/map-api-billing";
import { mapApiHomeTicket } from "@/lib/map-api-ticket";
import type { HomeBootstrap } from "@/types/domain";

export const CUSTOMER_HOME_QUERY_KEY = ["customer-home"] as const;

export const fetchHomeBootstrap = async (): Promise<HomeBootstrap> => {
  const payload = await apiClient.getHome();
  return {
    quote: mapApiHomeBilling(payload),
    activeTicket: payload.active_ticket
      ? mapApiHomeTicket(payload.active_ticket)
      : null,
    connection: {
      status: payload.connection?.status ?? "active",
      label:
        payload.connection?.label?.trim() ||
        (payload.billing.service_suspended
          ? "Servicio suspendido"
          : "Fibra óptica activa"),
    },
  };
};
