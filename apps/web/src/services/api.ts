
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

export type PublicDevice = {
    id: string;
    userId: string;
    deviceIdentifier: string;
    switchState: boolean;
    switchUpdatedAt: string;
    createdAt: string;
};

export type CapturedEvent = {
    id: string;
    eventIdentifier: string;
    sequenceNumber: number;
    capturedAt: string;
    payload: string;
    receivedAt: string;
};

export type MemorySource = {
    memoryId: string;
    eventId: string;
    eventIdentifier: string;
    capturedAt: string;
    excerpt: string;
};

export type Memory = {
    id: string;
    deterministicKey: string;
    memoryType: "decision" | "commitment" | "observation" | "repeated";
    content: string;
    normalizedContent: string;
    firstObservedAt: string;
    lastObservedAt: string;
    citations?: MemorySource[];
};

export type RecallResponse = {
    answer: string | null;
    found: boolean;
    citations: MemorySource[];
};

export type ExportJob = {
    id: string;
    status: "pending" | "processing" | "completed" | "failed";
    requestedAt: string;
    completedAt: string | null;
    snapshotAt: string | null;
    failureCode?: string | null;
};

export type PrivacyAuditEntry = {
    action: "export_requested" | "export_completed" | "export_failed" | "erasure_completed";
    result: "success" | "failure";
    occurredAt: string;
    counts: Record<string, number>;
};

export type ErasureResponse = {
    counts: Record<string, number>;
    completedAt: string;
};

async function request<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const response = await fetch(`${API_ORIGIN}${path}`, {
        ...options,
        credentials: "include",
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...options.headers
        }
    });
    const text = await response.text();
    let data: { message?: string } | null = null;
    if (text) {
        try { data = JSON.parse(text) as { message?: string }; }
        catch { data = null; }
    }
    if (!response.ok) {
        if (response.status === 401) throw new Error(data?.message ?? "Your session has expired. Please sign in again.");
        if (response.status === 403) throw new Error(data?.message ?? "This action is not permitted.");
        if (response.status === 404) throw new Error(data?.message ?? "The requested resource was not found.");
        if (response.status === 409) throw new Error(data?.message ?? "The request conflicts with existing data.");
        if (response.status === 413) throw new Error(data?.message ?? "The request is too large.");
        if (response.status === 429) throw new Error(data?.message ?? "Too many requests. Please wait and try again.");
        if (response.status === 400) throw new Error(data?.message ?? "The request contains invalid data.");
        throw new Error(data?.message ?? "Request failed.");
    }
    return (data ?? {}) as T;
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

export async function listDevices() {
    return request<{ devices: PublicDevice[] }>("/devices");
}

export async function getDevice(id: string) {
    return request<{ device: PublicDevice }>(`/devices/${encodeURIComponent(id)}`);
}

export async function registerDevice(input: { deviceIdentifier: string }, csrfToken: string) {
    return request<{ device: PublicDevice; deviceSecret: string; warning: string }>(
        "/devices",
        { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(input) }
    );
}

export async function setDeviceSwitch(id: string, switchState: boolean, csrfToken: string) {
    return request<{ device: PublicDevice }>(`/devices/${encodeURIComponent(id)}/switch`, {
        method: "POST", headers: { "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ switchState })
    });
}

export async function reportDeviceSwitch(id: string, secret: string, switchState: boolean, reportTimestamp?: string) {
    return request<{ device: PublicDevice }>(`/devices/${encodeURIComponent(id)}/report-switch`, {
        method: "POST", headers: { Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ switchState, ...(reportTimestamp ? { reportTimestamp } : {}) })
    });
}

export type IngestionEvent = {
    eventIdentifier: string;
    sequenceNumber: number;
    capturedAt: string;
    payload: string;
};

export async function ingestEvents(id: string, secret: string, events: IngestionEvent[]) {
    return request<{ result: { accepted: number; duplicates: number; total: number } }>(
        `/devices/${encodeURIComponent(id)}/events`,
        { method: "POST", headers: { Authorization: `Bearer ${secret}` }, body: JSON.stringify({ events }) }
    );
}

export async function listEvents(id: string) {
    return request<{ events: CapturedEvent[] }>(`/devices/${encodeURIComponent(id)}/events`);
}

export async function listMemories() {
    return request<{ memories: Memory[] }>("/api/memories");
}

export async function getMemory(id: string) {
    return request<{ memory: Memory }>(`/api/memories/${encodeURIComponent(id)}`);
}

export async function recall(question: string, csrfToken: string) {
    return request<RecallResponse>("/api/recall", {
        method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify({ question })
    });
}

export async function requestExport(csrfToken: string) {
    return request<{ job: ExportJob }>("/api/exports", {
        method: "POST", headers: { "X-CSRF-Token": csrfToken }
    });
}

export async function listExports() {
    return request<{ jobs: ExportJob[] }>("/api/exports");
}

export async function getExport(id: string) {
    return request<{ job: ExportJob }>(`/api/exports/${encodeURIComponent(id)}`);
}

export async function downloadExport(id: string): Promise<Blob> {
    const response = await fetch(`${API_ORIGIN}/api/exports/${encodeURIComponent(id)}/download`, {
        credentials: "include"
    });
    if (!response.ok) {
        const data = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(data?.message ?? "The export could not be downloaded.");
    }
    return response.blob();
}

export async function erasePrivacyData(confirmation: string, csrfToken: string) {
    return request<ErasureResponse>("/api/privacy/erase", {
        method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify({ confirmation })
    });
}

export async function listPrivacyAudit() {
    return request<{ entries: PrivacyAuditEntry[] }>("/api/privacy/audit");
}
