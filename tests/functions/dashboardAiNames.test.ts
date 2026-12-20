import { describe, expect, it } from "vitest";
import { detectMentionedClients, resolveDetailClientIds } from "../../netlify/functions/lib/dashboardAiNames";

const roster = [
  { id: "1", client_name: "Ana Tortonda" },
  { id: "2", client_name: "María José Pérez" },
  { id: "3", client_name: "Sandra Sempere" },
  { id: "4", client_name: "Lucía Martín" },
];

describe("detectMentionedClients", () => {
  it("detecta el nombre completo sin distinguir mayúsculas ni tildes", () => {
    const matches = detectMentionedClients("Analiza a maria jose perez, por favor", roster);
    expect(matches.map((client) => client.id)).toEqual(["2"]);
  });

  it("limita el resultado a 3 alumnos", () => {
    const matches = detectMentionedClients(
      "Compara a Ana Tortonda, Sandra Sempere, Lucía Martín y María José Pérez",
      roster,
    );
    expect(matches).toHaveLength(3);
  });

  it("no inventa coincidencias si el nombre no aparece", () => {
    expect(detectMentionedClients("¿Cómo van los closers?", roster)).toEqual([]);
  });
});

describe("resolveDetailClientIds", () => {
  it("incluye el alumno activo y los mencionados", () => {
    const ids = resolveDetailClientIds({
      question: "Analiza a Sandra Sempere",
      clients: roster,
      activeClientId: "1",
    });
    expect(ids).toEqual(["1", "3"]);
  });
});
