import { AppProviders } from "@/app/providers";
import { RootNavigator } from "@/app/navigation";
import { navigationRef } from "@/app/navigation-ref";
import { OfflineBanner } from "@/components/offline-banner";
import { IncidentInAppBanner } from "@/features/supervisor/incident-in-app-banner";
import {
  loadColorSchemePreference,
  type AppColorScheme,
} from "@/lib/color-scheme-preference";
import { NAV_THEME } from "@/lib/theme";
import { NavigationContainer } from "@react-navigation/native";
import { PortalHost } from "@rn-primitives/portal";
import { useColorScheme } from "nativewind";
import * as React from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

export const Root = () => {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [schemeReady, setSchemeReady] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const hydrateScheme = async () => {
      const stored = await loadColorSchemePreference();
      if (!active) {
        return;
      }
      const next: AppColorScheme = stored ?? "light";
      setColorScheme(next);
      setSchemeReady(true);
    };
    void hydrateScheme();
    return () => {
      active = false;
    };
  }, [setColorScheme]);

  const scheme: AppColorScheme = colorScheme === "dark" ? "dark" : "light";

  if (!schemeReady) {
    // El splash nativo permanece hasta AppBootScreen / sesión lista.
    return null;
  }

  return (
    <GestureHandlerRootView className="flex-1">
      <SafeAreaProvider>
        <View className={`flex-1 ${scheme === "dark" ? "dark" : ""}`}>
          <AppProviders>
            <NavigationContainer ref={navigationRef} theme={NAV_THEME[scheme]}>
              <RootNavigator />
            </NavigationContainer>
            <OfflineBanner />
            <IncidentInAppBanner />
            {/* Host a pantalla completa: si no, el drawer queda flotando con hueco abajo. */}
            <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <PortalHost />
            </View>
          </AppProviders>
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};
