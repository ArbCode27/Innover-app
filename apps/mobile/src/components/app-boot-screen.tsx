import { Text } from "@/components/ui/text";
import {
  SPLASH_BACKGROUND,
  SPLASH_IMAGE_WIDTH,
  SPLASH_LOGO_WIDTH_RATIO,
} from "@/lib/splash-brand";
import type { AppChannelOrganization } from "@/types/app-channel";
import * as SplashScreen from "expo-splash-screen";
import * as React from "react";
import {
  Dimensions,
  Image,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

/** Emblema Innover, el mismo del icono y del splash. */
const LOGO = require("../../assets/innover-mark.png");

const SCREEN_W = Dimensions.get("window").width;
const SCREEN_H = Dimensions.get("window").height;
/** Logo mediano: mismo tope que `SPLASH_IMAGE_WIDTH` del splash nativo. */
const LOGO_W = Math.min(
  Math.round(SCREEN_W * SPLASH_LOGO_WIDTH_RATIO),
  SPLASH_IMAGE_WIDTH,
);
const RING_SIZE = LOGO_W + 40;

const BootAmbientBackground = () => {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={SCREEN_W} height={SCREEN_H}>
        <Defs>
          <LinearGradient id="bootBase" x1="12%" y1="0%" x2="88%" y2="100%">
            <Stop offset="0%" stopColor="rgb(10, 24, 64)" />
            <Stop offset="42%" stopColor="rgb(5, 12, 32)" />
            <Stop offset="100%" stopColor="rgb(3, 8, 22)" />
          </LinearGradient>

          <RadialGradient
            id="bootBlueGlow"
            cx="78%"
            cy="8%"
            rx="72%"
            ry="48%"
            fx="78%"
            fy="8%">
            <Stop
              offset="0%"
              stopColor="rgb(51, 108, 255)"
              stopOpacity={0.55}
            />
            <Stop
              offset="38%"
              stopColor="rgb(51, 108, 255)"
              stopOpacity={0.22}
            />
            <Stop offset="100%" stopColor="rgb(5, 11, 24)" stopOpacity={0} />
          </RadialGradient>

          <RadialGradient
            id="bootCyanGlow"
            cx="12%"
            cy="92%"
            rx="74%"
            ry="52%"
            fx="12%"
            fy="92%">
            <Stop offset="0%" stopColor="rgb(34, 211, 238)" stopOpacity={0.36} />
            <Stop
              offset="45%"
              stopColor="rgb(51, 108, 255)"
              stopOpacity={0.14}
            />
            <Stop offset="100%" stopColor="rgb(5, 11, 24)" stopOpacity={0} />
          </RadialGradient>

          <RadialGradient
            id="bootCenterGlow"
            cx="50%"
            cy="44%"
            rx="46%"
            ry="30%"
            fx="50%"
            fy="44%">
            <Stop
              offset="0%"
              stopColor="rgb(125, 211, 252)"
              stopOpacity={0.2}
            />
            <Stop offset="100%" stopColor="rgb(5, 11, 24)" stopOpacity={0} />
          </RadialGradient>

          <LinearGradient id="bootSheen" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="rgb(255, 255, 255)" stopOpacity={0.06} />
            <Stop offset="28%" stopColor="rgb(255, 255, 255)" stopOpacity={0} />
            <Stop offset="100%" stopColor="rgb(0, 0, 0)" stopOpacity={0.18} />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width="100%" height="100%" fill="url(#bootBase)" />
        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="url(#bootBlueGlow)"
        />
        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="url(#bootCyanGlow)"
        />
        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="url(#bootCenterGlow)"
        />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#bootSheen)" />

        <Circle cx="16%" cy="18%" r="1.4" fill="white" opacity={0.55} />
        <Circle
          cx="88%"
          cy="22%"
          r="2"
          fill="rgb(125, 211, 252)"
          opacity={0.8}
        />
        <Circle cx="28%" cy="32%" r="1.1" fill="white" opacity={0.32} />
        <Circle cx="74%" cy="54%" r="1.3" fill="white" opacity={0.4} />
        <Circle
          cx="20%"
          cy="64%"
          r="1.7"
          fill="rgb(51, 108, 255)"
          opacity={0.7}
        />
        <Circle cx="62%" cy="80%" r="1.2" fill="white" opacity={0.42} />
        <Circle
          cx="42%"
          cy="14%"
          r="1"
          fill="rgb(34, 211, 238)"
          opacity={0.55}
        />
      </Svg>
    </View>
  );
};

