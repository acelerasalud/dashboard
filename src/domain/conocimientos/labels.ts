import type { KnowledgeCategory } from "./entities";

const PLATFORM_LABELS: Readonly<Record<string, string>> = {
  notion: "Notion",
  canvas: "Page",
  drive: "Drive",
  docs: "Docs",
  web: "Web",
};

const SUBCATEGORY_LABELS: Readonly<Record<string, string>> = {
  curso_libro: "Curso / libro",
  indice_libros: "Índice de libros",
  informe_libro: "Informe de libro",
  informe_caso: "Informe de caso",
  informe_diario: "Informe diario",
  informe_mensual: "Informe mensual",
  informe_negocio: "Informe de negocio",
  informe_semanal: "Informe semanal",
  manual_evo: "Manual EVO",
};

export function knowledgeCategoryLabel(category: KnowledgeCategory): string {
  return category === "libro" ? "Libro" : "Informe";
}

export function knowledgePlatformLabel(platform: string): string {
  const known = PLATFORM_LABELS[platform];
  if (known) return known;
  if (!platform.trim()) return "Web";
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

export function knowledgeSubcategoryLabel(subcategory: string): string {
  const known = SUBCATEGORY_LABELS[subcategory];
  if (known) return known;
  const readable = subcategory.replace(/_/g, " ").trim();
  if (!readable) return subcategory;
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}
