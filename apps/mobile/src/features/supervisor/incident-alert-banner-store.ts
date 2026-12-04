import { create } from "zustand";

export type IncidentAlertBannerData = {
  title: string;
  body: string;
  board?: number;
  port?: number;
  severity?: "critical" | "warning" | "normal";
  timestamp?: string;
};

type IncidentAlertBannerStore = {
  banner: IncidentAlertBannerData | null;
  showBanner: (data: IncidentAlertBannerData) => void;
  dismissBanner: () => void;
};

export const useIncidentAlertBannerStore = create<IncidentAlertBannerStore>(
  (set) => ({
    banner: null,
    showBanner: (data) => set({ banner: data }),
    dismissBanner: () => set({ banner: null }),
  }),
);
