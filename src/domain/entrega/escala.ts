export const ESCALA_PROGRAM = "Escala";
export const ESCALA_CLIENT_LABEL = "Cliente de Escala";

export function isEscalaProgram(program: string | null | undefined): boolean {
  return typeof program === "string" && program.trim().toLowerCase() === ESCALA_PROGRAM.toLowerCase();
}
