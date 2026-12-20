import { err, ok, type Result } from "../shared/Result";
import {
  CALL_FOLLOWUP_STATUSES,
  ZEROCHATS_STATUSES,
  type CallFollowupStatus,
  type ZeroChatsStatus,
} from "./entities";

export type StatusTransitionError = {
  readonly code: "invalid_status" | "invalid_transition";
  readonly message: string;
};

export function isZeroChatsStatus(value: string): value is ZeroChatsStatus {
  return (ZEROCHATS_STATUSES as readonly string[]).includes(value);
}

export function isCallFollowupStatus(value: string): value is CallFollowupStatus {
  return (CALL_FOLLOWUP_STATUSES as readonly string[]).includes(value);
}

export function zeroChatsStatusLabel(status: ZeroChatsStatus): string {
  switch (status) {
    case "pendiente":
      return "Pendiente";
    case "en_seguimiento":
      return "En seguimiento";
    case "agendado":
      return "Agendado";
    case "descartado":
      return "Descartado";
  }
}

export function callFollowupStatusLabel(status: CallFollowupStatus): string {
  switch (status) {
    case "pendiente":
      return "Pendiente";
    case "contactado":
      return "Contactado";
    case "reagendado":
      return "Reagendado";
    case "descartado":
      return "Descartado";
  }
}

/**
 * El tablero de dirección permite corregir cualquier estado válido.
 * Se rechazan valores desconocidos; el mismo estado es un no-op válido.
 */
export function validateZeroChatsTransition(
  from: string,
  to: string,
): Result<ZeroChatsStatus, StatusTransitionError> {
  if (!isZeroChatsStatus(from) || !isZeroChatsStatus(to)) {
    return err({
      code: "invalid_status",
      message: `Estado de ZeroChats no permitido: ${from} → ${to}`,
    });
  }
  return ok(to);
}

export function validateCallFollowupTransition(
  from: string,
  to: string,
): Result<CallFollowupStatus, StatusTransitionError> {
  if (!isCallFollowupStatus(from) || !isCallFollowupStatus(to)) {
    return err({
      code: "invalid_status",
      message: `Estado de seguimiento de llamada no permitido: ${from} → ${to}`,
    });
  }
  return ok(to);
}
