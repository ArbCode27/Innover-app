import { AuthSessionProvider } from "@/features/auth/auth-session";
import { SessionServices } from "@/features/auth/session-services";
import { ApiError } from "@/lib/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useColorScheme } from "nativewind";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 3, // 3 min de frescura: navegación instantánea entre pestañas sin skeletons
      gcTime: 1000 * 60 * 30, // 30 min en memoria
      refetchOnWindowFocus: false, // En móvil no queremos refetch cada vez que se minimiza/maximiza
      refetchOnReconnect: "always",
      refetchOnMount: false, // Reutilizar datos en caché sin bloqueo si están frescos
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 1;
      },
    },
  },
});

export const AppProviders = ({ children }: { children: ReactNode }) => {
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";

  return (
    <QueryClientProvider client={queryClient}>
      <AuthSessionProvider>
        <SessionServices />
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        {children}
      </AuthSessionProvider>
    </QueryClientProvider>
  );
};
