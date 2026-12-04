import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { InnoverIcon } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { useAuthSession } from "@/features/auth/auth-session";
import { useLoginOrganization } from "@/features/auth/use-login-organization";
import {
  authenticateWithBiometrics,
  checkBiometricStatus,
  enrollBiometricsWithPrompt,
  unlinkBiometricAccount,
  type BiometricStatus,
} from "@/features/auth/biometric-gateway";
import { loginWithCedulaAndPassword } from "@/features/auth/session-gateway";
import { cn } from "@/lib/utils";
import type { UserNotice } from "@/lib/user-notice";
import {
  describePushRegisterResult,
  registerPushIfPossible,
} from "@/features/devices/devices-gateway";
import type { AppChannelSession } from "@/types/app-channel";
import { useNavigation } from "@react-navigation/native";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  Fingerprint,
  Info,
  Lock,
  User,
} from "lucide-react-native";
import * as React from "react";
import {
  ActivityIndicator,
  Alert as NativeAlert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  Image,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

type BiometricEnrollChoice = "fingerprint" | "password";

const BIOMETRIC_ENROLL_OPTIONS: {
  value: BiometricEnrollChoice;
  title: string;
  description: string;
  badge?: string;
}[] = [
  {
    value: "fingerprint",
    title: "Acceso con huella",
    description: "Entras al instante, sin escribir tu clave.",
    badge: "Recomendado",
  },
  {
    value: "password",
    title: "Solo con contraseña",
    description: "Seguirás ingresando con tu cédula y clave.",
  },
];

type PillInputProps = {
  icon: typeof User;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  accessibilityLabel: string;
  keyboardType?: "default" | "phone-pad" | "number-pad" | "email-address";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  secureTextEntry?: boolean;
  rightElement?: React.ReactNode;
  autoComplete?: "tel" | "name" | "password" | "off";
  maxLength?: number;
};

const PillInput = ({
  icon,
  placeholder,
  value,
  onChangeText,
  accessibilityLabel,
  keyboardType = "default",
  autoCapitalize = "none",
  secureTextEntry = false,
  rightElement,
  autoComplete,
  maxLength,
}: PillInputProps) => {
  return (
    <View className="min-h-14 h-14 w-full flex-row items-center rounded-full border border-border/80 bg-card/90 px-4 shadow-md shadow-black/20 dark:border-border/60 dark:bg-card/75">
      <View className="mr-3 items-center justify-center">
        <Icon as={icon} size={20} className="text-muted-foreground" />
      </View>
      <TextInput
        className="flex-1 text-base text-foreground"
        placeholder={placeholder}
        placeholderTextColor="hsl(220 20% 60%)"
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        secureTextEntry={secureTextEntry}
        accessibilityLabel={accessibilityLabel}
        autoComplete={autoComplete}
        maxLength={maxLength}
      />
      {rightElement ? <View className="ml-2">{rightElement}</View> : null}
    </View>
  );
};

const AmbientBackground = () => {
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
      <Svg width="100%" height="100%" className="absolute inset-0">
        <Defs>
          <RadialGradient
            id="cosmicBlueGlow"
            cx="85%"
            cy="15%"
            rx="75%"
            ry="55%"
            fx="85%"
            fy="15%">
            <Stop
              offset="0%"
              stopColor="rgb(51, 108, 255)"
              stopOpacity={0.28}
            />
            <Stop
              offset="45%"
              stopColor="rgb(51, 108, 255)"
              stopOpacity={0.1}
            />
            <Stop offset="100%" stopColor="rgb(5, 11, 24)" stopOpacity={0} />
          </RadialGradient>

          <RadialGradient
            id="cosmicCyanGlow"
            cx="15%"
            cy="85%"
            rx="65%"
            ry="50%"
            fx="15%"
            fy="85%">
            <Stop offset="0%" stopColor="rgb(6, 182, 212)" stopOpacity={0.22} />
            <Stop
              offset="50%"
              stopColor="rgb(51, 108, 255)"
              stopOpacity={0.08}
            />
            <Stop offset="100%" stopColor="rgb(5, 11, 24)" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="url(#cosmicBlueGlow)"
        />
        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="url(#cosmicCyanGlow)"
        />

        <Circle cx="12%" cy="18%" r="1" fill="white" opacity={0.6} />
        <Circle
          cx="88%"
          cy="24%"
          r="1.5"
          fill="rgb(56, 189, 248)"
          opacity={0.8}
        />
        <Circle cx="28%" cy="32%" r="1" fill="white" opacity={0.4} />
        <Circle cx="75%" cy="42%" r="1.2" fill="white" opacity={0.5} />
        <Circle
          cx="15%"
          cy="62%"
          r="1.5"
          fill="rgb(51, 108, 255)"
          opacity={0.7}
        />
        <Circle cx="35%" cy="85%" r="1" fill="white" opacity={0.5} />
        <Circle
          cx="60%"
          cy="92%"
          r="1.5"
          fill="rgb(56, 189, 248)"
          opacity={0.6}
        />
      </Svg>
    </View>
  );
};

