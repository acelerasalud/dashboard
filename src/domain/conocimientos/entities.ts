export const KNOWLEDGE_CATEGORIES = ["libro", "informe"] as const;
export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];

export const KNOWLEDGE_CATEGORY_FILTERS = ["all", "libro", "informe"] as const;
export type KnowledgeCategoryFilter = (typeof KNOWLEDGE_CATEGORY_FILTERS)[number];

export const KNOWLEDGE_STATUSES = ["activo", "archivado"] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUSES)[number];

export const KNOWLEDGE_PLATFORMS = ["notion", "canvas", "drive", "docs", "web"] as const;
export type KnowledgePlatform = (typeof KNOWLEDGE_PLATFORMS)[number];

export type KnowledgeSummary = {
  readonly totalResources: number;
  readonly totalLibros: number;
  readonly totalInformes: number;
  readonly latestPublishedDate: string | null;
};

export type KnowledgeResource = {
  readonly id: string;
  readonly externalKey: string;
  readonly category: KnowledgeCategory;
  readonly subcategory: string | null;
  readonly title: string;
  readonly authorOrSource: string | null;
  readonly summary: string | null;
  readonly url: string;
  readonly platform: string;
  readonly tags: readonly string[];
  readonly publishedDate: string | null;
  readonly isFeatured: boolean;
  readonly status: KnowledgeStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type KnowledgeFilters = {
  readonly category: KnowledgeCategoryFilter;
  readonly query: string;
  readonly platform: string;
  readonly subcategory: string;
};

export const DEFAULT_KNOWLEDGE_FILTERS: KnowledgeFilters = {
  category: "all",
  query: "",
  platform: "all",
  subcategory: "all",
};

export type NewKnowledgeResourceInput = {
  readonly title: string;
  readonly category: KnowledgeCategory;
  readonly url: string;
  readonly platform: string;
  readonly authorOrSource: string | null;
  readonly subcategory: string | null;
  readonly publishedDate: string | null;
  readonly summary: string | null;
  readonly externalKey: string;
};
