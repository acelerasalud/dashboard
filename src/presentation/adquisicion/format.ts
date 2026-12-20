export function formatDateTimeEs(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatIsoDayEs(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function priorityTone(priority: "alta" | "media" | "baja"): "danger" | "warning" | "neutral" {
  if (priority === "alta") return "danger";
  if (priority === "media") return "warning";
  return "neutral";
}

export function priorityLabel(priority: "alta" | "media" | "baja"): string {
  if (priority === "alta") return "Alta";
  if (priority === "media") return "Media";
  return "Baja";
}
