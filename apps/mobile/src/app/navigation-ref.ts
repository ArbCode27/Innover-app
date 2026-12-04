import type { RootStackParamList } from "@/app/navigation-types";
import { createNavigationContainerRef } from "@react-navigation/native";

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export const openInboxChat = () => {
  if (!navigationRef.isReady()) {
    return;
  }

  const state = navigationRef.getRootState();
  if (!state) {
    return;
  }
  const current = state.routes[state.index ?? 0];
  if (!current) {
    return;
  }

  if (current.name === "CustomerApp") {
    navigationRef.navigate("CustomerApp", {
      screen: "CustomerTabs",
      params: { screen: "Chat" },
    });
    return;
  }

  if (current.name === "TechnicianApp") {
    navigationRef.navigate("TechnicianApp", {
      screen: "TechnicianTabs",
      params: { screen: "Chat" },
    });
    return;
  }

  if (current.name === "SupervisorApp") {
    navigationRef.navigate("SupervisorApp", {
      screen: "SupervisorTabs",
      params: { screen: "Equipo" },
    });
  }
};

export const openMyTicket = () => {
  if (!navigationRef.isReady()) {
    return;
  }

  navigationRef.navigate("CustomerApp", {
    screen: "CustomerTabs",
    params: { screen: "Mi ticket" },
  });
};

export const openSupervisorIncidents = (params?: {
  board?: number;
  port?: number;
}) => {
  if (!navigationRef.isReady()) {
    return;
  }

  navigationRef.navigate("SupervisorApp", {
    screen: "SupervisorTabs",
    params: {
      screen: "Incidencias",
      params,
    },
  });
};

export const openAlertsOrQueue = () => {
  if (!navigationRef.isReady()) {
    return;
  }
  const state = navigationRef.getRootState();
  if (!state) {
    return;
  }
  const current = state.routes[state.index ?? 0];
  if (!current) {
    return;
  }

  if (current.name === "SupervisorApp") {
    openSupervisorIncidents();
    return;
  }

  if (current.name === "TechnicianApp") {
    navigationRef.navigate("TechnicianApp", {
      screen: "TechnicianTabs",
      params: { screen: "Cola" },
    });
    return;
  }

  if (current.name === "CustomerApp") {
    navigationRef.navigate("CustomerApp", {
      screen: "CustomerTabs",
      params: { screen: "Inicio" },
    });
  }
};

export const openTechnicianCaso = (casoId: string) => {
  if (!navigationRef.isReady()) {
    setTimeout(() => openTechnicianCaso(casoId), 250);
    return;
  }

  navigationRef.navigate("TechnicianApp", {
    screen: "Caso",
    params: { casoId },
  });
};

export const openTechnicianQueue = () => {
  if (!navigationRef.isReady()) {
    setTimeout(() => openTechnicianQueue(), 250);
    return;
  }

  navigationRef.navigate("TechnicianApp", {
    screen: "TechnicianTabs",
    params: { screen: "Cola" },
  });
};

export const openSupervisorTicketDetail = (casoId: string) => {
  if (!navigationRef.isReady()) {
    setTimeout(() => openSupervisorTicketDetail(casoId), 250);
    return;
  }

  navigationRef.navigate("SupervisorApp", {
    screen: "TicketDetalle",
    params: { casoId },
  });
};

export const openTicketForRole = (options: {
  ticketId?: string | null;
  role?: string | null;
}) => {
  if (!navigationRef.isReady()) {
    setTimeout(() => openTicketForRole(options), 250);
    return;
  }

  const { ticketId, role } = options;

  if (role === "technician") {
    if (ticketId) {
      openTechnicianCaso(ticketId);
      return;
    }
    openTechnicianQueue();
    return;
  }

  if (role === "supervisor") {
    if (ticketId) {
      openSupervisorTicketDetail(ticketId);
      return;
    }
    navigationRef.navigate("SupervisorApp", {
      screen: "SupervisorTabs",
      params: { screen: "Equipo" },
    });
    return;
  }

  if (role === "customer") {
    openMyTicket();
    return;
  }

  // Fallback examinando la jerarquía activa de navegación
  const state = navigationRef.getRootState();
  const current = state?.routes[state?.index ?? 0];
  if (current?.name === "TechnicianApp") {
    if (ticketId) {
      openTechnicianCaso(ticketId);
      return;
    }
    openTechnicianQueue();
    return;
  }

  if (current?.name === "SupervisorApp") {
    if (ticketId) {
      openSupervisorTicketDetail(ticketId);
      return;
    }
    navigationRef.navigate("SupervisorApp", {
      screen: "SupervisorTabs",
      params: { screen: "Equipo" },
    });
    return;
  }

  openMyTicket();
};
