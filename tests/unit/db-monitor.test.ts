import { describe, expect, it } from "vitest";
import { getDbMetrics, recordDbQuery } from "~/server/db/monitor";

describe("database query monitor", () => {
  it("records query shapes without parameters and masks string literals", () => {
    const before = getDbMetrics().totalQueries;
    recordDbQuery(
      "select * from nuvtra_user where email = $1 and role = 'admin'",
      1,
    );
    const metrics = getDbMetrics();
    expect(metrics.totalQueries).toBe(before + 1);
    expect(metrics.byOperation.SELECT).toBeGreaterThanOrEqual(1);
    const recent = metrics.recentQueries[0];
    expect(recent?.query).toContain("email = $1");
    expect(recent?.query).toContain("role = '?'");
    expect(recent?.query).not.toContain("'admin'");
    expect(recent?.paramCount).toBe(1);
    expect(JSON.stringify(metrics)).not.toContain("secret@example.com");
  });
});
