import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <div className="space-y-4 rounded-card bg-white p-6 shadow-card">
        <h1 className="text-2xl font-extrabold">Puslapis nerastas</h1>
        <p className="text-muted">Tokio puslapio nėra arba nuoroda pasenusi.</p>
        <Link href="/" className="flex min-h-12 w-fit items-center rounded-2xl bg-accent px-5 font-semibold text-white">
          Į pradžią
        </Link>
      </div>
    </main>
  );
}
