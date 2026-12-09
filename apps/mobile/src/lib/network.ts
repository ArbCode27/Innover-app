import NetInfo from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";
import { create } from "zustand";

type NetworkState = {
  isOnline: boolean;
  isHydrated: boolean;
  setOnline: (online: boolean) => void;
  setHydrated: () => void;
};

export const useNetworkStore = create<NetworkState>((set) => ({
  isOnline: true,
  isHydrated: false,
  setOnline: (isOnline) => set({ isOnline }),
  setHydrated: () => set({ isHydrated: true }),
}));

export const getIsOnline = () => useNetworkStore.getState().isOnline;

const resolveOnline = (state: {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}) => {
  if (state.isConnected === false) {
    return false;
  }
  if (state.isInternetReachable === false) {
    return false;
  }
  return true;
};

/**
 * Conecta NetInfo ↔ React Query `onlineManager` y el store de UI.
 * Llamar una sola vez al arrancar providers.
 */
export const bindNetworkToQueryClient = () => {
  onlineManager.setEventListener((setOnline) => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = resolveOnline(state);
      setOnline(online);
      useNetworkStore.getState().setOnline(online);
      useNetworkStore.getState().setHydrated();
    });
    return unsubscribe;
  });

  void NetInfo.fetch().then((state) => {
    const online = resolveOnline(state);
    onlineManager.setOnline(online);
    useNetworkStore.getState().setOnline(online);
    useNetworkStore.getState().setHydrated();
  });
};
