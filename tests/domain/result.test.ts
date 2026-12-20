import { describe, expect, it } from "vitest";
import { err, mapResult, ok, unwrapOr } from "../../src/domain/shared/Result";

describe("Result", () => {
  it("envuelve éxitos y errores esperados", () => {
    expect(ok(3)).toEqual({ ok: true, value: 3 });
    expect(err("fallo")).toEqual({ ok: false, error: "fallo" });
    expect(mapResult(ok(2), (value) => value * 2)).toEqual({ ok: true, value: 4 });
    expect(unwrapOr(err("x"), 9)).toBe(9);
  });
});
