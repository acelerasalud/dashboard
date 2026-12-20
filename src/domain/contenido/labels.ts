import type {
  BotCreationStatus,
  BotCreationType,
  CalendarStatus,
  ContentType,
  FathomIdeaFormat,
  FathomIdeaSource,
  FathomIdeaStatus,
  SourceBot,
} from "./entities";

export type CalendarChipKind = "programado" | "enviado_editor" | "falta_material" | "pendiente_revision" | "publicado" | "otro";

export function contentTypeLabel(type: ContentType): string {
  switch (type) {
    case "reel":
      return "Reel";
    case "carrusel":
      return "Carrusel";
    case "historia":
      return "Historia";
    case "post":
      return "Post";
    case "otro":
      return "Otro";
  }
}

export function calendarStatusLabel(status: CalendarStatus): string {
  switch (status) {
    case "publicado":
      return "Publicado";
    case "programado":
      return "Programado";
    case "para_subir":
      return "Para subir";
    case "editado":
      return "Enviado editor";
    case "pendiente_revision":
      return "Pendiente de revisión";
    case "correcciones":
      return "Correcciones";
    case "pendiente_grabar":
      return "Falta material";
    case "guionizado":
      return "Guionizado";
    case "sin_estado":
      return "Sin estado";
  }
}

export function calendarChipKind(status: CalendarStatus): CalendarChipKind {
  if (status === "programado" || status === "para_subir") return "programado";
  if (status === "editado") return "enviado_editor";
  if (status === "pendiente_grabar") return "falta_material";
  if (status === "pendiente_revision" || status === "correcciones") return "pendiente_revision";
  if (status === "publicado") return "publicado";
  return "otro";
}

export function calendarChipLabel(status: CalendarStatus): string {
  const kind = calendarChipKind(status);
  switch (kind) {
    case "programado":
      return "Programado";
    case "enviado_editor":
      return "Enviado editor";
    case "falta_material":
      return "Falta material";
    case "pendiente_revision":
      return "Pendiente de revisión";
    case "publicado":
      return "Publicado";
    case "otro":
      return calendarStatusLabel(status);
  }
}

export function calendarStatusTone(
  status: CalendarStatus,
): "success" | "warning" | "danger" | "info" | "neutral" {
  const kind = calendarChipKind(status);
  if (kind === "programado" || kind === "publicado") return "success";
  if (kind === "enviado_editor") return "info";
  if (kind === "pendiente_revision") return "warning";
  if (kind === "falta_material") return "danger";
  return "neutral";
}

export function botCreationStatusLabel(status: BotCreationStatus): string {
  switch (status) {
    case "borrador":
      return "Borrador";
    case "listo_revision":
      return "Listo para revisión";
    case "aprobado":
      return "Aprobado";
    case "publicado":
      return "Publicado";
  }
}

export function botCreationTypeLabel(type: BotCreationType): string {
  switch (type) {
    case "carrusel":
      return "Carrusel";
    case "reel":
      return "Reel";
    case "video_editado":
      return "Vídeo editado";
    case "guion":
      return "Guion";
    case "historia":
      return "Historia";
    case "otro":
      return "Otro";
  }
}

export function sourceBotLabel(bot: SourceBot): string {
  return `@${bot}`;
}

export function fathomIdeaStatusLabel(status: FathomIdeaStatus): string {
  switch (status) {
    case "nueva":
      return "Nueva";
    case "en_guion":
      return "En guion";
    case "grabada":
      return "Grabada";
    case "descartada":
      return "Descartada";
  }
}

export function fathomIdeaFormatLabel(format: FathomIdeaFormat): string {
  return contentTypeLabel(format);
}

export function fathomIdeaSourceLabel(source: FathomIdeaSource): string {
  return source === "fathom_alex" ? "Fathom Alex" : "Closers vía Nexus";
}

export function botCreationStatusTone(
  status: BotCreationStatus,
): "success" | "warning" | "info" | "neutral" {
  if (status === "publicado" || status === "aprobado") return "success";
  if (status === "listo_revision") return "warning";
  if (status === "borrador") return "neutral";
  return "info";
}

export function fathomIdeaStatusTone(
  status: FathomIdeaStatus,
): "success" | "warning" | "info" | "neutral" | "danger" {
  if (status === "nueva") return "info";
  if (status === "en_guion") return "warning";
  if (status === "grabada") return "success";
  return "neutral";
}
