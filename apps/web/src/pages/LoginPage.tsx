
import { useState } from "react";
import { Link } from "react-router-dom";
import { login, getCsrfToken, type PublicUser } from "../services/api";
import ChronisLocket from "../components/ChronisLocket";

interface Props {
    onLogin: (user: PublicUser) => void;
}

export default function LoginPage({ onLogin }: Props) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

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
        <main className="auth-editorial auth-login">
            <header className="auth-header">
                <Link to="/" className="wordmark">chronis.</Link>
                <Link to="/">Back to home</Link>
            </header>
            <section className="auth-composition">
                <div className="auth-form-side">
                    <p className="editorial-kicker">YOUR PRIVATE WORLD</p>
                    <h1>Return to<br/><em>what matters.</em></h1>
                    <p className="auth-support">Your moments are waiting for you.</p>
                    <form onSubmit={handleSubmit}>
                        <label htmlFor="login-email">Email address</label>
                        <input id="login-email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
                        <label htmlFor="login-password">Password</label>
                        <div className="password-field">
                            <input id="login-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
                            <button type="button" onClick={() => setShowPassword(v => !v)}>{showPassword ? "Hide" : "Show"}</button>
                        </div>
                        {error && <p className="error-message" role="alert">{error}</p>}
                        <button className="auth-primary" disabled={loading}>{loading ? "Opening your space…" : "Enter your space →"}</button>
                    </form>
                    <p className="auth-secondary">New to Chronis? <Link to="/register">Create your account</Link></p>
                </div>
                <div className="auth-hardware auth-hardware-right">
                    <ChronisLocket variant="auth" state="registered"/>
                </div>
            </section>
        </main>
    );
}
