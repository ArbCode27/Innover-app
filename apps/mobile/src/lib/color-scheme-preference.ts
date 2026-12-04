import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type AppColorScheme = "light" | "dark";

const COLOR_SCHEME_KEY = "innover.app.color-scheme";
const memoryStore = new Map<string, string>();

const setItem = async (key: string, value: string) => {
  if (Platform.OS === "web") {
    memoryStore.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
};

const getItem = async (key: string) => {
  if (Platform.OS === "web") {
    return memoryStore.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
};

export const isAppColorScheme = (value: unknown): value is AppColorScheme =>
  value === "light" || value === "dark";

export const loadColorSchemePreference = async (): Promise<AppColorScheme | null> => {
  const stored = await getItem(COLOR_SCHEME_KEY);
  return isAppColorScheme(stored) ? stored : null;
};

export const saveColorSchemePreference = async (scheme: AppColorScheme) => {
  await setItem(COLOR_SCHEME_KEY, scheme);
};
