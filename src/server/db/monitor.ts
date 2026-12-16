type DbMonitorState = {
  totalQueries: number;
  byOperation: Record<string, number>;
  recentQueries: { query: string; paramCount: number; at: string }[];
};

const globalForMonitor = globalThis as unknown as {
  dbMonitorState?: DbMonitorState;
};

const state: DbMonitorState =
  globalForMonitor.dbMonitorState ?? {
    totalQueries: 0,
    byOperation: {},
    recentQueries: [],
  };
globalForMonitor.dbMonitorState = state;

export function recordDbQuery(query: string, paramCount: number) {
  const normalized = query
    .replace(/\s+/g, " ")
    .replace(/'[^']*'/g, "'?'")
    .trim();
  state.totalQueries += 1;
  const operation =
    /^(select|insert|update|delete|with|begin|commit|rollback)/i
      .exec(normalized)?.[1]
      ?.toUpperCase() ?? "OTHER";
  state.byOperation[operation] = (state.byOperation[operation] ?? 0) + 1;
  state.recentQueries.unshift({
    query: normalized.slice(0, 180),
    paramCount,
    at: new Date().toISOString(),
  });
  if (state.recentQueries.length > 50) state.recentQueries.pop();
  if (process.env.DB_MONITOR_LOG === "true") {
    console.log(
      JSON.stringify({
        level: "db_query",
        operation,
        query: normalized.slice(0, 180),
        paramCount,
      }),
    );
  }
}

export function getDbMetrics() {
  return {
    totalQueries: state.totalQueries,
    byOperation: { ...state.byOperation },
    recentQueries: [...state.recentQueries],
  };
}

export const dbLogger = {
  logQuery(query: string, params: unknown[]) {
    recordDbQuery(query, params.length);
  },
};
