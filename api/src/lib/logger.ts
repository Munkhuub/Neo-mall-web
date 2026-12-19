// Structured logs (one JSON line per event) so Vercel log drains / alerts can filter by `area`.
// Areas the TDD asks to monitor: payment, order, database, cron, stock.
type Area = "payment" | "order" | "database" | "cron" | "stock" | "auth" | "email" | "http" | "loan" | "config";

export const logError = (area: Area, message: string, error?: unknown, extra?: Record<string, unknown>) => {
  const err = error instanceof Error ? { name: error.name, message: error.message, stack: error.stack } : error;
  console.error(JSON.stringify({ level: "error", area, message, error: err, ...extra, at: new Date().toISOString() }));
};

export const logInfo = (area: Area, message: string, extra?: Record<string, unknown>) => {
  console.log(JSON.stringify({ level: "info", area, message, ...extra, at: new Date().toISOString() }));
};
