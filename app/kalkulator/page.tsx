"use client";

import { useState, useCallback, useId, useEffect } from "react";
import Link from "next/link";
import {
  PTKP_OPTIONS,
  FINAL_KOP,
  TIDAK_FINAL_KOP,
  GOLONGAN_PNS_OPTIONS,
  formatRupiah,
} from "@/lib/tax/pph21-data";
import type { CalcResult, Pph21Mode, Pph21Output } from "@/lib/tax/pph21-calc";
import { formatPlanLabel, PPH21_FREE_LIMIT, type QuotaStatus } from "@/lib/chat/types";

type RunCalculation = (
  mode: Pph21Mode,
  input: Record<string, unknown>
) => Promise<Pph21Output | null>;

function InputField({ label, value, onChange, prefix = "Rp", note, disabled }: {
  label: string; value: string; onChange: (v: string) => void;
  prefix?: string; note?: string; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="kalk-field">
      <label className="kalk-label" htmlFor={id}>{label}</label>
      {note && <p className="kalk-note">{note}</p>}
      <div className="kalk-input-wrap">
        {prefix && <span className="kalk-prefix">{prefix}</span>}
        <input
          id={id}
          className="kalk-input"
          type="text"
          inputMode="numeric"
          value={value}
          disabled={disabled}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9]/g, "");
            const formatted = raw ? parseInt(raw).toLocaleString("id-ID") : "";
            onChange(formatted);
          }}
          placeholder="0"
        />
      </div>
    </div>
  );
}

