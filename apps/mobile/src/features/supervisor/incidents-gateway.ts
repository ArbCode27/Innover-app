import { apiClient } from "@/lib/api-client";
import type {
  AppProfile,
  PonDisconnectedClient,
  PonIncident,
  PonIncidentsResponse,
  PonPortSummary,
} from "@/types/domain";

const isMockProfile = (profile: AppProfile | null): boolean =>
  Boolean(profile?.userId.startsWith("mock-"));

const requireSupervisor = (profile: AppProfile | null) => {
  if (!profile || profile.role !== "supervisor") {
    throw new Error("Solo un supervisor o gerente puede acceder a las incidencias PON.");
  }
};

// ==========================================
// ESTADO EN MEMORIA PARA PERFILES MOCK / DEV
// ==========================================

const INITIAL_MOCK_INCIDENTS: PonIncident[] = [
  {
    id: "uuid-alerta-pon-1-3",
    board: 1,
    port: 3,
    incidentType: "massive_outage",
    affectedCount: 12,
    losCount: 12,
    alteredCount: 0,
    status: "active",
    firstDetectedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    lastAlertSentAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    acknowledgedAt: null,
    durationText: "Hace 45 min",
    clientsCount: 12,
  },
  {
    id: "uuid-alerta-pon-1-5",
    board: 1,
    port: 5,
    incidentType: "altered_power",
    affectedCount: 8,
    losCount: 2,
    alteredCount: 6,
    status: "active",
    firstDetectedAt: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
    lastAlertSentAt: new Date(Date.now() - 50 * 60 * 1000).toISOString(),
    acknowledgedAt: null,
    durationText: "Hace 1h 50m",
    clientsCount: 8,
  },
];

const INITIAL_MOCK_CLIENTS: PonDisconnectedClient[] = [
  {
    id: 101,
    clientId: 540,
    name: "Carlos Mendoza",
    phone: "+584121234567",
    cedula: "V-18234567",
    zone: "Sector A · Urb. Los Pinos",
    board: 1,
    port: 3,
    sn: "HWTC12345678",
    onuExternalId: "1_3_14",
    status: "LOS",
    rxSignal: -34.5,
    incidentType: "LOS",
    startedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    durationMs: 45 * 60 * 1000,
    durationText: "Hace 45 min",
  },
  {
    id: 102,
    clientId: 541,
    name: "María Eugenia Rodríguez",
    phone: "+584149876543",
    cedula: "V-14892110",
    zone: "Sector A · Manzana 4",
    board: 1,
    port: 3,
    sn: "HWTC87654321",
    onuExternalId: "1_3_15",
    status: "LOS",
    rxSignal: null,
    incidentType: "LOS",
    startedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    durationMs: 45 * 60 * 1000,
    durationText: "Hace 45 min",
  },
  {
    id: 103,
    clientId: 542,
    name: "Juan Carlos Pérez",
    phone: "+584245551234",
    cedula: "V-20112334",
    zone: "Sector A · Vía Principal",
    board: 1,
    port: 3,
    sn: "ZTEG11223344",
    onuExternalId: "1_3_16",
    status: "LOS",
    rxSignal: null,
    incidentType: "LOS",
    startedAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
    durationMs: 42 * 60 * 1000,
    durationText: "Hace 42 min",
  },
  {
    id: 104,
    clientId: 543,
    name: "Ana Isabel Castillo",
    phone: "+584167890123",
    cedula: "V-16741852",
    zone: "Av. Bolívar · Edf. Centro",
    board: 1,
    port: 5,
    sn: "HWTC99887766",
    onuExternalId: "1_5_02",
    status: "Potencia alterada",
    rxSignal: -32.4,
    incidentType: "Potencia alterada",
    startedAt: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
    durationMs: 110 * 60 * 1000,
    durationText: "Hace 1h 50m",
  },
  {
    id: 105,
    clientId: 544,
    name: "Pedro José Gómez",
    phone: "+584124443322",
    cedula: "V-19332115",
    zone: "Res. Las Acacias · Torre B",
    board: 1,
    port: 5,
    sn: "ZTEG55667788",
    onuExternalId: "1_5_07",
    status: "Potencia alterada",
    rxSignal: -31.8,
    incidentType: "Potencia alterada",
    startedAt: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
    durationMs: 95 * 60 * 1000,
    durationText: "Hace 1h 35m",
  },
  {
    id: 106,
    clientId: 545,
    name: "Roberto Antonio Sánchez",
    phone: "+584241112233",
    cedula: "V-12456789",
    zone: "Sector Centro · Calle Sucre",
    board: 1,
    port: 5,
    sn: "HWTC44332211",
    onuExternalId: "1_5_11",
    status: "Power fail",
    rxSignal: null,
    incidentType: "Power fail",
    startedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    durationMs: 60 * 60 * 1000,
    durationText: "Hace 1h",
  },
  {
    id: 107,
    clientId: 546,
    name: "Elena Sofía Morales",
    phone: "+584143339988",
    cedula: "V-22987654",
    zone: "Urb. Mirador del Este",
    board: 1,
    port: 1,
    sn: "ZTEG88990011",
    onuExternalId: "1_1_04",
    status: "Offline",
    rxSignal: null,
    incidentType: "Offline",
    startedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    durationMs: 30 * 60 * 1000,
    durationText: "Hace 30 min",
  },
];

