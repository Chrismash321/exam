export function joinCode(moduleCode: string) {
  const clean = moduleCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8) || "EXAM";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${clean}-${suffix}`;
}

export function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
