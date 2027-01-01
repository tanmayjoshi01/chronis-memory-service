
import { useState } from "react";
import { getCsrfToken, logout, type PublicUser } from "../services/api";

interface Props {
    user: PublicUser;
    onLogout: () => void;
}

export default function DashboardPage({ user, onLogout }: Props) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleLogout() {
        setLoading(true);
        setError("");

        try {
            const csrf = await getCsrfToken();
            await logout(csrf);
            onLogout();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Logout failed."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="dashboard">
            <header className="dashboard-header">
                <LinkBrand />
                <button
                    className="secondary-button"
                    disabled={loading}
                    onClick={handleLogout}
                >
                    {loading ? "Signing out..." : "Sign out"}
                </button>
            </header>

            <section className="dashboard-content">
                <p className="eyebrow">YOUR PRIVATE SPACE</p>
                <h1>Welcome, {user.displayName || "there"}.</h1>

                <p className="muted">
                    Your Chronis account is active.
                </p>

                <div className="profile-card">
                    <h3>Account information</h3>
                    <p><strong>Name:</strong> {user.displayName || "Not provided"}</p>
                    <p><strong>Email:</strong> {user.email}</p>
                    <p><strong>Account ID:</strong> {user.id}</p>
                </div>

                <div className="empty-state">
                    <h2>Your memory space</h2>
                    <p>
                        Your private workspace is ready.
                        Memory management will appear here.
                    </p>
                </div>

                {error && <p className="error-message">{error}</p>}
            </section>
        </main>
    );
}

function LinkBrand() {
    return <a href="/" className="brand">chronis.</a>;
}