function SelectField({ label, options, value, onChange, note }: {
  label: string; options: { value: string; label: string }[];
  value: string; onChange: (v: string) => void; note?: string;
}) {
  const id = useId();
  return (
    <div className="kalk-field">
      <label className="kalk-label" htmlFor={id}>{label}</label>
      {note && <p className="kalk-note">{note}</p>}
      <select id={id} className="kalk-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );
}

function ResultRow({ item }: { item: CalcResult }) {
  if (item.separator) return <div className="kalk-result-separator" />;
  return (
    <div className={`kalk-result-row ${item.highlight ? "highlight" : ""}`}>
      <span className="kalk-result-label">{item.label}</span>
      <span className="kalk-result-value">{formatRupiah(item.value)}</span>
    </div>
  );
}

function ResultsBox({ output }: { output: Pph21Output | null }) {
  if (!output) return null;
  return (
    <div className="kalk-results">
      <div className="kalk-results-title">{output.title}</div>
      {output.results.map((r, i) =>
        r.separator ? (
          <div key={i} className="kalk-result-separator" />
        ) : r.note ? (
          <div key={i} className="kalk-result-row info">
            <span className="kalk-result-label">{r.label}</span>
            <span className="kalk-result-value rate-badge">{r.note}</span>
          </div>
        ) : (
          <ResultRow key={i} item={r} />
        )
      )}
      <div className="kalk-disclaimer">{output.disclaimer}</div>
    </div>
  );
}

function BulananForm({ onCalculate, busy }: { onCalculate: RunCalculation; busy: boolean }) {
  const [bruto, setBruto] = useState("");
  const [ptkp, setPtkp] = useState("TK/0");
  const [output, setOutput] = useState<Pph21Output | null>(null);

  const calculate = useCallback(async () => {
    const brutoNum = parseFloat(bruto.replace(/[^0-9]/g, "")) || 0;
    const res = await onCalculate("bulanan", { bruto: brutoNum, ptkp });
    if (res) setOutput(res);
  }, [bruto, ptkp, onCalculate]);

  return (
    <div className="kalk-form">
      <InputField label="Penghasilan Bruto (Bulanan)" value={bruto} onChange={setBruto}
        note="Masukkan gaji pokok + semua tunjangan sebelum pajak" />
      <SelectField label="Status PTKP" options={PTKP_OPTIONS.map(o => ({ value: o, label: o }))} value={ptkp} onChange={setPtkp} />
      <button className="kalk-btn" onClick={calculate} disabled={busy}>
        {busy ? "Menghitung..." : "Hitung PPh 21"}
      </button>
      <ResultsBox output={output} />
    </div>
  );
}

function TahunanForm({ onCalculate, busy }: { onCalculate: RunCalculation; busy: boolean }) {
  const [gaji, setGaji] = useState("");
  const [tunjangan, setTunjangan] = useState("");
  const [bonus, setBonus] = useState("");
  const [iuranPensiun, setIuranPensiun] = useState("");
  const [ptkp, setPtkp] = useState("TK/0");
  const [bulan, setBulan] = useState("12");
  const [output, setOutput] = useState<Pph21Output | null>(null);

  const calculate = useCallback(async () => {
    const n = (v: string) => parseFloat(v.replace(/[^0-9]/g, "")) || 0;
    const res = await onCalculate("tahunan", {
      gaji: n(gaji),
      tunjangan: n(tunjangan),
      bonus: n(bonus),
      iuranPensiun: n(iuranPensiun),
      bulan: parseInt(bulan, 10) || 12,
      ptkp,
    });
    if (res) setOutput(res);
  }, [gaji, tunjangan, bonus, iuranPensiun, ptkp, bulan, onCalculate]);

  return (
    <div className="kalk-form">
      <div className="kalk-row-2">
        <SelectField label="Masa Penghasilan (Bulan)"
          options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} Bulan` }))}
          value={bulan} onChange={setBulan} />
        <SelectField label="Status PTKP" options={PTKP_OPTIONS.map(o => ({ value: o, label: o }))} value={ptkp} onChange={setPtkp} />
      </div>
      <InputField label="Gaji Pokok (Per Bulan)" value={gaji} onChange={setGaji} />
      <InputField label="Tunjangan-tunjangan (Per Bulan)" value={tunjangan} onChange={setTunjangan}
        note="Tunjangan jabatan, transport, makan, dll" />
      <InputField label="Bonus / THR (Total Setahun)" value={bonus} onChange={setBonus}
        note="Masukkan total bonus/THR yang diterima sepanjang tahun" />
      <InputField label="Iuran Pensiun/JHT (Total, Dibayar Sendiri)" value={iuranPensiun} onChange={setIuranPensiun}
        note="Iuran yang menjadi tanggungan karyawan (bukan perusahaan)" />
      <button className="kalk-btn" onClick={calculate} disabled={busy}>
        {busy ? "Menghitung..." : "Hitung PPh 21 Tahunan"}
      </button>
      <ResultsBox output={output} />
    </div>
  );
}

function FinalForm({ onCalculate, busy }: { onCalculate: RunCalculation; busy: boolean }) {
  const [kopKey, setKopKey] = useState(Object.keys(FINAL_KOP)[0]);
  const [bruto, setBruto] = useState("");
  const [golongan, setGolongan] = useState("III/a");
  const [output, setOutput] = useState<Pph21Output | null>(null);

  const kop = FINAL_KOP[kopKey];

  const calculate = useCallback(async () => {
    const brutoNum = parseFloat(bruto.replace(/[^0-9]/g, "")) || 0;
    const res = await onCalculate("final", { kopKey, bruto: brutoNum, golongan });
    if (res) setOutput(res);
  }, [bruto, golongan, kopKey, onCalculate]);

  return (
    <div className="kalk-form">
      <SelectField label="Jenis Penghasilan (kode bukti potong)"
        options={Object.entries(FINAL_KOP).map(([k, v]) => ({ value: k, label: `${k} — ${v.label}` }))}
        value={kopKey} onChange={setKopKey} />
      <InputField label="Penghasilan Bruto" value={bruto} onChange={setBruto} />
      {kop.needsGolongan && (
        <SelectField label="Golongan PNS"
          options={GOLONGAN_PNS_OPTIONS}
          value={golongan} onChange={setGolongan}
          note="Dasar pemotongan: PP No. 80 Tahun 2010" />
      )}
      <button className="kalk-btn" onClick={calculate} disabled={busy}>
        {busy ? "Menghitung..." : "Hitung PPh 21 Final"}
      </button>
      <ResultsBox output={output} />
    </div>
  );
}

function TidakFinalForm({ onCalculate, busy }: { onCalculate: RunCalculation; busy: boolean }) {
  const [kopKey, setKopKey] = useState(Object.keys(TIDAK_FINAL_KOP)[0]);
  const [bruto, setBruto] = useState("");
  const [output, setOutput] = useState<Pph21Output | null>(null);

  const kop = TIDAK_FINAL_KOP[kopKey];

  const calculate = useCallback(async () => {
    const brutoNum = parseFloat(bruto.replace(/[^0-9]/g, "")) || 0;
    const res = await onCalculate("tidak_final", { kopKey, bruto: brutoNum });
    if (res) setOutput(res);
  }, [bruto, kopKey, onCalculate]);

  return (
    <div className="kalk-form">
      <SelectField label="Jenis Penerima Penghasilan"
        options={Object.entries(TIDAK_FINAL_KOP).map(([k, v]) => ({ value: k, label: v.label }))}
        value={kopKey} onChange={setKopKey} />
      <div className="kalk-info-card">
        <span>📌 DPP untuk jenis ini:</span>
        <strong>{kop.dppFactor * 100}% dari Bruto</strong>
      </div>
      <InputField label="Penghasilan Bruto" value={bruto} onChange={setBruto} />
      <button className="kalk-btn" onClick={calculate} disabled={busy}>
        {busy ? "Menghitung..." : "Hitung PPh 21"}
      </button>
      <ResultsBox output={output} />
    </div>
  );
}

const TABS: { key: Pph21Mode; label: string; icon: string; desc: string }[] = [
  { key: "bulanan", label: "PPh 21 Bulanan", icon: "📅", desc: "Pegawai Tetap (TER)" },
  { key: "tahunan", label: "PPh 21 Tahunan", icon: "📊", desc: "Rekap A1 / A2" },
  { key: "final", label: "PPh 21 Final", icon: "✅", desc: "Honor tertentu, pesangon" },
  { key: "tidak_final", label: "PPh 21 Tdk Final", icon: "🔄", desc: "Tenaga ahli, peserta" },
];

export default function KalkulatorPage() {
  const [activeTab, setActiveTab] = useState<Pph21Mode>("bulanan");
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exhaustedTier, setExhaustedTier] = useState<"guest" | "free" | null>(null);

  const loadQuota = useCallback(async () => {
    try {
      const res = await fetch("/api/quota", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as QuotaStatus;
      setQuota(data);
      if (data.tier !== "pro" && data.calculator.remaining === 0) {
        setExhaustedTier(data.tier === "guest" ? "guest" : "free");
      } else {
        setExhaustedTier(null);
      }
    } catch {
      // Ignore quota banner load error
    }
  }, []);

  useEffect(() => {
    void loadQuota();
  }, [loadQuota]);

  const handleCalculate: RunCalculation = useCallback(
    async (mode, input) => {
      setErrorMsg(null);
      if (quota && quota.tier !== "pro" && quota.calculator.remaining === 0) {
        setExhaustedTier(quota.tier === "guest" ? "guest" : "free");
        return null;
      }

      setBusy(true);
      try {
        const res = await fetch("/api/kalkulator", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, input }),
        });
        const data = await res.json();

        if (!res.ok) {
          if (data?.code === "calculator_quota_exhausted") {
            setExhaustedTier(data.tier === "guest" ? "guest" : "free");
            setQuota((prev) =>
              prev
                ? {
                    ...prev,
                    calculator: {
                      limit: PPH21_FREE_LIMIT,
                      used: PPH21_FREE_LIMIT,
                      remaining: 0,
                    },
                  }
                : prev
            );
            return null;
          }
          setErrorMsg(data?.error || "Perhitungan gagal dijalankan.");
          return null;
        }

        if (data.calculator) {
          setQuota((prev) => (prev ? { ...prev, calculator: data.calculator } : prev));
          if (data.calculator.remaining === 0 && quota?.tier !== "pro") {
            setExhaustedTier(quota?.tier === "guest" ? "guest" : "free");
          }
        } else {
          void loadQuota();
        }

        return {
          title: data.title,
          results: data.results,
          disclaimer: data.disclaimer,
        } as Pph21Output;
      } catch {
        setErrorMsg("Gagal terhubung ke server kalkulator. Coba kembali.");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [quota, loadQuota]
  );

  return (
    <div className="kalk-shell">
      <main className="kalk-page">
        <Link href="/" className="kalk-back-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Kembali ke Chat
        </Link>

        <div className="kalk-header">
          <h1 className="kalk-title">
            <span className="kalk-title-icon">🧮</span>
            Kalkulator PPh 21
          </h1>
          <p className="kalk-subtitle">
            Hitung pajak penghasilan karyawan sesuai PP No. 58/2023 & PMK 168/2023 secara akurat
          </p>
        </div>

        {/* Status Kuota Kalkulator */}
        {quota && (
          <div className={`kalk-quota-banner ${exhaustedTier ? "exhausted" : ""}`}>
            {quota.tier === "pro" ? (
              <span>
                ⚡ <strong>Paket Pro ({formatPlanLabel(quota.plan)})</strong>: Kalkulator PPh 21 terbuka tanpa batas.
              </span>
            ) : (
              <span>
                {exhaustedTier
                  ? `Jatah ${PPH21_FREE_LIMIT}x perhitungan gratis sudah terpakai (${quota.calculator.used}/${quota.calculator.limit ?? PPH21_FREE_LIMIT}).`
                  : `Paket Gratis: ${PPH21_FREE_LIMIT}x perhitungan gratis — sisa ${quota.calculator.remaining ?? PPH21_FREE_LIMIT}/${quota.calculator.limit ?? PPH21_FREE_LIMIT}.`}
              </span>
            )}
            {quota.tier !== "pro" && (
              <Link href="/harga" className="kalk-quota-link">
                Lihat Paket Pro →
              </Link>
            )}
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="kalk-error-box">
            {errorMsg}
          </div>
        )}

        {exhaustedTier && (
          <div className="kalk-upgrade-card" role="status">
            <div style={{ fontWeight: 700, fontSize: "15px", color: "var(--text-primary)", marginBottom: "6px" }}>
              Jatah perhitungan gratis Kalkulator PPh 21 sudah habis
            </div>
            <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
              Jatah <strong>1x perhitungan gratis</strong> sudah terpakai. Berlangganan Pro mulai{" "}
              <strong>Rp49.000/bulan</strong> (paket 1 Bulan sudah termasuk Kalkulator PPh 21 tanpa batas dan chat AI unlimited).
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "12px" }}>
              <Link href="/harga" className="kalk-upgrade-primary">
                Berlangganan Pro
              </Link>
              {exhaustedTier === "guest" && (
                <Link href="/login" className="kalk-upgrade-secondary">
                  Login Google
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="kalk-tabs">
          {TABS.map(tab => (
            <button
              key={tab.key}
              className={`kalk-tab ${activeTab === tab.key ? "active" : ""}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span className="kalk-tab-icon">{tab.icon}</span>
              <span className="kalk-tab-text">
                <span className="kalk-tab-label">{tab.label}</span>
                <span className="kalk-tab-desc">{tab.desc}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="kalk-panel">
          {activeTab === "bulanan" && <BulananForm onCalculate={handleCalculate} busy={busy} />}
          {activeTab === "tahunan" && <TahunanForm onCalculate={handleCalculate} busy={busy} />}
          {activeTab === "final" && <FinalForm onCalculate={handleCalculate} busy={busy} />}
          {activeTab === "tidak_final" && <TidakFinalForm onCalculate={handleCalculate} busy={busy} />}
        </div>

        <p className="kalk-footer-note">
          ⚠️ Kalkulator ini bersifat <strong>estimasi</strong>. Untuk perhitungan resmi, konsultasikan dengan konsultan pajak berlisensi atau DJP.
        </p>

        <style>{`
          .kalk-shell {
            height: 100vh;
            overflow-y: auto;
            background: var(--bg-base);
          }

          .kalk-page {
            padding: 28px 24px 80px;
            max-width: 860px;
            margin: 0 auto;
          }

          .kalk-back-btn {
            display: inline-flex; align-items: center; gap: 6px;
            font-size: 13px; font-weight: 600; color: var(--text-muted);
            text-decoration: none; margin-bottom: 24px;
            padding: 8px 14px; border-radius: 8px;
            border: 1px solid var(--border); background: var(--bg-surface);
            transition: all 0.2s;
          }
          .kalk-back-btn:hover { color: var(--primary); border-color: var(--primary); }

          .kalk-header { text-align: center; margin-bottom: 24px; }
          .kalk-title {
            display: flex; align-items: center; justify-content: center; gap: 12px;
            font-size: 32px; font-weight: 800; color: var(--text-primary);
            margin-bottom: 10px;
          }
          .kalk-title-icon { font-size: 36px; }
          .kalk-subtitle { color: var(--text-muted); font-size: 15px; max-width: 520px; margin: 0 auto; }

          .kalk-quota-banner {
            display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
            padding: 12px 16px; border-radius: 12px; margin-bottom: 20px;
            background: var(--primary-subtle); border: 1px solid var(--border-blue);
            font-size: 13px; color: var(--text-secondary);
          }
          .kalk-quota-banner.exhausted {
            background: rgba(239, 68, 68, 0.08);
            border-color: rgba(239, 68, 68, 0.3);
            color: #B91C1C;
          }
          .kalk-quota-link {
            font-weight: 700; color: var(--primary-dark); text-decoration: none;
          }

          .kalk-error-box {
            padding: 12px 16px; border-radius: 10px; margin-bottom: 16px;
            background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.25);
            color: #DC2626; font-size: 13px;
          }

          .kalk-upgrade-card {
            background: var(--bg-surface); border: 1.5px solid var(--border-blue);
            border-radius: 16px; padding: 18px 20px; margin-bottom: 22px;
            box-shadow: 0 4px 18px rgba(37, 99, 235, 0.08);
          }
          .kalk-upgrade-primary {
            display: inline-flex; align-items: center; padding: 9px 16px; border-radius: 10px;
            background: linear-gradient(135deg, #3B82F6, #2563EB); color: #fff;
            font-size: 13px; font-weight: 600; text-decoration: none;
          }
          .kalk-upgrade-secondary {
            display: inline-flex; align-items: center; padding: 9px 14px; border-radius: 10px;
            background: var(--bg-surface-2); border: 1px solid var(--border);
            color: var(--text-primary); font-size: 13px; font-weight: 600; text-decoration: none;
          }

          .kalk-tabs {
            display: grid; grid-template-columns: repeat(4, 1fr);
            gap: 10px; margin-bottom: 28px;
          }
          @media (max-width: 640px) {
            .kalk-tabs { grid-template-columns: repeat(2, 1fr); }
          }
          .kalk-tab {
            display: flex; flex-direction: column; align-items: center; gap: 4px;
            padding: 14px 10px; border-radius: 14px;
            border: 1.5px solid var(--border); background: var(--bg-surface);
            cursor: pointer; transition: all 0.2s; text-align: center;
            box-shadow: 0 1px 4px rgba(0,0,0,0.04);
          }
          .kalk-tab:hover { border-color: var(--primary); background: var(--primary-subtle); }
          .kalk-tab.active {
            border-color: var(--primary); background: var(--primary-subtle);
            box-shadow: 0 0 0 3px rgba(30,144,255,0.1);
          }
          .kalk-tab-icon { font-size: 22px; }
          .kalk-tab-text { display: flex; flex-direction: column; gap: 1px; }
          .kalk-tab-label { font-size: 12px; font-weight: 700; color: var(--text-primary); }
          .kalk-tab-desc { font-size: 10.5px; color: var(--text-muted); }

          .kalk-panel {
            background: var(--bg-surface); border: 1.5px solid var(--border);
            border-radius: 20px; padding: 32px;
            box-shadow: 0 4px 24px rgba(0,0,0,0.06);
          }

          .kalk-form { display: flex; flex-direction: column; gap: 20px; }
          .kalk-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
          @media (max-width: 560px) { .kalk-row-2 { grid-template-columns: 1fr; } }
          .kalk-field { display: flex; flex-direction: column; gap: 6px; }
          .kalk-label { font-size: 13.5px; font-weight: 600; color: var(--text-secondary); }
          .kalk-note { font-size: 11.5px; color: var(--text-muted); margin-top: -2px; }
          .kalk-input-wrap {
            display: flex; align-items: center; gap: 0;
            border: 1.5px solid var(--border); border-radius: 10px;
            overflow: hidden; background: var(--bg-input);
            transition: border-color 0.2s;
          }
          .kalk-input-wrap:focus-within { border-color: var(--primary); }
          .kalk-prefix {
            padding: 0 14px; background: var(--bg-surface-2); border-right: 1.5px solid var(--border);
            font-size: 13px; font-weight: 600; color: var(--text-muted);
            height: 44px; display: flex; align-items: center; flex-shrink: 0;
          }
          .kalk-input {
            flex: 1; padding: 0 14px; height: 44px; font-size: 15px; font-weight: 500;
            border: none; outline: none; background: transparent;
            color: var(--text-primary); font-family: var(--font-inter), monospace;
            text-align: right;
          }
          .kalk-input:disabled { background: var(--bg-surface-2); color: var(--text-faint); }
          .kalk-select {
            width: 100%; padding: 0 14px; height: 44px; font-size: 13.5px; font-weight: 500;
            border: 1.5px solid var(--border); border-radius: 10px; outline: none;
            background: var(--bg-input); color: var(--text-primary); cursor: pointer;
            transition: border-color 0.2s;
          }
          .kalk-select:focus { border-color: var(--primary); }

          .kalk-info-card {
            display: flex; align-items: center; justify-content: space-between;
            background: var(--primary-subtle); border: 1px solid var(--border-blue);
            border-radius: 10px; padding: 12px 16px; font-size: 13.5px;
            color: var(--text-secondary);
          }
          .kalk-info-card strong { color: var(--primary); font-size: 15px; }

          .kalk-btn {
            width: 100%; padding: 14px; border-radius: 12px;
            background: linear-gradient(135deg, var(--primary), var(--primary-dark));
            color: white; font-size: 15px; font-weight: 700; border: none; cursor: pointer;
            transition: all 0.2s; box-shadow: 0 4px 12px rgba(30,144,255,0.3);
            margin-top: 4px;
          }
          .kalk-btn:disabled { opacity: 0.65; cursor: not-allowed; }
          .kalk-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(30,144,255,0.4); }
          .kalk-btn:active:not(:disabled) { transform: translateY(0); }

          .kalk-results {
            border: 1.5px solid var(--border-blue); border-radius: 16px;
            overflow: hidden; background: var(--primary-subtle);
            animation: fadeUp 0.3s ease;
          }
          @keyframes fadeUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
          .kalk-results-title {
            padding: 14px 20px; font-size: 13px; font-weight: 700;
            color: var(--primary); text-transform: uppercase; letter-spacing: 0.06em;
            background: rgba(30,144,255,0.08); border-bottom: 1px solid var(--border-blue);
          }
          .kalk-result-row {
            display: flex; justify-content: space-between; align-items: center;
            padding: 11px 20px; font-size: 14px; color: var(--text-secondary);
            border-bottom: 1px solid var(--border-subtle);
          }
          .kalk-result-row:last-child { border-bottom: none; }
          .kalk-result-row.highlight {
            background: rgba(30,144,255,0.08);
          }
          .kalk-result-row.highlight .kalk-result-label { font-weight: 700; color: var(--text-primary); }
          .kalk-result-row.highlight .kalk-result-value {
            font-weight: 800; font-size: 18px; color: var(--primary);
          }
          .kalk-result-row.info { background: rgba(0,0,0,0.02); }
          .kalk-result-label { font-weight: 500; }
          .kalk-result-value { font-weight: 600; font-family: var(--font-inter), monospace; font-size: 14px; }
          .rate-badge {
            background: var(--primary); color: white; font-size: 12px;
            padding: 3px 10px; border-radius: 99px; font-weight: 700;
          }
          .kalk-result-separator { height: 1px; background: var(--border-blue); margin: 4px 0; }
          .kalk-disclaimer {
            padding: 10px 20px; font-size: 11.5px; color: var(--text-faint);
            border-top: 1px solid var(--border-subtle); font-style: italic;
          }

          .kalk-footer-note {
            text-align: center; margin-top: 24px; font-size: 12.5px;
            color: var(--text-muted); line-height: 1.6;
          }
        `}</style>
      </main>
    </div>
  );
}
