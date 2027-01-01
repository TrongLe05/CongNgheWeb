export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly problem: ProblemDetails;

  constructor(status: number, problem: ProblemDetails) {
    super(problem.detail || problem.title || `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }
}

type TokenProvider = () => string | null;
type RefreshHandler = () => Promise<string | null>;

let accessTokenProvider: TokenProvider = () => {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("ctxh_access_token");
};

let unauthorizedRefreshHandler: RefreshHandler | null = null;

export function setAccessTokenProvider(provider: TokenProvider) {
  accessTokenProvider = provider;
}

export function setUnauthorizedRefreshHandler(handler: RefreshHandler | null) {
  unauthorizedRefreshHandler = handler;
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
}

async function parseErrorResponse(response: Response): Promise<ProblemDetails> {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("json")) {
    try {
      return (await response.json()) as ProblemDetails;
    } catch {
      // Fallback below
    }
  }
  const text = await response.text().catch(() => "");
  return {
    status: response.status,
    title: response.statusText || "Request Error",
    detail: text || `HTTP ${response.status}`,
  };
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  isRetry = false
): Promise<T> {
  const { body, headers: customHeaders, skipAuth = false, ...rest } = options;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const headers = new Headers(customHeaders);
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  if (!isFormData && body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipAuth && !headers.has("Authorization")) {
    const token = accessTokenProvider();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(url, {
    ...rest,
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  if (
    response.status === 401 &&
    !skipAuth &&
    !isRetry &&
    unauthorizedRefreshHandler
  ) {
    const nextToken = await unauthorizedRefreshHandler();
    if (nextToken) {
      const retryHeaders = new Headers(customHeaders);
      retryHeaders.set("Authorization", `Bearer ${nextToken}`);
      return apiRequest<T>(path, { ...options, headers: retryHeaders }, true);
    }
  }

  if (!response.ok) {
    const problem = await parseErrorResponse(response);
    throw new ApiError(response.status, problem);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("json")) {
    return (await response.json()) as T;
  }

  return (await response.text()) as T;
}

export const apiClient = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),
  delete: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
};
