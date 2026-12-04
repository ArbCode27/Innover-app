import { ApiError, apiClient } from "@/lib/api-client";
import { useAuthSession } from "@/features/auth/auth-session";
import { useIsFocused } from "@react-navigation/native";
import * as React from "react";

const PROVIDER_UNAVAILABLE =
  "Tu proveedor no está disponible en este momento.";

export const useOrganizationRefresh = () => {
  const { session, applySession, markOrganizationUnavailable } =
    useAuthSession();
  const sessionRef = React.useRef(session);

  React.useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  return React.useCallback(async () => {
    if (!sessionRef.current) {
      return;
    }
    try {
      const next = await apiClient.getOrganization();
      const current = sessionRef.current;
      if (!current) {
        return;
      }
      await applySession({ ...current, organization: next });
      markOrganizationUnavailable(null);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 403 &&
        error.code === "ORGANIZATION_INACTIVE"
      ) {
        markOrganizationUnavailable(
          error.message.trim() || PROVIDER_UNAVAILABLE,
        );
      }
    }
  }, [applySession, markOrganizationUnavailable]);
};

/** Al abrir la app, con la sesión ya guardada. */
export const useRefreshOrganizationOnSession = () => {
  const { session } = useAuthSession();
  const refresh = useOrganizationRefresh();
  const token = session?.token ?? null;

  React.useEffect(() => {
    if (!token) {
      return;
    }
    void refresh();
  }, [refresh, token]);
};

/** Al entrar a la pantalla de perfil de la empresa. */
export const useRefreshOrganizationOnFocus = () => {
  const isFocused = useIsFocused();
  const refresh = useOrganizationRefresh();

  React.useEffect(() => {
    if (!isFocused) {
      return;
    }
    void refresh();
  }, [isFocused, refresh]);

  return refresh;
};
