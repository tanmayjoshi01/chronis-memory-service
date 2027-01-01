
export interface HealthResponse {
    status: string;
    service: string;
    message: string;
}

const API_ORIGIN = "http://localhost:5000";

export async function checkBackendHealth(): Promise<HealthResponse> {
    const response = await fetch(
        `${API_ORIGIN}/health/live`
    );

    if (!response.ok) {
        throw new Error("Backend unavailable");
    }

    return response.json() as Promise<HealthResponse>;
}
