import { AuthSessionProvider } from "@/features/auth/auth-session";
import { SessionServices } from "@/features/auth/session-services";
import { queryClient } from "@/lib/query-client";
import {
  persistDehydrateOptions,
  queryPersister,
} from "@/lib/query-persist";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useColorScheme } from "nativewind";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";

export { queryClient };

export const AppProviders = ({ children }: { children: ReactNode }) => {
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister,
        maxAge: 1000 * 60 * 60 * 12, // 12 h en disco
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
