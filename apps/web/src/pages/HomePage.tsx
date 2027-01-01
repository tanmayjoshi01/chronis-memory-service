
import { useEffect, useState } from "react";
import {
    checkBackendHealth,
    type HealthResponse
} from "../services/api";

function HomePage() {
    const [health, setHealth] =
        useState<HealthResponse | null>(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] =
        useState<string | null>(null);

    useEffect(() => {
        let active = true;

        async function checkConnection() {
            try {
                const result = await checkBackendHealth();

                if (active) {
                    setHealth(result);
                    setError(null);
                }
            } catch {
                if (active) {
                    setError(
                        "Unable to connect to Chronis backend."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        void checkConnection();

        return () => {
            active = false;
        };
    }, []);

    return (
        <main className="chronis-home">
            <header className="chronis-header">
                <h1>chronis.</h1>
                <span>Private by design.</span>
            </header>

            <section className="hero">
                <p className="eyebrow">
                    YOUR PERSONAL MEMORY SPACE
                </p>

                <h2>
                    Your memories.
                    <br />
                    Your control.
                </h2>

                <p className="description">
                    A privacy-first personal memory service
                    built around consent, transparency and
                    ownership of your data.
                </p>
            </section>

            <section className="connection-card">
                <h3>System connectivity</h3>

                {loading && (
                    <p>Checking backend connection...</p>
                )}

                {error && (
                    <p className="error-message">{error}</p>
                )}

                {health && (
                    <div className="health-result">
                        <span className="status-indicator" />

                        <div>
                            <strong>Backend connected</strong>
                            <p>{health.service}</p>
                            <small>{health.message}</small>
                        </div>
                    </div>
                )}
            </section>

            <footer>
                Chronis · Privacy-first personal memory service
            </footer>
        </main>
    );
}

export default HomePage;
