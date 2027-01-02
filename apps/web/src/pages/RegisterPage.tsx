
import { useState } from "react";
import { Link } from "react-router-dom";
import { register, getCsrfToken, type PublicUser } from "../services/api";
import ChronisLocket from "../components/ChronisLocket";

interface Props {
    onRegister: (user: PublicUser) => void;
}

export default function RegisterPage({ onRegister }: Props) {
    const [displayName, setDisplayName] = useState("");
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
        <main className="auth-editorial auth-register">
            <header className="auth-header">
                <Link to="/" className="wordmark">chronis.</Link>
                <Link to="/">Back to home</Link>
            </header>
            <section className="auth-composition auth-composition-reversed">
                <div className="auth-hardware auth-hardware-left">
                    <ChronisLocket variant="auth" state="unregistered"/>
                </div>
                <div className="auth-form-side">
                    <p className="editorial-kicker">BEGIN YOUR JOURNEY</p>
                    <h1>Make room<br/><em>for memories.</em></h1>
                    <p className="auth-support">A personal space. Entirely yours.</p>
                    <form onSubmit={handleSubmit}>
                        <label htmlFor="register-name">Display name</label>
                        <input id="register-name" value={displayName} onChange={e => setDisplayName(e.target.value)} minLength={2} maxLength={100} />
                        <label htmlFor="register-email">Email address</label>
                        <input id="register-email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
                        <label htmlFor="register-password">Password</label>
                        <div className="password-field">
                            <input id="register-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} minLength={12} maxLength={128} autoComplete="new-password" required />
                            <button type="button" onClick={() => setShowPassword(v => !v)}>{showPassword ? "Hide" : "Show"}</button>
                        </div>
                        {error && <p className="error-message" role="alert">{error}</p>}
                        <button className="auth-primary" disabled={loading}>{loading ? "Creating your space…" : "Create my space →"}</button>
                    </form>
                    <p className="auth-secondary">Already have an account? <Link to="/login">Sign in</Link></p>
                </div>
            </section>
        </main>
    );
}
