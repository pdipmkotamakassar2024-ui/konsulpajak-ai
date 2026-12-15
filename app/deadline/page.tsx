import Link from "next/link";

export default function DeadlinePage() {
  return (
    <main style={{ minHeight: "100vh", padding: "48px 20px", color: "var(--text-primary)", textAlign: "center" }}>
      <h1 style={{ fontSize: "28px", fontWeight: 700, marginBottom: "12px" }}>Deadline Pajak</h1>
      <p style={{ color: "var(--text-muted)", marginBottom: "24px" }}>
        Fitur Kalender Deadline Pajak sedang dalam tahap pengembangan.
      </p>
      <Link href="/" style={{ color: "var(--primary-dark)", fontWeight: 600, textDecoration: "none" }}>
        ← Kembali ke Konsultasi
      </Link>
    </main>
  );
}
