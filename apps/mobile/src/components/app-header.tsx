import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { InnoverIcon } from "@/components/brand-logo";
import { SessionSideMenu } from "@/components/session-side-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuthSession } from "@/features/auth/auth-session";
import { fetchAccountQuote } from "@/features/customer/account-quote-gateway";
import {
  chromeForSeverity,
  highestSeverity,
} from "@/features/customer/service-notice-appearance";
import { ServiceNoticeRow } from "@/features/customer/service-notice-row";
import { useServiceNoticeStore } from "@/features/customer/service-notice-store";
import {
  NavigationProp,
  ParamListBase,
  useNavigation,
} from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react-native";
import * as React from "react";
import { Image, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type AppHeaderProps = {
  subtitle?: string;
};

const firstNameOf = (fullName: string) => {
  const first = fullName.trim().split(/\s+/)[0];
  return first || "Abonado";
};

export const AppHeader = ({ subtitle = "" }: AppHeaderProps) => {
  const { session, profile, signOut } = useAuthSession();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();

  const [sessionOpen, setSessionOpen] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const notices = useServiceNoticeStore((state) => state.notices);
  const topSeverity = highestSeverity(notices.map((item) => item.severity));
  const unreadDotClass = topSeverity
    ? chromeForSeverity(topSeverity).badge
    : null;

  const quoteQuery = useQuery({
    queryKey: ["account-quote"],
    queryFn: () => fetchAccountQuote(),
    enabled: profile?.role === "customer",
  });

  const displayName = profile?.displayName?.trim() || "Abonado";
  const greetingName = firstNameOf(displayName);

  const userCedula = profile?.loginCedula
    ? `V-${profile.loginCedula.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`
    : "Sin cédula";

  const initials =
    displayName
      .split(" ")
      .map((word) => word[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "AB";

  const contractNumber =
    quoteQuery.data?.contractId ||
    quoteQuery.data?.contractStateLabel ||
    (quoteQuery.data?.serviceLinked === false ? "Sin vínculo" : "Contrato");
  const zoneName = quoteQuery.data?.zone?.trim() || "Zona no disponible";

  const roleLabel =
    profile?.role === "technician"
      ? "Técnico de Campo"
      : profile?.role === "supervisor"
        ? "Supervisor de Zona"
        : "Abonado Residencial FTTH";

  const showCustomerActions =
    profile?.role !== "technician" && profile?.role !== "supervisor";

  // Franquicia: mostrar la organización padre (marca principal). Si ya es la
  // principal, `parent` viene null y usamos la organización de sesión.
  const headerBrand = session?.organization.parent ?? session?.organization;
  const orgName = headerBrand?.name?.trim() || "Innover";
  const orgLogoUrl = headerBrand?.logoUrl?.trim() || null;

  const handleSignOut = () => {
    setSessionOpen(false);
    void signOut();
  };

  const handleOpenBilling = () => {
    setSessionOpen(false);
    navigation.navigate("Facturación");
  };

  const handleOpenContract = () => {
    setSessionOpen(false);
    navigation.navigate("Contrato");
  };

  const handleOpenHelp = () => {
    setSessionOpen(false);
    navigation.navigate("Ayuda");
  };

  const handleOpenAdvisory = () => {
    setSessionOpen(false);
    navigation.navigate("CustomerTabs", { screen: "Chat" });
  };

  const handleOpenDevices = () => {
    setSessionOpen(false);
    navigation.navigate("Dispositivos");
  };

  const handleOpenOrganization = () => {
    setSessionOpen(false);
    navigation.navigate("Empresa");
  };

  return (
    <SafeAreaView edges={["top"]} className="bg-background">
      <View className="h-[72px] flex-row items-center justify-between gap-3 px-4">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <Pressable
            onPress={() => setSessionOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Abrir menú de sesión. ${orgName}`}
            hitSlop={6}
            className="size-11 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-card shadow-sm shadow-black/5 active:bg-muted">
            {orgLogoUrl ? (
              <Image
                source={{ uri: orgLogoUrl }}
                accessibilityLabel={`Logo de ${orgName}`}
                resizeMode="contain"
                style={{ width: 32, height: 32 }}
              />
            ) : (
              <InnoverIcon size={28} />
            )}
          </Pressable>

          <View className="min-w-0 flex-1">
            <Text
              className="text-md font-black tracking-tight text-foreground"
              numberOfLines={1}>
              {orgName}
            </Text>
            <Text
              className="text-[11px] font-medium text-muted-foreground"
              numberOfLines={1}>
              {subtitle.trim() || `Hola, ${greetingName}`}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          <ThemeToggle />

          <Pressable
            onPress={() => setNotificationsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Ver notificaciones del servicio"
            hitSlop={6}
            className="size-11 items-center justify-center rounded-full border border-border/70 bg-card shadow-sm shadow-black/5 active:bg-muted">
            <Icon as={Bell} size={18} className="text-foreground" />
            {unreadDotClass ? (
              <View
                className={`absolute right-2.5 top-2.5 size-2 rounded-full border border-card ${unreadDotClass}`}
              />
            ) : null}
          </Pressable>

          <Pressable
            onPress={() => setSessionOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Sesión iniciada como ${displayName}. Toca para ver el menú.`}
            hitSlop={6}
            className="relative size-11 items-center justify-center rounded-full border border-border/70 bg-card shadow-sm shadow-black/5 active:opacity-80">
            <Avatar alt={displayName} className="size-full">
              <AvatarFallback className="bg-primary/15">
                <Text className="text-xs font-black tracking-tight text-primary">
                  {initials}
                </Text>
              </AvatarFallback>
            </Avatar>
            <View className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-background bg-emerald-500" />
          </Pressable>
        </View>
      </View>

      <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <DialogContent className="max-w-md border-border/70 bg-card">
          <DialogHeader>
            <View className="flex-row items-center justify-between pr-6">
              <View className="flex-row items-center gap-2">
                <View className="size-9 items-center justify-center rounded-2xl bg-primary/10">
                  <InnoverIcon
                    size={18}
                    tone={
                      topSeverity
                        ? chromeForSeverity(topSeverity).tone
                        : "brand"
                    }
                  />
                </View>
                <DialogTitle className="text-base font-bold">
                  Notificaciones
                </DialogTitle>
              </View>
              {notices.length > 0 ? (
                <Badge
                  variant="outline"
                  className="border-primary/30 bg-primary/10">
                  <Text className="text-[10px] font-bold text-primary">
                    {notices.length === 1
                      ? "1 aviso"
                      : `${notices.length} avisos`}
                  </Text>
                </Badge>
              ) : null}
            </View>
            <DialogDescription className="text-xs text-muted-foreground">
              Avisos de red y comunicados del equipo técnico de Conexiones
              Innover
            </DialogDescription>
          </DialogHeader>

          <View className="gap-2.5 pt-1">
            {notices.length === 0 ? (
              <View className="items-center rounded-3xl border border-border/60 bg-muted/30 p-5">
                <View className="mb-2 size-11 items-center justify-center rounded-full bg-primary/10">
                  <InnoverIcon size={20} tone="brand" />
                </View>
                <Text className="text-xs font-semibold text-foreground">
                  No hay avisos del servicio
                </Text>
                <Text className="mt-1 text-center text-[11px] leading-relaxed text-muted-foreground">
                  Cuando haya un corte, una alerta de potencia o un trabajo en
                  tu zona, lo verás aquí.
                </Text>
              </View>
            ) : (
              notices.map((notice) => (
                <ServiceNoticeRow key={notice.id} notice={notice} />
              ))
            )}
          </View>

          <Button
            className="mt-2 h-11 min-h-11 w-full rounded-2xl bg-primary"
            onPress={() => setNotificationsOpen(false)}>
            <Text className="text-xs font-bold uppercase tracking-wider text-primary-foreground">
              Entendido
            </Text>
          </Button>
        </DialogContent>
      </Dialog>

      <SessionSideMenu
        open={sessionOpen}
        onOpenChange={setSessionOpen}
        displayName={displayName}
        organizationName={session?.organization.name ?? "Power by Innover"}
        organizationLogoUrl={session?.organization.logoUrl ?? null}
        initials={initials}
        userCedula={userCedula}
        roleLabel={roleLabel}
        contractNumber={contractNumber}
        zoneName={zoneName}
        showCustomerActions={showCustomerActions}
        onOpenBilling={handleOpenBilling}
        onOpenContract={handleOpenContract}
        onOpenHelp={handleOpenHelp}
        onOpenAdvisory={handleOpenAdvisory}
        onOpenDevices={handleOpenDevices}
        onOpenOrganization={handleOpenOrganization}
        onSignOut={handleSignOut}
      />
    </SafeAreaView>
  );
};
