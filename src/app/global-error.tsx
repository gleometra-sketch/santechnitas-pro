"use client";

// Paskutinė apsauga: veikia, kai nulūžta pats pagrindinis maketas. Čia nėra Tailwind, todėl stiliai tiesiogiai.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="lt">
      <body style={{ margin: 0, background: "#F4F7FF", color: "#0B1B3F", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 480, margin: "0 auto", padding: "40px 16px" }}>
          <div role="alert" style={{ background: "#fff", borderRadius: 16, padding: 24, boxShadow: "0 1px 2px rgba(11,27,63,.08)" }}>
            <h1 style={{ fontSize: 24, margin: "0 0 12px" }}>Kažkas nepavyko</h1>
            <p style={{ color: "#33436B", lineHeight: 1.5 }}>Atsiprašome, įvyko netikėta klaida. Bandykite dar kartą arba perkraukite puslapį.</p>
            <button type="button" onClick={reset} style={{ minHeight: 48, padding: "0 20px", borderRadius: 16, border: 0, background: "#1456E8", color: "#fff", fontWeight: 600, fontSize: 16 }}>
              Bandyti dar kartą
            </button>
            {error.digest && <p style={{ fontSize: 12, color: "#33436B" }}>Klaidos kodas: {error.digest}</p>}
          </div>
        </main>
      </body>
    </html>
  );
}
