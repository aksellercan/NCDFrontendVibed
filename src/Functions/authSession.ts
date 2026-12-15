import axios from "axios";
import { updateUserProfile } from "./UserProfile";

let redirecting = false;

function isAuthPage(): boolean {
  const path = window.location.pathname;
  return path === "/login" || path === "/register";
}

function isAuthAttemptUrl(url: string): boolean {
  // Let the login/register forms handle their own 401/400 responses.
  return url.includes("/login") || url.includes("/api/v1/user/register");
}

function isApiUrl(url: string): boolean {
  const apiBase = process.env.REACT_APP_API_URL;
  if (apiBase && url.startsWith(apiBase)) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    const base = apiBase ? new URL(apiBase, window.location.origin) : null;
    return base !== null && parsed.origin === base.origin;
  } catch {
    return false;
  }
}

export function handleUnauthorized(requestUrl?: string): void {
  if (redirecting || isAuthPage()) return;
  if (requestUrl && isAuthAttemptUrl(requestUrl)) return;

  redirecting = true;
  try {
    updateUserProfile({ name: null });
  } catch {
    // ignore storage issues
  }
  try {
    sessionStorage.removeItem("file_list");
  } catch {
    // ignore storage issues
  }
  // Refresh/navigate to login page when the session token has expired.
  window.location.replace("/login");
}

export function installAuthInterceptors(): void {
  const w = window as Window & { __ncdAuthInterceptorsInstalled?: boolean };
  if (w.__ncdAuthInterceptorsInstalled) return;
  w.__ncdAuthInterceptorsInstalled = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const response = await originalFetch(input, init);
    try {
      const url = typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
      if (response.status === 401 && isApiUrl(url) && !isAuthAttemptUrl(url)) {
        handleUnauthorized(url);
      }
    } catch {
      // never break the original response
    }
    return response;
  };

  axios.interceptors.response.use(
    (res) => res,
    (err) => {
      try {
        const status = err?.response?.status;
        const url = typeof err?.config?.url === "string" ? err.config.url : "";
        if (status === 401 && (url === "" || isApiUrl(url)) && !isAuthAttemptUrl(url)) {
          handleUnauthorized(url);
        }
      } catch {
        // ignore
      }
      return Promise.reject(err);
    }
  );
}
