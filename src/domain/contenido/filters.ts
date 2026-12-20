import type {
  BotCreationFilters,
  CalendarItemFilters,
  ContentBotCreation,
  ContentCalendarItem,
  ContentFathomIdea,
  ContentIgWinner,
  FathomIdeaFilters,
  IgWinnerTypeFilter,
} from "./entities";

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function matchesQuery(haystacks: readonly (string | null | undefined)[], query: string): boolean {
  const needle = normalize(query);
  if (!needle) return true;
  return haystacks.some((item) => (item ? normalize(item).includes(needle) : false));
}

export function filterCalendarItems(
  items: readonly ContentCalendarItem[],
  filters: CalendarItemFilters,
): readonly ContentCalendarItem[] {
  return items.filter((item) => {
    if (filters.contentType !== "all" && item.contentType !== filters.contentType) {
      return false;
    }
    if (filters.status !== "all" && item.status !== filters.status) {
      return false;
    }
    return matchesQuery([item.title, item.notes, item.notionStatusRaw], filters.query);
  });
}

export function filterBotCreations(
  rows: readonly ContentBotCreation[],
  filters: BotCreationFilters,
): readonly ContentBotCreation[] {
  return rows.filter((row) => {
    if (filters.sourceBot !== "all" && row.sourceBot !== filters.sourceBot) {
      return false;
    }
    if (filters.creationType !== "all" && row.creationType !== filters.creationType) {
      return false;
    }
    if (filters.status !== "all" && row.status !== filters.status) {
      return false;
    }
    return true;
  });
}

export function filterFathomIdeas(
  rows: readonly ContentFathomIdea[],
  filters: FathomIdeaFilters,
): readonly ContentFathomIdea[] {
  return rows.filter((row) => {
    if (filters.sourceType !== "all" && row.sourceType !== filters.sourceType) {
      return false;
    }
    if (filters.suggestedFormat !== "all" && row.suggestedFormat !== filters.suggestedFormat) {
      return false;
    }
    if (filters.status !== "all" && row.status !== filters.status) {
      return false;
    }
    return true;
  });
}

export function filterIgWinners(
  rows: readonly ContentIgWinner[],
  type: IgWinnerTypeFilter,
): readonly ContentIgWinner[] {
  if (type === "all") return rows;
  return rows.filter((row) => row.contentType === type);
}
