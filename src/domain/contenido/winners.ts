import type { ContentIgWinner } from "./entities";

export function coreInteractionsOf(winner: Pick<ContentIgWinner, "saves" | "shares" | "coreInteractions">): number {
  if (Number.isFinite(winner.coreInteractions)) {
    return winner.coreInteractions;
  }
  return winner.saves + winner.shares;
}

/** Ranking de dirección: primero guardados + compartidos, luego guardados, compartidos y fecha. */
export function rankIgWinners(rows: readonly ContentIgWinner[]): readonly ContentIgWinner[] {
  return rows.slice().sort((left, right) => {
    const core = coreInteractionsOf(right) - coreInteractionsOf(left);
    if (core !== 0) return core;
    if (right.saves !== left.saves) return right.saves - left.saves;
    if (right.shares !== left.shares) return right.shares - left.shares;
    return (right.publishedAt ?? "").localeCompare(left.publishedAt ?? "");
  });
}
