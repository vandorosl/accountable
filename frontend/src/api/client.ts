/** A failed request. `fields` holds messages for form fields, keyed by API field name. */
export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  /** True when Accountable couldn't be reached at all. */
  offline: boolean;

  constructor(status: number, message: string, fields: Record<string, string> = {}, offline = false) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.offline = offline;
  }
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Accountable isn't responding.", {}, true);
  }
  if (response.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const shaped = (data ?? {}) as { detail?: unknown; fields?: Record<string, string> };
    const detail = typeof shaped.detail === "string" ? shaped.detail : "Something went wrong.";
    // A proxy error (backend stopped) comes back as 5xx without our shape.
    const offline = response.status >= 500 && typeof shaped.detail !== "string";
    throw new ApiError(response.status, detail, shaped.fields ?? {}, offline);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

/** The message for a toast when a save fails. */
export function failureMessage(what: string, error: unknown): string {
  if (error instanceof ApiError && !error.offline && error.status < 500 && error.status !== 0) {
    return `Couldn't save ${what}. ${error.message}`;
  }
  return `Couldn't save ${what}. Check that Accountable is still running, then try again.`;
}
