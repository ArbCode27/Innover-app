import { openSupervisorIncidents } from "@/app/navigation-ref";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useIncidentAlertBannerStore } from "@/features/supervisor/incident-alert-banner-store";
import { safeHaptics } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Info,
  X,
} from "lucide-react-native";
import * as React from "react";
import { Animated, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const IncidentInAppBanner = () => {
  const insets = useSafeAreaInsets();
  const banner = useIncidentAlertBannerStore((state) => state.banner);
  const dismissBanner = useIncidentAlertBannerStore(
    (state) => state.dismissBanner,
  );

  const translateY = React.useMemo(() => new Animated.Value(-120), []);
  const opacity = React.useMemo(() => new Animated.Value(0), []);

  const handleDismiss = React.useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -120,
        duration: 180,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start(() => {
      dismissBanner();
    });
  }, [dismissBanner, opacity, translateY]);

  React.useEffect(() => {
    if (!banner) {
      return;
    }

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: Platform.OS !== "web",
        tension: 80,
        friction: 10,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();

    // Auto-cierre tras 9 segundos si el usuario no interactúa
    const timer = setTimeout(() => {
      handleDismiss();
    }, 9000);

    return () => clearTimeout(timer);
  }, [banner, handleDismiss, opacity, translateY]);

  if (!banner) {
    return null;
  }

  const handleFocusPort = () => {
    void safeHaptics.impactMedium();
    handleDismiss();
    openSupervisorIncidents({
      board: banner.board,
      port: banner.port,
    });
  };

  const isCritical = banner.severity === "critical";
  const isNormal = banner.severity === "normal";

  return (
    <Animated.View
      style={{
        transform: [{ translateY }],
        opacity,
        top: Math.max(insets.top, 12) + 4,
      }}
      className="absolute left-3 right-3 z-50"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <View
        className={cn(
          "flex-col gap-2 rounded-2xl border bg-card p-3.5 shadow-xl shadow-black/20",
          isCritical && "border-destructive/60 bg-card",
          !isCritical && !isNormal && "border-priority-high/60 bg-card",
          isNormal && "border-priority-low/60 bg-card",
        )}
      >
        <View className="flex-row items-start justify-between gap-2.5">
          <View className="flex-1 flex-row items-start gap-2.5">
            <View
              className={cn(
                "size-8 shrink-0 items-center justify-center rounded-full",
                isCritical && "bg-destructive/15 text-destructive",
                !isCritical && !isNormal && "bg-priority-high/15 text-priority-high",
                isNormal && "bg-priority-low/15 text-priority-low",
              )}
            >
              <Icon
                as={isCritical ? AlertTriangle : isNormal ? CheckCircle2 : Info}
                size={18}
                className={cn(
                  isCritical && "text-destructive",
                  !isCritical && !isNormal && "text-priority-high",
                  isNormal && "text-priority-low",
                )}
              />
            </View>

            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-2">
                <Text
                  className="text-sm font-bold text-foreground"
                  numberOfLines={1}
                >
                  {banner.title}
                </Text>
                {banner.board != null && banner.port != null ? (
                  <View className="rounded-md border border-border/70 bg-secondary/80 px-1.5 py-0.5">
                    <Text className="text-[10px] font-semibold text-secondary-foreground">
                      T{banner.board}:P{banner.port}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                className="text-xs text-muted-foreground"
                numberOfLines={2}
              >
                {banner.body}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              void safeHaptics.selection();
              handleDismiss();
            }}
            accessibilityRole="button"
            accessibilityLabel="Cerrar alerta"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            className="size-11 items-center justify-center rounded-full active:bg-secondary"
          >
            <Icon as={X} size={16} className="text-muted-foreground" />
          </Pressable>
        </View>

        {banner.board != null && banner.port != null ? (
          <View className="flex-row justify-end gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                void safeHaptics.selection();
                handleDismiss();
              }}
              accessibilityLabel="Ignorar alerta"
            >
              <Text className="text-xs">Descartar</Text>
            </Button>
            <Button
              variant={isCritical ? "destructive" : "default"}
              size="sm"
              onPress={handleFocusPort}
              accessibilityLabel={`Focalizar Tarjeta ${banner.board} Puerto ${banner.port}`}
            >
              <Icon
                as={Crosshair}
                size={14}
                className={
                  isCritical
                    ? "text-destructive-foreground"
                    : "text-primary-foreground"
                }
              />
              <Text className="text-xs font-semibold">
                Focalizar Puerto
              </Text>
            </Button>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
};
