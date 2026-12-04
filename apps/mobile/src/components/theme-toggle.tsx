import { Icon } from "@/components/ui/icon";
import {
  saveColorSchemePreference,
  type AppColorScheme,
} from "@/lib/color-scheme-preference";
import { cn } from "@/lib/utils";
import { Moon, Sun } from "lucide-react-native";
import { useColorScheme } from "nativewind";
import * as React from "react";
import { Pressable } from "react-native";

type ThemeToggleProps = {
  className?: string;
};

export const ThemeToggle = ({ className }: ThemeToggleProps) => {
  const { colorScheme, setColorScheme } = useColorScheme();
  const scheme: AppColorScheme = colorScheme === "light" ? "light" : "dark";
  const nextScheme: AppColorScheme = scheme === "dark" ? "light" : "dark";

  const handleToggle = () => {
    setColorScheme(nextScheme);
    void saveColorSchemePreference(nextScheme);
  };

  return (
    <Pressable
      onPress={handleToggle}
      accessibilityRole="button"
      accessibilityLabel={
        nextScheme === "dark"
          ? "Cambiar a modo oscuro"
          : "Cambiar a modo claro"
      }
      hitSlop={6}
      className={cn(
        "size-11 items-center justify-center rounded-full border border-border/70 bg-card shadow-sm shadow-black/5 active:bg-muted",
        className,
      )}>
      <Icon
        as={scheme === "dark" ? Sun : Moon}
        size={18}
        className="text-foreground"
      />
    </Pressable>
  );
};
