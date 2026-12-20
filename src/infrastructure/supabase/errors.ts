import type { AppError } from "../../application/caja-ventas/dtos";
import type { MappingError } from "./mappers";

export function fromUnknown(error: unknown, fallback: string): AppError {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
    return { code: "network", message: error.message };
  }
  return { code: "unknown", message: fallback };
}

export function fromMapping(error: MappingError): AppError {
  return { code: "mapping", message: error.message };
}

export function fromPostgrest(message: string, code?: string): AppError {
  if (code === "PGRST301" || message.toLowerCase().includes("jwt")) {
    return { code: "unauthorized", message };
  }
  return { code: "network", message };
}
