import type { KnowledgeFilters, KnowledgeResource, KnowledgeSummary } from "./entities";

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

export function sortKnowledgeResources(resources: readonly KnowledgeResource[]): readonly KnowledgeResource[] {
  return [...resources].sort((left, right) => {
    if (left.isFeatured !== right.isFeatured) {
      return left.isFeatured ? -1 : 1;
    }
    if (left.publishedDate !== right.publishedDate) {
      if (!left.publishedDate) return 1;
      if (!right.publishedDate) return -1;
      return right.publishedDate.localeCompare(left.publishedDate);
    }
    return right.createdAt.localeCompare(left.createdAt);
  });
}

export function filterKnowledgeResources(
  resources: readonly KnowledgeResource[],
  filters: KnowledgeFilters,
): readonly KnowledgeResource[] {
  return sortKnowledgeResources(
    resources.filter((resource) => {
      if (filters.category !== "all" && resource.category !== filters.category) {
        return false;
      }
      if (filters.platform !== "all" && resource.platform !== filters.platform) {
        return false;
      }
      if (filters.subcategory !== "all" && resource.subcategory !== filters.subcategory) {
        return false;
      }
      return matchesQuery(
        [resource.title, resource.authorOrSource, resource.summary, resource.tags.join(" ")],
        filters.query,
      );
    }),
  );
}

export function uniqueKnowledgePlatforms(
  resources: readonly KnowledgeResource[],
  category: KnowledgeFilters["category"] = "all",
): readonly string[] {
  const values = new Set<string>();
  for (const resource of resources) {
    if (category !== "all" && resource.category !== category) continue;
    if (resource.platform.trim()) values.add(resource.platform);
  }
  return [...values].sort((left, right) => left.localeCompare(right, "es"));
}

export function uniqueKnowledgeSubcategories(
  resources: readonly KnowledgeResource[],
  category: KnowledgeFilters["category"] = "all",
): readonly string[] {
  const values = new Set<string>();
  for (const resource of resources) {
    if (category !== "all" && resource.category !== category) continue;
    if (resource.subcategory?.trim()) values.add(resource.subcategory);
  }
  return [...values].sort((left, right) => left.localeCompare(right, "es"));
}

export function computeKnowledgeSummary(resources: readonly KnowledgeResource[]): KnowledgeSummary {
  const dates = resources
    .map((resource) => resource.publishedDate)
    .filter((value): value is string => Boolean(value))
    .sort();
  return {
    totalResources: resources.length,
    totalLibros: resources.filter((resource) => resource.category === "libro").length,
    totalInformes: resources.filter((resource) => resource.category === "informe").length,
    latestPublishedDate: dates.at(-1) ?? null,
  };
}

export function countKnowledgeByCategory(resources: readonly KnowledgeResource[]): {
  readonly all: number;
  readonly libro: number;
  readonly informe: number;
} {
  return {
    all: resources.length,
    libro: resources.filter((resource) => resource.category === "libro").length,
    informe: resources.filter((resource) => resource.category === "informe").length,
  };
}
