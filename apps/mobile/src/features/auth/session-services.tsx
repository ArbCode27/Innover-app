import { useRefreshOrganizationOnSession } from "@/features/organization/use-organization-refresh";
import { useSessionDataPrefetch } from "@/features/auth/use-session-data-prefetch";
import { useAppChannelRealtime } from "@/features/chat/use-app-channel-realtime";
import { usePushRegistration } from "@/features/devices/use-push-registration";
import { useFieldQueuePollBackup } from "@/features/technician/use-casos-realtime";

export const SessionServices = () => {
  useAppChannelRealtime();
  usePushRegistration();
  useRefreshOrganizationOnSession();
  useSessionDataPrefetch();
  useFieldQueuePollBackup();
  return null;
};
