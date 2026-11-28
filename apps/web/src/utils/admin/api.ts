export type AdminApiResult<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

export async function adminFetch<T>(
  url: string,
  init?: RequestInit
): Promise<AdminApiResult<T>> {
  try {
    const response = await fetch(url, {
      credentials: 'same-origin',
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
    const payload = await response.json().catch(() => null);

    if (!response.ok || !payload?.success) {
      return {
        success: false,
        error: payload?.error || `Permintaan gagal (${response.status}).`,
      };
    }
    return { success: true, data: payload.data as T };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi server.',
    };
  }
}

export const adminGet = <T>(url: string) => adminFetch<T>(url);

export const adminPost = <T>(url: string, body?: unknown) =>
  adminFetch<T>(url, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
