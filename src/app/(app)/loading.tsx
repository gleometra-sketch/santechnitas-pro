// Rodoma iškart perėjus į kitą skiltį, kol serveris paruošia duomenis (antraštė ir meniu lieka).
export default function Loading() {
  return (
    <div role="status" aria-busy="true" className="space-y-3">
      <span className="sr-only">Kraunama…</span>
      <div className="h-9 w-40 animate-pulse rounded-xl bg-white shadow-card" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-card bg-white shadow-card" />
      ))}
    </div>
  );
}
