import {
  PTKP,
  FINAL_KOP,
  TIDAK_FINAL_KOP,
  getTerCategory,
  getTerRate,
  calcPph21Tahunan,
  calcTidakFinalTax,
} from "@/lib/tax/pph21-data";

export type Pph21Mode = "bulanan" | "tahunan" | "final" | "tidak_final";

export interface CalcResult {
  label: string;
  value: number;
  highlight?: boolean;
  separator?: boolean;
  note?: string;
}

export interface Pph21Output {
  title: string;
  results: CalcResult[];
  disclaimer: string;
}

const MAX_CURRENCY_AMOUNT = 100_000_000_000_000;

function parseSafeNumber(value: unknown, label: string, max = MAX_CURRENCY_AMOUNT): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0 || num > max) {
    throw new Error(`${label} harus berupa angka valid minimal 0.`);
  }
  return num;
}

export function calculatePph21(mode: Pph21Mode, rawInput: Record<string, unknown>): Pph21Output {
  if (mode === "bulanan") {
    const bruto = parseSafeNumber(rawInput.bruto ?? 0, "Penghasilan bruto");
    const ptkp = typeof rawInput.ptkp === "string" && rawInput.ptkp in PTKP ? rawInput.ptkp : null;
    if (!ptkp) {
      throw new Error("Status PTKP tidak valid.");
    }

    const category = getTerCategory(ptkp);
    const rate = getTerRate(bruto, category);
    const pph = Math.floor(bruto * rate);

    return {
      title: "Hasil Perhitungan",
      results: [
        { label: "Penghasilan Bruto", value: bruto },
        { label: `Kategori TER ${category}`, value: 0, note: `Tarif: ${(rate * 100).toFixed(2)}%` },
        { label: "", value: 0, separator: true },
        { label: "PPh 21 Dipotong (Bulanan)", value: pph, highlight: true },
        { label: "Neto Diterima", value: bruto - pph },
      ],
      disclaimer:
        "TER dipakai untuk masa selain masa pajak terakhir. Masa pajak terakhir dihitung ulang secara tahunan sesuai PMK 168/2023; hasil bulanan tidak boleh sekadar dikali 12.",
    };
  }

  if (mode === "tahunan") {
    const gaji = parseSafeNumber(rawInput.gaji ?? 0, "Gaji pokok");
    const tunjangan = parseSafeNumber(rawInput.tunjangan ?? 0, "Tunjangan");
    const bonus = parseSafeNumber(rawInput.bonus ?? 0, "Bonus/THR");
    const iuranPensiun = parseSafeNumber(rawInput.iuranPensiun ?? 0, "Iuran pensiun");
    const ptkp = typeof rawInput.ptkp === "string" && rawInput.ptkp in PTKP ? rawInput.ptkp : null;
    if (!ptkp) {
      throw new Error("Status PTKP tidak valid.");
    }

    const bulanRaw = Number(rawInput.bulan ?? 12);
    if (!Number.isInteger(bulanRaw) || bulanRaw < 1 || bulanRaw > 12) {
      throw new Error("Masa penghasilan harus antara 1 sampai 12 bulan.");
    }

    const annual = calcPph21Tahunan({
      monthlySalary: gaji,
      monthlyAllowance: tunjangan,
      annualBonus: bonus,
      employeePensionContribution: iuranPensiun,
      months: bulanRaw,
      ptkpStatus: ptkp,
    });

    return {
      title: "Hasil Rekap Tahunan (A1/A2)",
      results: [
        { label: `Total Penghasilan Bruto (${annual.months} bln)`, value: annual.bruto },
        { label: `Biaya Jabatan (maks Rp 500 rb × ${annual.months} bln)`, value: -annual.biayaJabatan },
        { label: "Iuran Pensiun (dibayar sendiri)", value: -iuranPensiun },
        { label: "", value: 0, separator: true },
        { label: "Penghasilan Neto", value: annual.neto },
        { label: `PTKP (${ptkp})`, value: -PTKP[ptkp] },
        { label: "", value: 0, separator: true },
        { label: "PKP (Penghasilan Kena Pajak)", value: annual.pkp },
        { label: "", value: 0, separator: true },
        { label: "PPh 21 Terutang untuk Rekonsiliasi", value: annual.tax, highlight: true },
      ],
      disclaimer: "Menggunakan Tarif Progresif Pasal 17 dengan Biaya Jabatan sesuai PMK 168/2023",
    };
  }

  if (mode === "final") {
    const kopKey = typeof rawInput.kopKey === "string" ? rawInput.kopKey : "";
    const kop = FINAL_KOP[kopKey];
    if (!kop) {
      throw new Error("Jenis penghasilan final tidak valid.");
    }
    const bruto = parseSafeNumber(rawInput.bruto ?? 0, "Penghasilan bruto");
    const golongan = typeof rawInput.golongan === "string" ? rawInput.golongan : "III/a";
    const pph = kop.calculate(bruto, golongan);

    return {
      title: "Hasil Perhitungan PPh 21 Final",
      results: [
        { label: "Penghasilan Bruto", value: bruto },
        { label: "", value: 0, separator: true },
        { label: "PPh 21 Final Dipotong", value: pph, highlight: true },
        { label: "Neto Diterima", value: bruto - pph },
      ],
      disclaimer:
        "Penghasilan dan PPh Final tetap dilaporkan dalam SPT Tahunan, tetapi PPh Final tidak menjadi kredit pajak terhadap PPh nonfinal.",
    };
  }

  if (mode === "tidak_final") {
    const kopKey = typeof rawInput.kopKey === "string" ? rawInput.kopKey : "";
    const kop = TIDAK_FINAL_KOP[kopKey];
    if (!kop) {
      throw new Error("Jenis penerima penghasilan tidak valid.");
    }
    const bruto = parseSafeNumber(rawInput.bruto ?? 0, "Penghasilan bruto");
    const calculation = calcTidakFinalTax(bruto, kop.dppFactor);

    return {
      title: "Hasil Perhitungan PPh 21 Tidak Final",
      results: [
        { label: "Penghasilan Bruto", value: bruto },
        { label: `DPP (${kop.dppFactor * 100}% dari Bruto)`, value: calculation.dpp },
        { label: "", value: 0, separator: true },
        { label: "DPP Dibulatkan", value: calculation.roundedDpp },
        { label: "", value: 0, separator: true },
        { label: "PPh 21 Terutang (Pasal 17)", value: calculation.tax, highlight: true },
        { label: "Neto Diterima", value: bruto - calculation.tax },
      ],
      disclaimer: "Tarif Progresif Pasal 17 UU PPh — dapat dikreditkan di SPT Tahunan",
    };
  }

  throw new Error("Mode perhitungan tidak dikenal.");
}
