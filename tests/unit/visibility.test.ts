import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { posts } from "~/server/db/schema";
import {
  getAuthorVisibilityFilter,
  getNotBlockedFilter,
} from "~/server/visibility-sql";

describe("author visibility SQL predicates", () => {
  it("uses EXISTS anti-joins instead of loading hidden account id lists", () => {
    const dialect = new PgDialect();
    const { sql, params } = dialect.sqlToQuery(
      getAuthorVisibilityFilter("viewer-1", posts.authorId),
    );
    expect(sql).toContain("EXISTS");
    expect(sql).toContain("visibility_author");
    expect(sql).toContain("NOT EXISTS");
    expect(sql).not.toContain("NOT IN");
    expect(params).toContain("viewer-1");
  });

  it("only exposes public active authors to guests", () => {
    const dialect = new PgDialect();
    const { sql, params } = dialect.sqlToQuery(
      getAuthorVisibilityFilter(null, posts.authorId),
    );
    expect(sql).toContain("is_private");
    expect(sql).toContain("deleted_at");
    expect(params).not.toContain("viewer-1");
  });

  it("builds block-only predicate for user search", () => {
    const dialect = new PgDialect();
    const { sql } = dialect.sqlToQuery(
      getNotBlockedFilter("viewer-1", posts.authorId),
    );
    expect(sql).toContain("NOT EXISTS");
    expect(dialect.sqlToQuery(getNotBlockedFilter(null, posts.authorId)).sql).toBe(
      "true",
    );
  });
});
