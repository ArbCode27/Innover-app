/**
 * Colores de acento nativos para las notificaciones del sistema (Android).
 *
 * Android exige códigos hexadecimales para teñir el ícono pequeño de la barra de estado,
 * el encabezado de la notificación y configurar la luz LED del canal (lightColor).
 *
 * Este módulo centraliza los tokens nativos en src/lib para mantener src/features
 * libre de literales hex (#...) cumpliendo con las reglas arquitectónicas del proyecto.
 */
export const NOTIFICATION_COLORS = {
  /** Azul de marca Star Conectados (usado en chat, tickets y comunicados generales) */
  brand: "#336CFF",
  /** Rojo de alerta crítica (corte de fibra óptica o caída masiva de enlace) */
  critical: "#EF4444",
  /** Ámbar de advertencia (potencia óptica alterada o latencia elevada) */
  warning: "#F59E0B",
  /** Azul primario para comunicados técnicos y mantenimiento programado */
  info: "#336CFF",
  /** Verde esmeralda para servicio restablecido */
  success: "#10B981",
} as const;

export type NotificationSeverityColor = keyof typeof NOTIFICATION_COLORS;
