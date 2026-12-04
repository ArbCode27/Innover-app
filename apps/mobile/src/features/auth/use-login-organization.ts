import { ApiError, apiClient } from "@/lib/api-client";
import { hasOrganizationSlug } from "@/lib/app-env";
import {
  loadOrganizationPreview,
  saveOrganizationPreview,
} from "@/lib/session-storage";
import type { AppChannelOrganization } from "@/types/app-channel";
import * as React from "react";

const PROVIDER_UNAVAILABLE =
  "Tu proveedor no está disponible en este momento.";

/**
 * Identidad de la organización en el acceso, antes de la sesión.
 * Primero pinta la última guardada y luego consulta el CRM.
 */
export const useLoginOrganization = () => {
  const [organization, setOrganization] =
    React.useState<AppChannelOrganization | null>(null);
  const [unavailable, setUnavailable] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const cached = await loadOrganizationPreview();
      if (!cancelled && cached) {
        setOrganization(cached);
      }

      try {
        const next = await apiClient.getOrganizationPreview();
        if (cancelled) {
          return;
        }
        if (!hasOrganizationSlug() && cached && cached.id !== next.id) {
          return;
        }
        setOrganization(next);
        setUnavailable(null);
        await saveOrganizationPreview(next);
      } catch (error) {
        if (cancelled) {
          return;
        }
        if (
          error instanceof ApiError &&
          error.status === 403 &&
          error.code === "ORGANIZATION_INACTIVE"
        ) {
          setUnavailable(error.message.trim() || PROVIDER_UNAVAILABLE);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { organization, unavailable };
};
