import type { ApiHomeTicket, ApiTicket, ApiTicketStage } from "@/types/app-channel";
import type {
  AppCaso,
  CasoPriority,
  CasoStatus,
  TicketStage,
} from "@/types/domain";

const isCasoStatus = (value: string): value is CasoStatus =>
  value === "open" ||
  value === "scheduled" ||
  value === "done" ||
  value === "cancelled";

const isCasoPriority = (value: string): value is CasoPriority =>
  value === "low" ||
  value === "medium" ||
  value === "high" ||
  value === "urgent";

const normalizePriority = (value: unknown): CasoPriority => {
  if (typeof value !== "string") {
    return "medium";
  }
  const raw = value.trim().toLowerCase();
  if (isCasoPriority(raw)) {
    return raw;
  }
  if (raw === "baja" || raw === "low") {
    return "low";
  }
  if (raw === "media" || raw === "normal" || raw === "medium") {
    return "medium";
  }
  if (raw === "alta" || raw === "high") {
    return "high";
  }
  if (raw === "urgente" || raw === "urgent" || raw === "critica" || raw === "crítica") {
    return "urgent";
  }
  return "medium";
};

const mapTicketStages = (
  stages: ApiTicketStage[] | null | undefined,
): TicketStage[] | null => {
  if (!stages?.length) {
    return null;
  }
  return stages.map((stage) => ({
    key: stage.key,
    label: stage.label,
    reached: Boolean(stage.reached),
    current: Boolean(stage.current),
  }));
};

const mapStageFields = (row: {
  stage?: string | null;
  stage_label?: string | null;
  stage_index?: number | null;
  stage_total?: number | null;
  stages?: ApiTicketStage[] | null;
  cta_label?: string | null;
  window_label?: string | null;
}) => ({
  stage: row.stage ?? null,
  stageLabel: row.stage_label ?? null,
  stageIndex:
    typeof row.stage_index === "number" && Number.isFinite(row.stage_index)
      ? row.stage_index
      : null,
  stageTotal:
    typeof row.stage_total === "number" && Number.isFinite(row.stage_total)
      ? row.stage_total
      : null,
  stages: mapTicketStages(row.stages),
  ctaLabel: row.cta_label ?? null,
  windowLabel: row.window_label ?? null,
});

export const mapApiTicket = (row: ApiTicket): AppCaso => {
  const status = isCasoStatus(row.status) ? row.status : "open";
  const statusLabel =
    (typeof row.status_label === "string" && row.status_label.trim()) ||
    (isCasoStatus(row.status) ? null : String(row.status));
  const stageFields = mapStageFields(row);

  return {
    id: row.id,
    wisproIssueId: null,
    wisproPublicId: row.public_id,
    title: row.title,
    cause: row.cause,
    status,
    priority: normalizePriority(row.priority),
    clientName: null,
    clientPhone: null,
    mapsUrl: row.maps_url,
    latitude: row.latitude,
    longitude: row.longitude,
    addressText: row.address,
    windowStart: row.window_start,
    windowEnd: row.window_end,
    windowLabel: stageFields.windowLabel,
    facadeMediaUrl: null,
    resolutionObservation: row.resolution,
    employeeId: null,
    employeeName: row.technician?.name ?? row.technician_name ?? null,
    closedAt: row.closed_at,
    technicianPhone: row.technician?.phone ?? null,
    description: row.description ?? null,
    kindLabel: row.kind_label ?? null,
    statusLabel,
    priorityLabel: row.priority_label ?? null,
    stage: stageFields.stage,
    stageLabel: stageFields.stageLabel,
    stageIndex: stageFields.stageIndex,
    stageTotal: stageFields.stageTotal,
    stages: stageFields.stages,
    ctaLabel: stageFields.ctaLabel,
  };
};

/** Card lean de home → mismo `AppCaso` (campos de detalle quedan null). */
export const mapApiHomeTicket = (row: ApiHomeTicket): AppCaso => {
  const status = isCasoStatus(row.status) ? row.status : "open";
  const statusLabel =
    (typeof row.status_label === "string" && row.status_label.trim()) ||
    (isCasoStatus(row.status) ? null : String(row.status));
  const stageFields = mapStageFields(row);

  return {
    id: row.id,
    wisproIssueId: null,
    wisproPublicId: row.public_id,
    title: row.title,
    cause: null,
    status,
    priority: normalizePriority(row.priority),
    clientName: null,
    clientPhone: null,
    mapsUrl: null,
    latitude: null,
    longitude: null,
    addressText: null,
    windowStart: row.window_start,
    windowEnd: row.window_end,
    windowLabel: stageFields.windowLabel,
    facadeMediaUrl: null,
    resolutionObservation: null,
    employeeId: null,
    employeeName: row.technician_name,
    closedAt: null,
    technicianPhone: null,
    description: null,
    kindLabel: row.kind_label ?? null,
    statusLabel,
    priorityLabel: row.priority_label ?? null,
    stage: stageFields.stage,
    stageLabel: stageFields.stageLabel,
    stageIndex: stageFields.stageIndex,
    stageTotal: stageFields.stageTotal,
    stages: stageFields.stages,
    ctaLabel: stageFields.ctaLabel,
  };
};
