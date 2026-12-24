type LogFields = Record<string, unknown>;

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    return {
      code: typeof record.code === "string" ? record.code : undefined,
      message: typeof record.message === "string" ? record.message : undefined,
      details: typeof record.details === "string" ? record.details : undefined,
      hint: typeof record.hint === "string" ? record.hint : undefined,
    };
  }
  if (error === undefined) return undefined;
  return { message: String(error) };
}

function emit(level: "error" | "warn" | "info", scope: string, message: string, fields?: LogFields) {
  const entry = JSON.stringify({
    level,
    scope,
    message,
    timestamp: new Date().toISOString(),
    ...fields,
  });
  if (level === "error") console.error(entry);
  else if (level === "warn") console.warn(entry);
  else console.info(entry);
}

export function logServerError(scope: string, message: string, error?: unknown, fields?: LogFields) {
  emit("error", scope, message, { ...fields, error: serializeError(error) });
}

export function logServerWarn(scope: string, message: string, fields?: LogFields) {
  emit("warn", scope, message, fields);
}

export function logServerEvent(scope: string, message: string, fields?: LogFields) {
  emit("info", scope, message, fields);
}

export function safeRequestPath(path: string) {
  const withoutQuery = path.split(/[?#]/, 1)[0] || "/";
  return withoutQuery.slice(0, 512);
}
