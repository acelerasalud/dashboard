import { err, ok, type Result } from "../shared/Result";
import {
  BOT_CREATION_STATUSES,
  FATHOM_IDEA_STATUSES,
  type BotCreationStatus,
  type FathomIdeaStatus,
} from "./entities";

export type StatusTransitionError = {
  readonly code: "invalid_status" | "invalid_transition";
  readonly message: string;
};

export function isBotCreationStatus(value: string): value is BotCreationStatus {
  return (BOT_CREATION_STATUSES as readonly string[]).includes(value);
}

export function isFathomIdeaStatus(value: string): value is FathomIdeaStatus {
  return (FATHOM_IDEA_STATUSES as readonly string[]).includes(value);
}

export function validateBotCreationTransition(
  from: string,
  to: string,
): Result<BotCreationStatus, StatusTransitionError> {
  if (!isBotCreationStatus(from) || !isBotCreationStatus(to)) {
    return err({
      code: "invalid_status",
      message: `Estado de creación de contenido no permitido: ${from} → ${to}`,
    });
  }
  return ok(to);
}

export function validateFathomIdeaTransition(
  from: string,
  to: string,
): Result<FathomIdeaStatus, StatusTransitionError> {
  if (!isFathomIdeaStatus(from) || !isFathomIdeaStatus(to)) {
    return err({
      code: "invalid_status",
      message: `Estado de idea de Fathom no permitido: ${from} → ${to}`,
    });
  }
  return ok(to);
}
