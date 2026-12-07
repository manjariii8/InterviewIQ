
const TOKEN_KEY = "interviewiq_token";

export function getToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return localStorage.getItem(TOKEN_KEY);
}

export function saveAuth(
  token: string,
  name: string,
  email: string
): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem("interviewiq_name", name);
  localStorage.setItem("interviewiq_email", email);
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("interviewiq_name");
  localStorage.removeItem("interviewiq_email");
}

export function getAuthHeaders(
  includeContentType: boolean = true
): HeadersInit {
  const token = getToken();

  return {
    ...(includeContentType
      ? { "Content-Type": "application/json" }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
