import type { MaterialRequestView } from "./types";

/**
 * Darbuotojui rodome tik dar nepirktas medžiagas: nupirktos eilutės išmetamos, o prašymai be likusių eilučių dingsta.
 * Visa istorija lieka biure (Medžiagos skiltyje).
 */
export function openRequests(list: MaterialRequestView[], max = 10): MaterialRequestView[] {
  return list
    .map((r) => ({ ...r, items: r.items.filter((i) => !i.purchased) }))
    .filter((r) => r.items.length > 0)
    .slice(0, max);
}
