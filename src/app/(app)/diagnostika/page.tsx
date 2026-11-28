import MicDiagnostics from "@/components/MicDiagnostics";
import { requireContext } from "@/lib/auth/context";

export const metadata = { title: "Mikrofono diagnostika · DarboRitmas" };

export default async function DiagnostikaPage() {
  await requireContext();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Mikrofono diagnostika</h1>
      <p className="text-muted">Padeda išsiaiškinti, kodėl neveikia balso įvedimas: leidimas, balso paslauga ar kalba. Atlikite abu bandymus ir paspauskite „Kopijuoti“.</p>
      <MicDiagnostics />
    </div>
  );
}
