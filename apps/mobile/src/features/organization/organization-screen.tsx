import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { InnoverIcon } from "@/components/brand-logo";
import { useAuthSession } from "@/features/auth/auth-session";
import { useRefreshOrganizationOnFocus } from "@/features/organization/use-organization-refresh";
import { Image, ScrollView, View } from "react-native";

const DetailRow = ({ label, value }: { label: string; value: string }) => (
  <View className="gap-1 border-b border-border/60 py-3">
    <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {label}
    </Text>
    <Text className="text-base text-foreground">{value}</Text>
  </View>
);

export const OrganizationScreen = () => {
  const { session } = useAuthSession();
  useRefreshOrganizationOnFocus();
  const organization = session?.organization;

  if (!organization) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-6">
        <Text variant="h4" className="text-center">
          Sin datos de la empresa
        </Text>
      </View>
    );
  }

  const logoUrl = organization.logoUrl?.trim() || null;
  const contactRows = [
    { label: "Razón social", value: organization.legalName },
    { label: "RIF", value: organization.taxId },
    { label: "Correo", value: organization.email },
    { label: "Teléfono", value: organization.phone },
    { label: "Dirección", value: organization.address },
  ].filter((row): row is { label: string; value: string } =>
    Boolean(row.value),
  );

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-4 p-4 pb-10"
    >
      <Card>
        <CardHeader className="items-center gap-3">
          {logoUrl ? (
            <Image
              source={{ uri: logoUrl }}
              accessibilityLabel={`Logo de ${organization.name}`}
              resizeMode="contain"
              style={{ width: 96, height: 96 }}
            />
          ) : null}
          <CardTitle className="text-center">{organization.name}</CardTitle>
          <CardDescription className="text-center">
            Nombre comercial · App Innover
          </CardDescription>
        </CardHeader>
        <CardContent className="items-center">
          <View className="flex-row items-center gap-2">
            <InnoverIcon size={18} />
            <Text className="text-xs font-bold uppercase tracking-widest text-primary">
              Innover
            </Text>
          </View>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Datos de la empresa</CardTitle>
          <CardDescription>
            Solo lectura. Los administra tu proveedor en el CRM.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {contactRows.map((row) => (
            <DetailRow key={row.label} label={row.label} value={row.value} />
          ))}
          <DetailRow
            label="Moneda de facturación"
            value={organization.currency}
          />
          <DetailRow label="Zona horaria" value={organization.timezone} />
        </CardContent>
      </Card>
    </ScrollView>
  );
};

export const OrganizationUnavailableScreen = ({
  message,
  onSignOut,
}: {
  message: string;
  onSignOut: () => void;
}) => (
  <View
    className="flex-1 items-center justify-center gap-4 bg-background p-6"
    accessibilityRole="alert"
  >
    <Text variant="h4" className="text-center">
      Proveedor no disponible
    </Text>
    <Text variant="muted" className="text-center">
      {message}
    </Text>
    <Button
      onPress={onSignOut}
      accessibilityLabel="Cerrar sesión"
      className="min-w-40"
    >
      <Text>Cerrar sesión</Text>
    </Button>
  </View>
);