const LoginAccentBar = () => {
  return <View className="my-1 h-1 w-12 rounded-full bg-primary" />;
};

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "IN";

export const LoginScreen = () => {
  const navigation = useNavigation();
  const { signIn } = useAuthSession();
  const { organization, unavailable } = useLoginOrganization();
  const organizationName = organization?.name?.trim() || "Innover";
  const organizationLogoUrl = organization?.logoUrl?.trim() || null;
  const organizationLegalName = organization?.legalName?.trim() || null;

  const [cedula, setCedula] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorNotice, setErrorNotice] = React.useState<UserNotice | null>(null);
  const [successNotice, setSuccessNotice] = React.useState<string | null>(null);
  const [infoNotice, setInfoNotice] = React.useState<string | null>(null);

  const [biometricStatus, setBiometricStatus] = React.useState<BiometricStatus>(
    {
      isHardwareAvailable: false,
      isEnrolled: false,
      savedCedula: null,
      hasSavedSession: false,
    },
  );

  const [showBiometricPrompt, setShowBiometricPrompt] = React.useState(false);
  const [pendingSession, setPendingSession] =
    React.useState<AppChannelSession | null>(null);
  const [enrollChoice, setEnrollChoice] =
    React.useState<BiometricEnrollChoice>("fingerprint");

  const refreshBiometrics = React.useCallback(async () => {
    const status = await checkBiometricStatus();
    setBiometricStatus(status);
  }, []);

  React.useEffect(() => {
    let isMounted = true;
    const loadInitialBiometrics = async () => {
      const status = await checkBiometricStatus();
      if (isMounted) {
        setBiometricStatus(status);
        if (status.savedCedula) {
          setCedula((prev) => prev || status.savedCedula || "");
        }
      }
    };
    void loadInitialBiometrics();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const handleTogglePassword = () => {
    setShowPassword((prev) => !prev);
  };

  const handleOpenTerms = () => {
    const providerName = organization?.name?.trim() || "tu proveedor";
    setInfoNotice(
      `Puedes consultar los términos de servicio comunicándote con atención al cliente de ${providerName}.`,
    );
  };

  const handleOpenPrivacy = () => {
    const providerName =
      organizationLegalName ||
      organization?.name?.trim() ||
      "tu proveedor";
    setInfoNotice(
      `Tus datos personales y de conexión están protegidos bajo las políticas de privacidad de ${providerName}.`,
    );
  };

  const finishSignIn = async (session: AppChannelSession) => {
    await signIn(session);
    // Best-effort: el chat funciona sin push. Nunca tumba el login.
    // P1: muestra el motivo si el registro falla (también en APK release).
    try {
      const pushResult = await registerPushIfPossible({ force: true });
      if (!pushResult.registered) {
        const copy = describePushRegisterResult(pushResult);
        NativeAlert.alert(copy.title, copy.body);
      }
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "error desconocido";
      console.warn("[push:register] unexpected", detail);
      NativeAlert.alert("No se registró el dispositivo", detail);
    }
    setIsSubmitting(false);
  };

  const handleLogin = async () => {
    setIsSubmitting(true);
    setErrorNotice(null);
    setInfoNotice(null);

    const result = await loginWithCedulaAndPassword({
      cedula,
      password,
    });

    if (!result.ok) {
      setIsSubmitting(false);
      setErrorNotice(result.notice);
      return;
    }

    // Si el dispositivo tiene sensor biométrico y aún no se ha activado, mostramos el modal de confirmación
    if (
      biometricStatus.isHardwareAvailable &&
      biometricStatus.isEnrolled &&
      !biometricStatus.hasSavedSession
    ) {
      setPendingSession(result.session);
      setEnrollChoice("fingerprint");
      setShowBiometricPrompt(true);
      setIsSubmitting(false);
      return;
    }

    await finishSignIn(result.session);
  };

  const handleConfirmBiometricEnrollment = async () => {
    if (!pendingSession) {
      return;
    }

    const currentSession = pendingSession;
    setPendingSession(null);
    setShowBiometricPrompt(false);

    if (enrollChoice === "password") {
      await finishSignIn(currentSession);
      return;
    }

    setIsSubmitting(true);
    await enrollBiometricsWithPrompt(
      currentSession,
      "Escanea tu huella para confirmar la activación",
    );
    await refreshBiometrics();
    await finishSignIn(currentSession);
  };

  const handleSkipBiometricEnrollment = async () => {
    if (!pendingSession) {
      return;
    }
    setShowBiometricPrompt(false);
    const currentSession = pendingSession;
    setPendingSession(null);
    await finishSignIn(currentSession);
  };

  const handleBiometricLogin = async () => {
    setIsSubmitting(true);
    setErrorNotice(null);
    setInfoNotice(null);
    setSuccessNotice(null);

    const result = await authenticateWithBiometrics(
      "Escanea tu huella dactilar para acceder a Innover",
    );

    if (!result.ok) {
      setIsSubmitting(false);
      if (!result.isCancelled) {
        if (result.requiresPassword) {
          setInfoNotice(result.message);
        } else {
          setErrorNotice({
            title: "No pudimos entrar",
            description: result.message,
          });
        }
      }
      return;
    }

    await finishSignIn(result.session);
  };

  const handleUnlinkBiometrics = async () => {
    await unlinkBiometricAccount();
    await refreshBiometrics();
    setInfoNotice("Se desvinculó el acceso biométrico de este dispositivo.");
  };

  return (
    <View className="flex-1 bg-background">
      <AmbientBackground />
      <SafeAreaView
        className="flex-1"
        edges={["top", "bottom", "left", "right"]}>
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView
            contentContainerClassName="flex-grow justify-between px-6 py-4"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Barra superior con Brand Tag y botón volver */}
            <View className="flex-row items-center justify-between gap-2 pb-3">
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                accessibilityLabel="Volver"
                className="min-h-11 min-w-11 h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card shadow-sm shadow-black/5 active:bg-muted">
                <Icon as={ArrowLeft} size={20} className="text-foreground" />
              </Pressable>

              <View className="max-w-[200px] flex-1 flex-row items-center gap-2 rounded-full border border-border/70 bg-card/90 px-3 py-1.5 shadow-sm shadow-black/5">
                {organizationLogoUrl ? (
                  <Image
                    source={{ uri: organizationLogoUrl }}
                    accessibilityLabel={`Logo de ${organizationName}`}
                    resizeMode="contain"
                    style={{ width: 28, height: 28 }}
                  />
                ) : organization ? (
                  <View
                    accessibilityLabel={organizationName}
                    className="size-7 items-center justify-center rounded-full bg-primary/15">
                    <Text className="text-[10px] font-black text-primary">
                      {initialsFor(organizationName)}
                    </Text>
                  </View>
                ) : (
                  <InnoverIcon size={28} />
                )}
                <View className="min-w-0 flex-1">
                  <Text
                    className="text-xs font-bold uppercase tracking-wider text-foreground"
                    numberOfLines={1}>
                    {organizationName}
                  </Text>
                  <Text className="text-[10px] uppercase text-muted-foreground">
                    App Innover
                  </Text>
                </View>
              </View>

              <ThemeToggle />
            </View>

            {/* Contenido principal */}
            <View className="gap-5 pt-1">
              {/* Badge superior corporativo */}
              <View className="flex-row items-center">
                <View className="flex-row items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 dark:border-primary/20 dark:bg-primary/15">
                  <View className="size-2 rounded-full bg-primary" />
                  <Text
                    className="text-[11px] font-semibold uppercase tracking-wider text-primary"
                    numberOfLines={1}>
                    {`${organizationName} · Gestiona tu internet desde casa`}
                  </Text>
                </View>
              </View>

              {/* Título referente a la empresa y al inicio de sesión */}
              <View className="gap-1.5">
                <Text className="text-3xl font-extrabold tracking-tight text-foreground">
                  Iniciar Sesión
                </Text>

                <LoginAccentBar />
                <Text className="pt-1 text-sm leading-relaxed text-muted-foreground">
                  Ingresa tu cédula y contraseña. Clientes, técnicos y
                  supervisores usan el mismo acceso.
                </Text>
              </View>

              {/* Avisos de error, éxito o información */}
              {unavailable ? (
                <Alert icon={CircleAlert} variant="destructive">
                  <AlertTitle>Proveedor no disponible</AlertTitle>
                  <AlertDescription>{unavailable}</AlertDescription>
                </Alert>
              ) : null}

              {errorNotice ? (
                <Alert icon={CircleAlert} variant="destructive">
                  <AlertTitle>{errorNotice.title}</AlertTitle>
                  <AlertDescription>{errorNotice.description}</AlertDescription>
                </Alert>
              ) : null}

              {successNotice ? (
                <Alert icon={CircleCheck}>
                  <AlertTitle>Clave de acceso lista</AlertTitle>
                  <AlertDescription>{successNotice}</AlertDescription>
                </Alert>
              ) : null}

              {infoNotice ? (
                <Alert icon={Info}>
                  <AlertTitle>Información</AlertTitle>
                  <AlertDescription>{infoNotice}</AlertDescription>
                </Alert>
              ) : null}

              {/* Sección de Acceso con Huella Dactilar */}
              {biometricStatus.isHardwareAvailable &&
              biometricStatus.isEnrolled ? (
                biometricStatus.hasSavedSession ? (
                  /* Tarjeta de Inicio Rápido con Huella Dactilar vinculada */
                  <View className="gap-2.5 rounded-2xl border border-cyan-500/35 bg-card/90 p-4 shadow-xl shadow-cyan-500/10 dark:border-cyan-500/30">
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center gap-2">
                        <View className="size-2 rounded-full bg-cyan-400" />
                        <Text className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                          Acceso Biométrico Activo
                        </Text>
                      </View>
                      {biometricStatus.savedCedula ? (
                        <Text className="text-xs font-semibold text-muted-foreground">
                          V-{biometricStatus.savedCedula}
                        </Text>
                      ) : null}
                    </View>

                    <Button
                      className="min-h-14 h-14 w-full flex-row items-center justify-center gap-3 rounded-full border border-cyan-400/50 bg-cyan-500/20 shadow-lg shadow-cyan-500/20 active:bg-cyan-500/30"
                      onPress={() => {
                        void handleBiometricLogin();
                      }}
                      disabled={isSubmitting}
                      accessibilityLabel="Ingresar con huella dactilar">
                      <Icon
                        as={Fingerprint}
                        size={24}
                        className="text-cyan-300"
                      />
                      <Text className="text-base font-bold text-cyan-100">
                        Ingresar con Huella Dactilar
                      </Text>
                    </Button>

                    <View className="flex-row items-center justify-between px-1">
                      <Text className="text-[11px] text-muted-foreground">
                        Escanea tu huella para acceder al instante
                      </Text>
                      <Pressable
                        onPress={() => void handleUnlinkBiometrics()}
                        accessibilityRole="button"
                        accessibilityLabel="Desvincular huella de esta cuenta"
                        className="min-h-11 items-center justify-center py-1">
                        <Text className="text-[11px] font-semibold text-rose-400 underline">
                          Desvincular
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null
              ) : null}

              {/* Separador cuando hay huella vinculada */}
              {biometricStatus.hasSavedSession ? (
                <View className="my-1 flex-row items-center">
                  <View className="h-[1px] flex-1 bg-border/80" />
                  <Text
                    variant="muted"
                    className="px-3 text-xs font-medium uppercase">
                    o ingresa con tu contraseña
                  </Text>
                  <View className="h-[1px] flex-1 bg-border/80" />
                </View>
              ) : null}

              {/* Formulario de Cédula y Clave */}
              <View className="gap-3.5">
                {/* Campo Cédula de Identidad */}
                <PillInput
                  icon={User}
                  placeholder="Cédula"
                  accessibilityLabel="Cédula"
                  value={cedula}
                  onChangeText={setCedula}
                  autoComplete="off"
                  maxLength={16}
                />

                <PillInput
                  icon={Lock}
                  placeholder="Contraseña"
                  accessibilityLabel="Contraseña"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  rightElement={
                    <Pressable
                      onPress={handleTogglePassword}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword ? "Ocultar contraseña" : "Ver contraseña"
                      }
                      className="min-h-11 min-w-11 items-center justify-center p-2"
                      hitSlop={8}>
                      <Icon
                        as={showPassword ? EyeOff : Eye}
                        size={20}
                        className="text-muted-foreground"
                      />
                    </Pressable>
                  }
                />

                <Button
                  className="min-h-14 h-14 w-full flex-row items-center justify-center gap-2 rounded-full bg-primary shadow-xl shadow-primary/35 active:opacity-90"
                  onPress={() => {
                    void handleLogin();
                  }}
                  disabled={isSubmitting}
                  accessibilityLabel="Entrar a mi cuenta">
                  {isSubmitting ? (
                    <View className="flex-row items-center gap-2">
                      <ActivityIndicator size="small" color="white" />
                      <Text className="text-base font-bold text-primary-foreground">
                        Iniciando sesión…
                      </Text>
                    </View>
                  ) : (
                    <View className="flex-row items-center gap-2">
                      <Text className="text-base font-bold text-primary-foreground">
                        Entrar a mi cuenta
                      </Text>
                      <Icon
                        as={ArrowRight}
                        size={18}
                        className="text-primary-foreground"
                      />
                    </View>
                  )}
                </Button>
              </View>
            </View>

            {/* Aviso de términos y privacidad al pie */}
            <View className="mt-8 items-center pb-2">
              <Text variant="muted" className="text-center text-xs leading-4">
                {organizationLegalName || organizationName} · App Innover
              </Text>
              <View className="mt-0.5 flex-row items-center gap-1">
                <Pressable
                  accessibilityRole="link"
                  onPress={handleOpenTerms}
                  className="min-h-11 items-center justify-center py-2">
                  <Text className="text-xs font-semibold text-muted-foreground underline">
                    Términos de Servicio
                  </Text>
                </Pressable>
                <Text variant="muted" className="text-xs">
                  ·
                </Text>
                <Pressable
                  accessibilityRole="link"
                  onPress={handleOpenPrivacy}
                  className="min-h-11 items-center justify-center py-2">
                  <Text className="text-xs font-semibold text-muted-foreground underline">
                    Política de Privacidad
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Drawer
        open={showBiometricPrompt}
        onOpenChange={(open) => {
          if (!open) {
            void handleSkipBiometricEnrollment();
          }
        }}>
        <DrawerContent className="bg-card">
          <DrawerHeader>
            <DrawerTitle>Activa el acceso con huella</DrawerTitle>
            <DrawerDescription>
              {`Elige cómo quieres entrar a tu cuenta de ${organizationName} la próxima vez.`}
            </DrawerDescription>
          </DrawerHeader>

          <View accessibilityRole="radiogroup" className="px-6 py-2">
            {BIOMETRIC_ENROLL_OPTIONS.map((option, index) => {
              const isSelected = enrollChoice === option.value;

              return (
                <View key={option.value}>
                  {index > 0 ? <Separator className="bg-border/70" /> : null}
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${option.title}. ${option.description}`}
                    onPress={() => {
                      setEnrollChoice(option.value);
                    }}
                    className="min-h-11 flex-row items-center justify-between gap-3 py-3.5 active:opacity-80">
                    <View className="flex-1 gap-1 pr-2">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-medium text-foreground">
                          {option.title}
                        </Text>
                        {option.badge ? (
                          <Badge variant="secondary">
                            <Text>{option.badge}</Text>
                          </Badge>
                        ) : null}
                      </View>
                      <Text className="text-sm leading-5 text-muted-foreground">
                        {option.description}
                      </Text>
                    </View>
                    <View
                      className={cn(
                        "size-5 items-center justify-center rounded-full border-2",
                        isSelected
                          ? "border-primary"
                          : "border-muted-foreground/40",
                      )}>
                      {isSelected ? (
                        <View className="size-2.5 rounded-full bg-primary" />
                      ) : null}
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <DrawerFooter>
            <Button
              className="h-12 min-h-12 w-full rounded-full"
              onPress={() => {
                void handleConfirmBiometricEnrollment();
              }}
              accessibilityLabel={
                enrollChoice === "fingerprint"
                  ? "Activar acceso con huella"
                  : "Continuar solo con contraseña"
              }>
              <Text>
                {enrollChoice === "fingerprint"
                  ? "Activar huella"
                  : "Continuar sin huella"}
              </Text>
            </Button>
            <DrawerClose asChild>
              <Button
                variant="ghost"
                className="h-12 min-h-12 w-full"
                onPress={() => {
                  void handleSkipBiometricEnrollment();
                }}
                accessibilityLabel="Ahora no">
                <Text>Ahora no</Text>
              </Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </View>
  );
};