let mockIncidents = [...INITIAL_MOCK_INCIDENTS];
let mockClients = [...INITIAL_MOCK_CLIENTS];

const computeMockResponse = (options?: {
  board?: number;
  port?: number;
  status?: string;
}): PonIncidentsResponse => {
  let filteredClients = [...mockClients];

  if (options?.board != null) {
    filteredClients = filteredClients.filter((c) => c.board === options.board);
  }
  if (options?.port != null) {
    filteredClients = filteredClients.filter((c) => c.port === options.port);
  }
  if (options?.status && options.status !== "all") {
    filteredClients = filteredClients.filter(
      (c) => c.incidentType === options.status,
    );
  }

  const activeIncidents = mockIncidents.filter((inc) => inc.status === "active");

  const totalLos = mockClients.filter((c) => c.incidentType === "LOS").length;
  const totalAlteredPower = mockClients.filter(
    (c) => c.incidentType === "Potencia alterada",
  ).length;
  const totalPowerFail = mockClients.filter(
    (c) => c.incidentType === "Power fail",
  ).length;
  const totalOffline = mockClients.length;

  // Resumen de puertos PON conocidos
  const portGroupKeys = [
    { board: 1, port: 3, total: 64 },
    { board: 1, port: 5, total: 64 },
    { board: 1, port: 1, total: 64 },
    { board: 1, port: 2, total: 64 },
    { board: 2, port: 1, total: 64 },
  ];

  const portsSummary: PonPortSummary[] = portGroupKeys.map((p) => {
    const affected = mockClients.filter(
      (c) => c.board === p.board && c.port === p.port,
    ).length;
    const online = Math.max(0, p.total - affected);
    const healthRatio = Math.round((online / p.total) * 100);
    const hasActiveAlert = activeIncidents.some(
      (inc) => inc.board === p.board && inc.port === p.port,
    );
    return {
      board: p.board,
      port: p.port,
      total: p.total,
      online,
      affected,
      healthRatio,
      hasActiveAlert,
    };
  });

  return {
    metrics: {
      totalOnus: 1420,
      totalOnline: Math.max(0, 1420 - totalOffline),
      totalLos,
      totalAlteredPower,
      totalPowerFail,
      totalOffline,
      totalPortsInAlert: activeIncidents.length,
    },
    incidents: activeIncidents,
    portsSummary,
    disconnectedClients: filteredClients,
  };
};

