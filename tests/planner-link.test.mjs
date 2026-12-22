import {test} from "node:test";
import assert from "node:assert/strict";
import {plannerDate} from "../lib/planner-link.ts";
test("opens the exact Brisbane calendar day, including leap days", () => {
  assert.equal(plannerDate("?date=2028-02-29&view=timeline"), "2028-02-29");
  assert.equal(plannerDate("?view=timeline&date=2026-12-23"), "2026-12-23");
});
test("rejects invalid or non-timeline links", () => {
  for (const search of ["", "?date=2026-12-23", "?view=timeline&date=2026-02-30", "?view=timeline&date=https://example.com", "?view=timeline&date=2026-13-01"]) assert.equal(plannerDate(search), null);
});
