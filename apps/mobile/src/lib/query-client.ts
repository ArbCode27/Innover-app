import { ApiError, NetworkError, TimeoutError } from "@/lib/api-client";
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 3, // default; features afinan con QUERY_STALE
      gcTime: 1000 * 60 * 60 * 24, // alineado al maxAge del persist (24 h)
      refetchOnWindowFocus: false, // En móvil no queremos refetch cada vez que se minimiza/maximiza
      refetchOnReconnect: true, // onlineManager + NetInfo; no dispara si offline
      refetchOnMount: false, // Reutilizar datos en caché sin bloqueo si están frescos
      networkMode: "offlineFirst",
      retry: (failureCount, error) => {
        // Timeout: no reintentar (evitar ~24s de skeleton). El usuario toca Reintentar.
        if (error instanceof TimeoutError) {
          return false;
        }
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        // Red real: un solo reintento.
        if (error instanceof NetworkError) {
          return failureCount < 1;
        }
        return failureCount < 1;
      },
    },
  },
});
