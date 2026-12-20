export const CONTENIDO_SUBTABS = ["calendario", "ganadores", "creaciones", "ideas"] as const;
export type ContenidoSubtab = (typeof CONTENIDO_SUBTABS)[number];

export const CONTENT_TYPES = ["reel", "carrusel", "historia", "post", "otro"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const CALENDAR_STATUSES = [
  "publicado",
  "programado",
  "para_subir",
  "editado",
  "pendiente_revision",
  "correcciones",
  "pendiente_grabar",
  "guionizado",
  "sin_estado",
] as const;
export type CalendarStatus = (typeof CALENDAR_STATUSES)[number];

export const BOT_CREATION_STATUSES = ["borrador", "listo_revision", "aprobado", "publicado"] as const;
export type BotCreationStatus = (typeof BOT_CREATION_STATUSES)[number];

export const BOT_CREATION_TYPES = ["carrusel", "reel", "video_editado", "guion", "historia", "otro"] as const;
export type BotCreationType = (typeof BOT_CREATION_TYPES)[number];

export const SOURCE_BOTS = ["CONTENIDO", "Carruseles", "Reels"] as const;
export type SourceBot = (typeof SOURCE_BOTS)[number];

export const FATHOM_IDEA_STATUSES = ["nueva", "en_guion", "grabada", "descartada"] as const;
export type FathomIdeaStatus = (typeof FATHOM_IDEA_STATUSES)[number];

export const FATHOM_IDEA_FORMATS = ["reel", "carrusel", "historia"] as const;
export type FathomIdeaFormat = (typeof FATHOM_IDEA_FORMATS)[number];

export const FATHOM_IDEA_SOURCES = ["fathom_alex", "nexus_closer"] as const;
export type FathomIdeaSource = (typeof FATHOM_IDEA_SOURCES)[number];

export const IG_WINNER_TYPE_FILTERS = ["all", "reel", "carrusel"] as const;
export type IgWinnerTypeFilter = (typeof IG_WINNER_TYPE_FILTERS)[number];

export type ContentCalendarSummary = {
  readonly referenceDate: string;
  readonly totalItemsLoaded: number;
  readonly upcomingItemsTotal: number;
  readonly futureReelsTotal: number;
  readonly futureReelsReady: number;
  readonly futureReelsScheduled: number;
  readonly futureReelsInEditor: number;
  readonly futureReelsMissing: number;
  readonly carouselsPendingReview: number;
  readonly upcomingStoriesTotal: number;
  readonly continuousCoverageUntil: string | null;
  readonly continuousDaysCovered: number;
  readonly firstMissingReelDate: string | null;
  readonly daysUntilFirstGap: number | null;
  readonly lastReadyReelDate: string | null;
  readonly reelsToRecordNext30d: number;
  readonly countsByType: Readonly<Record<string, number>>;
  readonly countsByStatus: Readonly<Record<string, number>>;
  readonly lastSyncedAt: string | null;
};

export type ContentCalendarItem = {
  readonly id: string;
  readonly notionPageId: string;
  readonly title: string;
  readonly contentType: ContentType;
  readonly status: CalendarStatus;
  readonly notionStatusRaw: string | null;
  readonly plannedDate: string | null;
  readonly notionUrl: string | null;
  readonly hasEditedVideo: boolean;
  readonly hasCover: boolean;
  readonly videoUrl: string | null;
  readonly coverUrl: string | null;
  readonly instagramUrl: string | null;
  readonly notes: string | null;
  readonly syncedAt: string | null;
};

export type ContentIgWinner = {
  readonly id: string;
  readonly contentType: ContentType;
  readonly externalId: string;
  readonly publishedAt: string | null;
  readonly caption: string | null;
  readonly permalink: string | null;
  readonly thumbnailUrl: string | null;
  readonly saves: number;
  readonly shares: number;
  readonly coreInteractions: number;
  readonly comments: number;
  readonly likes: number;
  readonly reach: number | null;
  readonly impressions: number | null;
  readonly engagementRate: number | null;
  readonly coreScore: number | null;
  readonly source: string | null;
  readonly syncedAt: string | null;
};

export type ContentBotCreation = {
  readonly id: string;
  readonly externalKey: string;
  readonly title: string;
  readonly creationType: BotCreationType;
  readonly sourceBot: SourceBot;
  readonly createdDate: string;
  readonly status: BotCreationStatus;
  readonly assetUrl: string | null;
  readonly summary: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type ContentFathomIdea = {
  readonly id: string;
  readonly externalKey: string;
  readonly ideaTitle: string;
  readonly hook: string;
  readonly suggestedFormat: FathomIdeaFormat;
  readonly frustrationSummary: string;
  readonly verbatimQuote: string | null;
  readonly sourceType: FathomIdeaSource;
  readonly closerName: string | null;
  readonly leadOrClientName: string | null;
  readonly callDate: string | null;
  readonly fathomUrl: string | null;
  readonly nexusOpportunityId: string | null;
  readonly status: FathomIdeaStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type CalendarItemFilters = {
  readonly contentType: ContentType | "all";
  readonly status: CalendarStatus | "all";
  readonly query: string;
};

export type BotCreationFilters = {
  readonly sourceBot: SourceBot | "all";
  readonly creationType: BotCreationType | "all";
  readonly status: BotCreationStatus | "all";
};

export type FathomIdeaFilters = {
  readonly sourceType: FathomIdeaSource | "all";
  readonly suggestedFormat: FathomIdeaFormat | "all";
  readonly status: FathomIdeaStatus | "all";
};

export const DEFAULT_CALENDAR_FILTERS: CalendarItemFilters = {
  contentType: "all",
  status: "all",
  query: "",
};

export const DEFAULT_BOT_CREATION_FILTERS: BotCreationFilters = {
  sourceBot: "all",
  creationType: "all",
  status: "all",
};

export const DEFAULT_FATHOM_IDEA_FILTERS: FathomIdeaFilters = {
  sourceType: "all",
  suggestedFormat: "all",
  status: "all",
};
