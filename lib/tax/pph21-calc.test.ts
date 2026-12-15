import { describe, expect, it } from "vitest";
import { calculatePph21 } from "./pph21-calc";

describe("calculatePph21", () => {
  it("computes bulanan TER identically", () => {
    const out = calculatePph21("bulanan", { bruto: 10_000_000, ptkp: "TK/0" });
    const pphRow = out.results.find((r) => r.highlight);
    const terRow = out.results.find((r) => r.note);

    expect(terRow?.label).toBe("Kategori TER A");
    expect(terRow?.note).toBe("Tarif: 2.00%");
    expect(pphRow?.value).toBe(200_000);
  });

  it("computes tahunan reconciliation identically", () => {
    const out = calculatePph21("tahunan", {
      gaji: 10_000_000,
      tunjangan: 0,
      bonus: 0,
      iuranPensiun: 0,
      bulan: 12,
      ptkp: "TK/0",
    });

    const taxRow = out.results.find((r) => r.highlight);
    expect(taxRow?.value).toBe(3_000_000);
  });

  it("computes final and tidak_final modes", () => {
    const finalOut = calculatePph21("final", { kopKey: "21-401-01", bruto: 100_000_000 });
    expect(finalOut.results.find((r) => r.highlight)?.value).toBe(2_500_000);

    const tfOut = calculatePph21("tidak_final", { kopKey: "21-100-07", bruto: 10_000_000 });
    expect(tfOut.results.find((r) => r.highlight)?.value).toBe(250_000);
  });

  it("rejects negative or invalid inputs", () => {
    expect(() => calculatePph21("bulanan", { bruto: -1, ptkp: "TK/0" })).toThrow();
    expect(() => calculatePph21("bulanan", { bruto: 5_000_000, ptkp: "INVALID" })).toThrow();
    expect(() => calculatePph21("tahunan", { gaji: 5_000_000, bulan: 13, ptkp: "TK/0" })).toThrow();
  });
});
