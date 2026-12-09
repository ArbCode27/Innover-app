import { Text } from "@/components/ui/text";
import { useNetworkStore } from "@/lib/network";
import { WifiOff } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import * as React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Aviso global cuando no hay red: la UI sigue con caché local.
 */
export const OfflineBanner = () => {
  const isOnline = useNetworkStore((state) => state.isOnline);
  const isHydrated = useNetworkStore((state) => state.isHydrated);
  const insets = useSafeAreaInsets();

  if (!isHydrated || isOnline) {
    return null;
  }

  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel="Sin conexión. Mostrando datos guardados."
      className="absolute left-0 right-0 z-50 border-b border-border/80 bg-muted px-4 py-2"
      style={{ top: insets.top }}
      pointerEvents="none"
    >
      <View className="flex-row items-center justify-center gap-2">
        <Icon as={WifiOff} size={14} className="text-muted-foreground" />
        <Text className="text-xs font-semibold text-muted-foreground">
          Sin conexión · mostrando datos guardados
        </Text>
      </View>
    </View>
  );
};
