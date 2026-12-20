export type NamedClient = {
  readonly id: string;
  readonly client_name: string;
};

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function nameTokens(name: string): string[] {
  return normalizeSearchText(name)
    .split(" ")
    .filter((token) => token.length >= 3);
}

function questionHasPhrase(question: string, phrase: string): boolean {
  if (!phrase) {
    return false;
  }
  return ` ${question} `.includes(` ${phrase} `);
}

export function detectMentionedClients(
  question: string,
  clients: readonly NamedClient[],
  limit = 3,
): NamedClient[] {
  const normalizedQuestion = normalizeSearchText(question);
  if (!normalizedQuestion || clients.length === 0 || limit <= 0) {
    return [];
  }

  const ranked = [...clients].sort(
    (left, right) => normalizeSearchText(right.client_name).length - normalizeSearchText(left.client_name).length,
  );

  const fullMatches: NamedClient[] = [];
  for (const client of ranked) {
    const normalizedName = normalizeSearchText(client.client_name);
    if (normalizedName.length < 3) {
      continue;
    }
    if (questionHasPhrase(normalizedQuestion, normalizedName) || normalizedQuestion.includes(normalizedName)) {
      fullMatches.push(client);
    }
    if (fullMatches.length >= limit) {
      return fullMatches;
    }
  }
  if (fullMatches.length > 0) {
    return fullMatches;
  }

  const tokenMatches: NamedClient[] = [];
  for (const client of ranked) {
    const tokens = nameTokens(client.client_name);
    if (tokens.length === 0) {
      continue;
    }
    const distinctive = tokens.filter((token) => token.length >= 4);
    const required = distinctive.length > 0 ? distinctive : tokens;
    if (required.every((token) => questionHasPhrase(normalizedQuestion, token))) {
      tokenMatches.push(client);
    }
    if (tokenMatches.length >= limit) {
      break;
    }
  }
  return tokenMatches;
}

export function resolveDetailClientIds(options: {
  readonly question: string;
  readonly clients: readonly NamedClient[];
  readonly activeClientId?: string | null;
  readonly limit?: number;
}): string[] {
  const limit = options.limit ?? 3;
  const ids: string[] = [];
  const knownIds = new Set(options.clients.map((client) => client.id));

  if (options.activeClientId && knownIds.has(options.activeClientId)) {
    ids.push(options.activeClientId);
  }

  for (const client of detectMentionedClients(options.question, options.clients, limit)) {
    if (!ids.includes(client.id)) {
      ids.push(client.id);
    }
    if (ids.length >= limit) {
      break;
    }
  }

  return ids.slice(0, limit);
}
