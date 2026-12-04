"use client";

import ErrorView from "@/components/ErrorView";

// Klaida programos viduje: antraštė ir apatinis meniu lieka, keičiasi tik turinys.
export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorView {...props} home="/darbai" />;
}
