import { AuthSessionProvider } from "@/features/auth/auth-session";
import { SessionServices } from "@/features/auth/session-services";
import { bindNetworkToQueryClient } from "@/lib/network";
import { queryClient } from "@/lib/query-client";
import {
  persistDehydrateOptions,
  queryPersister,
} from "@/lib/query-persist";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useColorScheme } from "nativewind";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { useEffect } from "react";

export { queryClient };

export const AppProviders = ({ children }: { children: ReactNode }) => {
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";

  useEffect(() => {
    bindNetworkToQueryClient();
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister,
        maxAge: 1000 * 60 * 60 * 24, // 24 h en disco (offline-first)
        dehydrateOptions: persistDehydrateOptions,
      }}
    >
      <AuthSessionProvider>
        <SessionServices />
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        {children}
      </AuthSessionProvider>
    </PersistQueryClientProvider>
  );
};
