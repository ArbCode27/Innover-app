import { Icon } from "@/components/ui/icon";
import { NativeOnlyAnimatedView } from "@/components/ui/native-only-animated-view";
import { Text } from "@/components/ui/text";
import { safeHaptics } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { Headset, UserCheck, X } from "lucide-react-native";
import * as React from "react";
import { Pressable, View } from "react-native";
import { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";

type HumanModeNoticeProps = {
  isFieldRole?: boolean;
  className?: string;
};

export const HumanModeNotice = ({
  isFieldRole = false,
  className,
}: HumanModeNoticeProps) => {
  const [isDismissed, setIsDismissed] = React.useState(false);

  if (isDismissed) {
    return null;
  }

  const handleDismiss = () => {
    void safeHaptics.selection();
    setIsDismissed(true);
  };

  const title = isFieldRole ? "Oficina en línea" : "Atendido por asesor";
  // Con human_mode no se espera a Nova; el asesor responde en este hilo.
  const description = isFieldRole
    ? "Un asesor del CRM responderá en este hilo."
    : "Un asesor humano está en esta conversación.";

  return (
    <NativeOnlyAnimatedView
      entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
      className={cn("px-3.5 pt-2 pb-1", className)}
      accessibilityRole="summary"
      accessibilityLabel={`${title}. ${description}`}
    >
      <View className="flex-row items-center justify-between gap-2.5 rounded-2xl border border-primary/25 bg-card/95 py-2 pl-2.5 pr-2 shadow-sm shadow-black/5 dark:border-primary/30 dark:bg-card/85">
        <View className="flex-1 flex-row items-center gap-2.5">
          {/* Avatar / Badge con indicador de presencia */}
          <View className="relative size-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Icon
              as={isFieldRole ? UserCheck : Headset}
              size={15}
              className="text-primary"
            />
            {/* Punto verde de presencia en vivo */}
            <View className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-emerald-500" />
          </View>

          {/* Información condensada en 2 líneas limpias */}
          <View className="min-w-0 flex-1 justify-center">
            <View className="flex-row items-center gap-1.5">
              <Text
                className="text-xs font-semibold text-foreground leading-tight"
                numberOfLines={1}
              >
                {title}
              </Text>
              <View className="rounded-full bg-emerald-500/15 px-1.5 py-0.5">
                <Text className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 leading-none">
                  En vivo
                </Text>
              </View>
            </View>
            <Text
              className="text-[11px] text-muted-foreground leading-tight"
              numberOfLines={1}
            >
              {description}
            </Text>
          </View>
        </View>

        {/* Botón de cierre discreto para no ser intrusivo */}
        <Pressable
          onPress={handleDismiss}
          accessibilityRole="button"
          accessibilityLabel="Ocultar aviso de asesor"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          className="size-11 items-center justify-center rounded-full active:bg-muted"
        >
          <Icon as={X} size={15} className="text-muted-foreground" />
        </Pressable>
      </View>
    </NativeOnlyAnimatedView>
  );
};