const BootProgressDots = () => {
  const a = useSharedValue(0.35);
  const b = useSharedValue(0.35);
  const c = useSharedValue(0.35);

  React.useEffect(() => {
    const pulse = (value: typeof a, delay: number) => {
      value.value = withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, {
              duration: 420,
              easing: Easing.out(Easing.quad),
            }),
            withTiming(0.35, {
              duration: 420,
              easing: Easing.in(Easing.quad),
            }),
          ),
          -1,
          false,
        ),
      );
    };
    pulse(a, 0);
    pulse(b, 160);
    pulse(c, 320);
  }, [a, b, c]);

  const styleA = useAnimatedStyle(() => ({
    opacity: a.value,
    transform: [{ scale: interpolate(a.value, [0.35, 1], [0.85, 1.15]) }],
  }));
  const styleB = useAnimatedStyle(() => ({
    opacity: b.value,
    transform: [{ scale: interpolate(b.value, [0.35, 1], [0.85, 1.15]) }],
  }));
  const styleC = useAnimatedStyle(() => ({
    opacity: c.value,
    transform: [{ scale: interpolate(c.value, [0.35, 1], [0.85, 1.15]) }],
  }));

  return (
    <View
      accessibilityLabel="Cargando sesión"
      className="flex-row items-center gap-2.5">
      <Animated.View
        style={styleA}
        className="size-2 rounded-full bg-sky-300"
      />
      <Animated.View
        style={styleB}
        className="size-2 rounded-full bg-sky-300"
      />
      <Animated.View
        style={styleC}
        className="size-2 rounded-full bg-sky-300"
      />
    </View>
  );
};

/**
 * Pantalla de carga in-app (sesión).
 * Marca Innover a tamaño medio, atmósfera azul y carga animada.
 */
export const AppBootScreen = ({
  organization,
}: {
  organization?: AppChannelOrganization | null;
}) => {
  const insets = useSafeAreaInsets();
  const enter = useSharedValue(0);
  const pulse = useSharedValue(1);
  const ring = useSharedValue(0);

  React.useEffect(() => {
    enter.value = withTiming(1, {
      duration: 700,
      easing: Easing.out(Easing.cubic),
    });
    pulse.value = withDelay(
      700,
      withRepeat(
        withSequence(
          withTiming(1.04, {
            duration: 1700,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(1, {
            duration: 1700,
            easing: Easing.inOut(Easing.sin),
          }),
        ),
        -1,
        false,
      ),
    );
    ring.value = withDelay(
      200,
      withRepeat(
        withTiming(1, {
          duration: 2800,
          easing: Easing.inOut(Easing.quad),
        }),
        -1,
        true,
      ),
    );
  }, [enter, pulse, ring]);

  const stageStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      {
        translateY: interpolate(enter.value, [0, 1], [18, 0]),
      },
      {
        scale: interpolate(enter.value, [0, 1], [0.94, 1]),
      },
    ],
  }));

  const logoPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ring.value, [0, 1], [0.28, 0.55]),
    transform: [
      {
        scale: interpolate(ring.value, [0, 1], [0.94, 1.06]),
      },
    ],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ring.value, [0, 1], [0.18, 0.4]),
    transform: [
      {
        scale: interpolate(ring.value, [0, 1], [1.02, 1.14]),
      },
    ],
  }));

  const logoUrl = organization?.logoUrl?.trim() || null;
  const organizationName = organization?.name?.trim() || null;

  const handleLayout = React.useCallback(() => {
    // Transición nativo → JS sin flash: misma marca, mismo fondo.
    void SplashScreen.hideAsync();
  }, []);

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: SPLASH_BACKGROUND }}
      onLayout={handleLayout}
      accessibilityLabel={
        organizationName ? `Cargando ${organizationName}` : "Cargando Innover"
      }>
      <BootAmbientBackground />

      <View
        className="flex-1 items-center justify-center px-8"
        style={{
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 28),
        }}>
        <Animated.View style={stageStyle} className="w-full items-center">
          <View className="items-center justify-center" style={{ width: RING_SIZE, height: RING_SIZE }}>
            <Animated.View
              pointerEvents="none"
              style={[
                haloStyle,
                {
                  position: "absolute",
                  width: RING_SIZE + 36,
                  height: RING_SIZE + 36,
                  borderRadius: (RING_SIZE + 36) / 2,
                  backgroundColor: "rgba(51, 108, 255, 0.12)",
                },
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                ringStyle,
                {
                  position: "absolute",
                  width: RING_SIZE,
                  height: RING_SIZE,
                  borderRadius: RING_SIZE / 2,
                  borderWidth: 1.5,
                  borderColor: "rgba(125, 211, 252, 0.35)",
                  backgroundColor: "rgba(51, 108, 255, 0.08)",
                },
              ]}
            />

            <Animated.View style={logoPulseStyle} className="items-center justify-center">
              {logoUrl ? (
                <Image
                  source={{ uri: logoUrl }}
                  accessibilityLabel={`Logo de ${organizationName ?? "la organización"}`}
                  resizeMode="contain"
                  style={{ width: LOGO_W, height: LOGO_W }}
                />
              ) : organizationName ? (
                <View className="max-w-[280px] items-center px-2">
                  <Text className="text-center text-3xl font-black leading-tight text-white">
                    {organizationName}
                  </Text>
                </View>
              ) : (
                <Image
                  source={LOGO}
                  accessibilityLabel="Logo de Innover"
                  resizeMode="contain"
                  style={{ width: LOGO_W, height: LOGO_W }}
                />
              )}
            </Animated.View>
          </View>

          <View className="mt-10 items-center gap-3">
            <Text className="text-[13px] font-extrabold uppercase tracking-[0.38em] text-white">
              Innover
            </Text>
            <Text className="text-center text-sm font-medium text-white/55">
              {organizationName
                ? `Preparando ${organizationName}`
                : "Tu conexión, en una sola app"}
            </Text>
          </View>

          <View className="mt-12 items-center gap-4">
            <BootProgressDots />
            <Text className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/35">
              Cargando
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
};
