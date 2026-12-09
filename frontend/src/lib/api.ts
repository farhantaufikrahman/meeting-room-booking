"use client";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

interface Envelope<T> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string> | null;
}

export interface ApiResult<T> {
  data: T;
  message: string;
}

// Semua request lewat route handler Next (/api/...), yang menambahkan token dari cookie.
export async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: init.method ?? "GET",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("You appear to be offline. Check your connection and try again.", 0);
  }

  const body = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!response.ok || !body?.success) {
    const isSessionCall = path.startsWith("/api/v1/");
    if (response.status === 401 && isSessionCall && typeof window !== "undefined") {
      const next = encodeURIComponent(window.location.pathname);
      // Sesi habis: muat ulang penuh ke halaman login (cookie sudah dihapus oleh route handler).
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/login?next=${next}`);
    }
    let message = body?.message ?? "Something went wrong. Please try again.";
    if (response.status === 429) {
      const wait = response.headers.get("retry-after");
      message = wait ? `Too many attempts. Try again in ${wait} seconds.` : "Too many attempts. Try again shortly.";
    }
    throw new ApiError(message, response.status, body?.errors ?? {});
  }
  return { data: body.data as T, message: body.message };
}

export const api = {
  get: <T>(path: string) => request<T>(`/api/v1${path}`),
  post: <T>(path: string, body?: unknown) => request<T>(`/api/v1${path}`, { method: "POST", body: body ?? {} }),
  put: <T>(path: string, body: unknown) => request<T>(`/api/v1${path}`, { method: "PUT", body }),
  del: <T>(path: string) => request<T>(`/api/v1${path}`, { method: "DELETE" }),
};

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
