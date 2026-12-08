import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import type { TicketStage } from "@/types/domain";
import * as React from "react";
import { View } from "react-native";

type TicketStageStepperProps = {
  stages: TicketStage[];
  className?: string;
};

/**
 * Stepper horizontal de etapas de visita (Reportado → … → Cierre).
 * Usa solo labels del servidor; no inventa estados.
 */
export const TicketStageStepper = ({
  stages,
  className,
}: TicketStageStepperProps) => {
  if (stages.length === 0) {
    return null;
  }

  return (
    <View
      className={cn("gap-2", className)}
      accessibilityRole="summary"
      accessibilityLabel={stages
        .map((stage) =>
          stage.current
            ? `${stage.label}, actual`
            : stage.reached
              ? `${stage.label}, completada`
              : stage.label,
        )
        .join(". ")}>
      <View className="flex-row items-center">
        {stages.map((stage, index) => {
          const isLast = index === stages.length - 1;
          return (
            <React.Fragment key={`${stage.key}-${index}`}>
              <View
                className={cn(
                  "size-2.5 rounded-full",
                  stage.current
                    ? "bg-primary"
                    : stage.reached
                      ? "bg-primary/70"
                      : "bg-border",
                )}
              />
              {!isLast ? (
                <View
                  className={cn(
                    "mx-1 h-0.5 min-w-0 flex-1",
                    stage.reached && stages[index + 1]?.reached
                      ? "bg-primary/50"
                      : "bg-border/80",
                  )}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>
      <View className="flex-row justify-between gap-1">
        {stages.map((stage, index) => (
          <Text
            key={`label-${stage.key}-${index}`}
            className={cn(
              "min-w-0 flex-1 text-center text-[9px] font-semibold leading-tight",
              stage.current
                ? "text-primary"
                : stage.reached
                  ? "text-foreground"
                  : "text-muted-foreground",
            )}
            numberOfLines={2}>
            {stage.label}
          </Text>
        ))}
      </View>
    </View>
  );
};
