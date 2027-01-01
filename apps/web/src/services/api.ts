
const API_ORIGIN = "http://localhost:5000";

export interface HealthResponse {
    status: string;
    service: string;
    message: string;
}

export interface PublicUser {
    id: string;
    email: string;
    displayName: string | null;
    createdAt: string;
}

export interface AuthResponse {
    message: string;
    user: PublicUser;
    expiresAt?: string;
}

interface CsrfResponse {
    csrfToken: string;
}

async function request<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const response = await fetch(
        `${API_ORIGIN}${path}`,
        {
            ...options,
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                ...options.headers
            }
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message ?? "Request failed."
        );
    }

    return data as T;
}

export async function checkBackendHealth(): Promise<HealthResponse> {
    return request<HealthResponse>("/health/live");
}

export async function getCsrfToken(): Promise<string> {
    const result = await request<CsrfResponse>("/auth/csrf");
    return result.csrfToken;
}

export async function register(
    input: {
        email: string;
        password: string;
        displayName?: string;
    },
    csrfToken: string
): Promise<AuthResponse> {
    return request<AuthResponse>("/auth/register", {
        method: "POST",
        headers: {
            "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify(input)
    });
}

export async function login(
    input: {
        email: string;
        password: string;
    },
    csrfToken: string
): Promise<AuthResponse> {
    return request<AuthResponse>("/auth/login", {
        method: "POST",
        headers: {
            "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify(input)
    });
}

export async function getCurrentUser(): Promise<{
    user: PublicUser;
}> {
    return request("/auth/me");
}

export async function logout(
    csrfToken: string
): Promise<{ message: string }> {
    return request("/auth/logout", {
        method: "POST",
        headers: {
            "X-CSRF-Token": csrfToken
        }
    });
}
