import { Text } from "@/components/ui/text";
import * as React from "react";
import { ActivityIndicator, Dimensions, Image, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

/** Logo transparente (sin glow ni fondo). Glow azul/rojo solo en el fondo. */
const LOGO = require("../../assets/brand-logo.png");

const SCREEN_W = Dimensions.get("window").width;
/** ~52% del ancho con tope de 230: tamaño mediano, limpio y sin cortes */
const LOGO_W = Math.min(SCREEN_W * 0.52, 230);
/** Aspect ratio dinámico derivado de brand-logo.png limpio */
const resolvedLogo = Image.resolveAssetSource(LOGO);
const LOGO_ASPECT =
  typeof resolvedLogo?.width === "number" &&
  typeof resolvedLogo?.height === "number" &&
  resolvedLogo.width > 0
    ? resolvedLogo.height / resolvedLogo.width
    : 683 / 987;
const LOGO_H = LOGO_W * LOGO_ASPECT;

/**
 * Pantalla de carga in-app (sesión).
 * - Fondo blanco + sombras azul y roja suaves en SVG sobre el fondo blanco (no en la imagen).
 * - Logo limpio y transparente en tamaño mediano sin cortes.
 */
export const AppBootScreen = () => {
  const pulse = useSharedValue(1);

  React.useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.01, {
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
        }),
        withTiming(1, {
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
        }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const logoPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <View
      className="flex-1 items-center justify-center bg-white"
      accessibilityLabel="Cargando Star Conectados"
    >
      {/* Sombras azul y roja suaves proyectadas sobre el fondo blanco (no en la imagen) */}
      <View className="absolute inset-0" pointerEvents="none">
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Defs>
            <RadialGradient id="bootBlue" cx="28%" cy="44%" rx="52%" ry="38%">
              <Stop
                offset="0%"
                stopColor="hsl(226 96% 60%)"
                stopOpacity={0.22}
              />
              <Stop
                offset="55%"
                stopColor="hsl(226 96% 60%)"
                stopOpacity={0.08}
              />
              <Stop
                offset="100%"
                stopColor="hsl(226 96% 60%)"
                stopOpacity={0}
              />
            </RadialGradient>
            <RadialGradient id="bootRed" cx="72%" cy="54%" rx="50%" ry="36%">
              <Stop
                offset="0%"
                stopColor="hsl(350 86% 56%)"
                stopOpacity={0.18}
              />
              <Stop
                offset="55%"
                stopColor="hsl(350 86% 56%)"
                stopOpacity={0.06}
              />
              <Stop
                offset="100%"
                stopColor="hsl(350 86% 56%)"
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#bootBlue)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#bootRed)" />
        </Svg>
      </View>

      <View className="z-10 items-center gap-8 px-8">
        <Animated.View style={[{ overflow: "visible" }, logoPulseStyle]}>
          <Image
            source={LOGO}
            accessibilityLabel="Star Conectados"
            resizeMode="contain"
            style={{ width: LOGO_W, height: LOGO_H, overflow: "visible" }}
          />
        </Animated.View>

        <Text className="text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
          Cobertura nacional
        </Text>

        <ActivityIndicator
          accessibilityLabel="Cargando sesión"
          color="hsl(226 96% 60%)"
        />
      </View>
    </View>
  );
};
