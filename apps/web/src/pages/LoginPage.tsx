
import { useState } from "react";
import { Link } from "react-router-dom";
import { login, getCsrfToken, type PublicUser } from "../services/api";

interface Props {
    onLogin: (user: PublicUser) => void;
}

export default function LoginPage({ onLogin }: Props) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const csrf = await getCsrfToken();

            const result = await login(
                { email, password },
                csrf
            );

            onLogin(result.user);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Login failed."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="auth-layout">
            <section className="auth-card">
                <Link to="/" className="brand">chronis.</Link>

                <p className="eyebrow">WELCOME BACK</p>
                <h1>Your memories,<br />within reach.</h1>
                <p className="muted">
                    Sign in to access your private memory space.
                </p>

                <form onSubmit={handleSubmit}>
                    <label>Email address</label>
                    <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        required
                    />

                    <label>Password</label>
                    <input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Your password"
                        autoComplete="current-password"
                        required
                    />

                    {error && <p className="error-message">{error}</p>}

                    <button disabled={loading}>
                        {loading ? "Signing in..." : "Sign in"}
                    </button>
                </form>

                <p className="auth-footer">
                    New to Chronis? <Link to="/register">Create an account</Link>
                </p>
            </section>
        </main>
    );
}
