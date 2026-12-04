import { test } from "node:test";
import assert from "node:assert/strict";
import { carHealth, type CarRow } from "../../src/lib/cars/logic";

const base = {
  id: "c", name: "A", plate: "ABC 123", vin: null, driver_id: null, active: true, needs_km: false, km: 1000, km_date: "2026-11-20",
  oil_last_km: 0, oil_interval_km: 10000, oil_warn_km: 1000, reminder_days: 14,
  inspection_until: "2027-06-01", road_tax_until: "2027-06-01", insurance_until: "2027-06-01", kasko_until: null,
} as unknown as CarRow;

test("carHealth: suskaičiuoja pasibaigusius ir artėjančius terminus", () => {
  assert.deepEqual(carHealth(base, "2026-11-22"), { expired: 0, warn: 0 });
  assert.deepEqual(carHealth({ ...base, insurance_until: "2026-11-19" }, "2026-11-22"), { expired: 1, warn: 0 });
  assert.deepEqual(carHealth({ ...base, road_tax_until: "2026-12-05", kasko_until: "2026-11-01" }, "2026-11-22"), { expired: 1, warn: 1 });
});
