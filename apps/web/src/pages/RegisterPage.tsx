
import { useState } from "react";
import { Link } from "react-router-dom";
import { register, getCsrfToken, type PublicUser } from "../services/api";

interface Props {
    onRegister: (user: PublicUser) => void;
}

export default function RegisterPage({ onRegister }: Props) {
    const [displayName, setDisplayName] = useState("");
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

            const result = await register(
                { displayName, email, password },
                csrf
            );

            // Registration does not automatically authenticate.
            // Navigate to login and let the user sign in.
            onRegister(result.user);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Registration failed."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="auth-layout">
            <section className="auth-card">
                <Link to="/" className="brand">chronis.</Link>

                <p className="eyebrow">CREATE YOUR SPACE</p>
                <h1>A place for<br />what matters.</h1>
                <p className="muted">
                    Create your private memory account.
                </p>

                <form onSubmit={handleSubmit}>
                    <label>Display name</label>
                    <input
                        value={displayName}
                        onChange={e => setDisplayName(e.target.value)}
                        placeholder="Your name"
                        minLength={2}
                        maxLength={100}
                    />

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
                        placeholder="At least 12 characters"
                        minLength={12}
                        maxLength={128}
                        autoComplete="new-password"
                        required
                    />

                    {error && <p className="error-message">{error}</p>}

                    <button disabled={loading}>
                        {loading ? "Creating account..." : "Create account"}
                    </button>
                </form>

                <p className="auth-footer">
                    Already registered? <Link to="/login">Sign in</Link>
                </p>
            </section>
        </main>
    );
}