export const fetchSupervisorIncidents = async (
  profile: AppProfile | null,
  options?: {
    board?: number;
    port?: number;
    status?: string;
  },
): Promise<PonIncidentsResponse> => {
  requireSupervisor(profile);

  if (isMockProfile(profile)) {
    return computeMockResponse(options);
  }

  try {
    return await apiClient.getSupervisorIncidents(options);
  } catch (error) {
    if (__DEV__) {
      console.warn("[incidents-gateway] API falló, usando datos de prueba locales:", error);
      return computeMockResponse(options);
    }
    throw error;
  }
};

export const acknowledgeSupervisorIncident = async (
  profile: AppProfile | null,
  incidentId: string,
): Promise<{ success: boolean; acknowledged: boolean }> => {
  requireSupervisor(profile);

  if (isMockProfile(profile)) {
    mockIncidents = mockIncidents.map((inc) =>
      inc.id === incidentId
        ? { ...inc, acknowledgedAt: new Date().toISOString() }
        : inc,
    );
    return { success: true, acknowledged: true };
  }

  try {
    const res = await apiClient.postSupervisorIncidentAction({
      action: "acknowledge",
      incidentId,
    });
    return { success: Boolean(res.success), acknowledged: true };
  } catch (error) {
    if (__DEV__) {
      mockIncidents = mockIncidents.map((inc) =>
        inc.id === incidentId
          ? { ...inc, acknowledgedAt: new Date().toISOString() }
          : inc,
      );
      return { success: true, acknowledged: true };
    }
    throw error;
  }
};

export const resolveSupervisorIncident = async (
  profile: AppProfile | null,
  board: number,
  port: number,
): Promise<{ success: boolean; resolved: boolean }> => {
  requireSupervisor(profile);

  if (isMockProfile(profile)) {
    mockIncidents = mockIncidents.filter(
      (inc) => !(inc.board === board && inc.port === port),
    );
    mockClients = mockClients.filter(
      (c) => !(c.board === board && c.port === port),
    );
    return { success: true, resolved: true };
  }

  try {
    const res = await apiClient.postSupervisorIncidentAction({
      action: "resolve",
      board,
      port,
    });
    return { success: Boolean(res.success), resolved: true };
  } catch (error) {
    if (__DEV__) {
      mockIncidents = mockIncidents.filter(
        (inc) => !(inc.board === board && inc.port === port),
      );
      mockClients = mockClients.filter(
        (c) => !(c.board === board && c.port === port),
      );
      return { success: true, resolved: true };
    }
    throw error;
  }
};

export const simulateSupervisorPushAlert = async (
  profile: AppProfile | null,
  board: number,
  port: number,
): Promise<{ success: boolean }> => {
  requireSupervisor(profile);

  if (isMockProfile(profile)) {
    // Restaurar si ya no existía
    const existing = mockIncidents.find(
      (inc) => inc.board === board && inc.port === port,
    );
    if (!existing) {
      mockIncidents.push({
        id: `simulated-${Date.now()}`,
        board,
        port,
        incidentType: "massive_outage",
        affectedCount: 12,
        losCount: 12,
        alteredCount: 0,
        status: "active",
        firstDetectedAt: new Date().toISOString(),
        acknowledgedAt: null,
        durationText: "Hace menos de 1 min",
        clientsCount: 12,
      });
      // Restaurar clientes
      const sampleClients = INITIAL_MOCK_CLIENTS.filter(
        (c) => c.board === board && c.port === port,
      );
      for (const sc of sampleClients) {
        if (!mockClients.some((mc) => mc.id === sc.id)) {
          mockClients.push(sc);
        }
      }
    }
    return { success: true };
  }

  try {
    const res = await apiClient.postSupervisorIncidentAction({
      action: "simulate_push",
      board,
      port,
    });
    return { success: Boolean(res.success) };
  } catch (error) {
    if (__DEV__) {
      return { success: true };
    }
    throw error;
  }
};
