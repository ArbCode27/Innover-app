import type { PaymentMethodId } from "@/types/domain";
import type { NavigatorScreenParams } from "@react-navigation/native";

/** Flujo de pago: `optionId` distingue cuentas SAE; `methodKey` filtra el GET. */
export type PaymentFlowParams = {
  optionId: string;
  methodKey: PaymentMethodId;
};

export type BillingStackParamList = {
  Pagos: undefined;
  MetodoPago: undefined;
  ConfirmarBanco: PaymentFlowParams;
  DatosPago: PaymentFlowParams;
  AdjuntarComprobante: PaymentFlowParams;
  PagoRecibido: PaymentFlowParams;
};

export type CustomerTabParamList = {
  Inicio: undefined;
  Chat: { intent?: "report-outage" | "confirm-connection" } | undefined;
  "Mi ticket": undefined;
};

export type CustomerStackParamList = {
  CustomerTabs: NavigatorScreenParams<CustomerTabParamList> | undefined;
  Facturación: NavigatorScreenParams<BillingStackParamList> | undefined;
  Contrato: undefined;
  Ayuda: { faqId?: string } | undefined;
  Dispositivos: undefined;
  Empresa: undefined;
};

export type TechnicianTabParamList = {
  Cola: undefined;
  Chat: undefined;
  Resueltos: undefined;
};

export type TechnicianStackParamList = {
  TechnicianTabs: NavigatorScreenParams<TechnicianTabParamList> | undefined;
  Caso: { casoId: string };
  Empresa: undefined;
};

export type SupervisorTabParamList = {
  Equipo: undefined;
  Resueltos: undefined;
  Métricas: undefined;
  Incidencias: { board?: number; port?: number } | undefined;
};

export type SupervisorStackParamList = {
  SupervisorTabs: NavigatorScreenParams<SupervisorTabParamList> | undefined;
  TicketDetalle: { casoId: string };
  Incidencias: { board?: number; port?: number } | undefined;
  Empresa: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  CustomerApp: NavigatorScreenParams<CustomerStackParamList> | undefined;
  TechnicianApp: NavigatorScreenParams<TechnicianStackParamList> | undefined;
  SupervisorApp: NavigatorScreenParams<SupervisorStackParamList> | undefined;
  UiKitPreview: undefined;
};
