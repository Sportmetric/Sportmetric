import { useCallback, useEffect, useRef, useState } from "react";

/** Any change made through `send()` tells every open view to reload its data. */
const REFRESH = "mc:refresh";
export const refreshAll = () => window.dispatchEvent(new Event(REFRESH));

export async function send<T = any>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown, raw = false): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: raw ? { "Content-Type": "text/plain" } : { "Content-Type": "application/json" },
    body: body == null ? undefined : raw ? String(body) : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  refreshAll();
  return data as T;
}

export function useApi<T>(path: string, pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const live = useRef(true);
  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api${path}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || res.statusText);
      if (live.current) {
        setData(json);
        setError(null);
      }
    } catch (e) {
      if (live.current) setError((e as Error).message);
    }
  }, [path]);
  useEffect(() => {
    live.current = true;
    load();
    window.addEventListener(REFRESH, load);
    const t = pollMs ? window.setInterval(load, pollMs) : 0;
    return () => {
      live.current = false;
      window.removeEventListener(REFRESH, load);
      if (t) window.clearInterval(t);
    };
  }, [load, pollMs]);
  return { data, error, reload: load };
}

/** Upload a form with files (e.g. a video). */
export async function sendForm<T = any>(path: string, form: FormData): Promise<T> {
  const res = await fetch(`/api${path}`, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  refreshAll();
  return data as T;
}
