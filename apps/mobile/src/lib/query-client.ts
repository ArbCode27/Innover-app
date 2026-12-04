import { ApiError, NetworkError, TimeoutError } from "@/lib/api-client";
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 3, // 3 min de frescura: navegación instantánea entre pestañas sin skeletons
      gcTime: 1000 * 60 * 30, // 30 min en memoria (debe ser >= maxAge del persist)
      refetchOnWindowFocus: false, // En móvil no queremos refetch cada vez que se minimiza/maximiza
      refetchOnReconnect: true,
      refetchOnMount: false, // Reutilizar datos en caché sin bloqueo si están frescos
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
