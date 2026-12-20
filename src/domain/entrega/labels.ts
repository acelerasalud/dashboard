import type {
  AlertSeverity,
  AlertStatus,
  DeliveryStatus,
} from "./entities";

export function deliveryStatusLabel(status: DeliveryStatus): string {
  if (status === "sin_lanzar") return "Sin lanzar";
  if (status === "vendiendo") return "Vendiendo";
  if (status === "estancado") return "Estancado";
  return "Inactivo";
}

export function deliveryStatusTone(status: DeliveryStatus): "success" | "warning" | "danger" | "neutral" | "info" {
  if (status === "vendiendo") return "success";
  if (status === "estancado") return "warning";
  if (status === "inactivo") return "danger";
  return "neutral";
}

export function alertSeverityLabel(severity: AlertSeverity): string {
  if (severity === "critica") return "Crítica";
  if (severity === "alta") return "Alta";
  return "Media";
}

export function alertSeverityTone(severity: AlertSeverity): "danger" | "warning" | "info" {
  if (severity === "critica") return "danger";
  if (severity === "alta") return "warning";
  return "info";
}

export function alertStatusLabel(status: AlertStatus): string {
  if (status === "abierta") return "Abierta";
  if (status === "en_curso") return "En curso";
  return "Resuelta";
}

export function isAlertStatus(value: string): value is AlertStatus {
  return value === "abierta" || value === "en_curso" || value === "resuelta";
}

export function auditRequestStatusLabel(status: string): string {
  if (status === "pendiente") return "Pendiente";
  if (status === "enviada") return "Enviada";
  if (status === "completada") return "Completada";
  return status;
}

export function salesSourceLabel(source: string): string {
  if (source === "victorias") return "#victorias";
  if (source === "slack_privado") return "Slack privado";
  if (source === "drive_metrics") return "Excel de métricas";
  return source;
}
