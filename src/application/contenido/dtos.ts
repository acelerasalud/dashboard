import type {
  ContentBotCreation,
  ContentCalendarItem,
  ContentCalendarSummary,
  ContentFathomIdea,
  ContentIgWinner,
} from "../../domain/contenido/entities";

export type ContenidoSnapshot = {
  readonly summary: ContentCalendarSummary;
  readonly calendarItems: readonly ContentCalendarItem[];
  readonly igWinners: readonly ContentIgWinner[];
  readonly botCreations: readonly ContentBotCreation[];
  readonly fathomIdeas: readonly ContentFathomIdea[];
};
