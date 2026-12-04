import type {
  AppChannelOrganization,
  AppChannelParentOrganization,
} from "@/types/app-channel";

export type ApiOrganizationParentPayload = {
  id: string;
  name: string;
  logo_url?: string | null;
};

export type ApiOrganizationPayload = {
  id: string;
  name: string;
  slug: string;
  legal_name?: string | null;
  tax_id?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  logo_url?: string | null;
  timezone?: string | null;
  currency?: string | null;
  parent?: ApiOrganizationParentPayload | null;
};

const emptyToNull = (value: string | null | undefined) => {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed || null;
};

const toParentOrganization = (
  parent: ApiOrganizationParentPayload | null | undefined,
): AppChannelParentOrganization | null => {
  const id = parent?.id?.trim() || "";
  const name = parent?.name?.trim() || "";
  if (!id || !name) return null;
  return {
    id,
    name,
    logoUrl: emptyToNull(parent?.logo_url),
  };
};

export const toAppOrganization = (
  row: ApiOrganizationPayload,
): AppChannelOrganization => ({
  id: row.id,
  name: row.name.trim() || "Organización",
  slug: row.slug,
  legalName: emptyToNull(row.legal_name),
  taxId: emptyToNull(row.tax_id),
  email: emptyToNull(row.email),
  phone: emptyToNull(row.phone),
  address: emptyToNull(row.address),
  logoUrl: emptyToNull(row.logo_url),
  timezone: emptyToNull(row.timezone) || "America/Caracas",
  currency: (emptyToNull(row.currency) || "USD").toUpperCase(),
  parent: toParentOrganization(row.parent),
});

export const normalizeStoredOrganization = (
  value: Partial<AppChannelOrganization> &
    Pick<AppChannelOrganization, "id" | "name" | "slug">,
): AppChannelOrganization =>
  toAppOrganization({
    id: value.id,
    name: value.name,
    slug: value.slug,
    legal_name: value.legalName,
    tax_id: value.taxId,
    email: value.email,
    phone: value.phone,
    address: value.address,
    logo_url: value.logoUrl,
    timezone: value.timezone,
    currency: value.currency,
    parent: value.parent
      ? {
          id: value.parent.id,
          name: value.parent.name,
          logo_url: value.parent.logoUrl,
        }
      : null,
  });

export const sameOrganization = (
  left: AppChannelOrganization,
  right: AppChannelOrganization,
) =>
  left.id === right.id &&
  left.name === right.name &&
  left.slug === right.slug &&
  left.legalName === right.legalName &&
  left.taxId === right.taxId &&
  left.email === right.email &&
  left.phone === right.phone &&
  left.address === right.address &&
  left.logoUrl === right.logoUrl &&
  left.timezone === right.timezone &&
  left.currency === right.currency &&
  left.parent?.id === right.parent?.id &&
  left.parent?.name === right.parent?.name &&
  left.parent?.logoUrl === right.parent?.logoUrl;

/** Nombre comercial del ISP del cliente. Innover es solo el creador de la app. */
export const organizationDisplayName = (
  organization:
    | Pick<AppChannelOrganization, "name">
    | null
    | undefined,
  fallback = "tu proveedor",
) => {
  const name = organization?.name?.trim();
  return name || fallback;
};

/** Razón social si existe; si no, el nombre comercial. */
export const organizationLegalDisplayName = (
  organization:
    | Pick<AppChannelOrganization, "name" | "legalName">
    | null
    | undefined,
  fallback = "tu proveedor",
) => {
  const legal = organization?.legalName?.trim();
  if (legal) {
    return legal;
  }
  return organizationDisplayName(organization, fallback);
};
