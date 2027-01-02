import { NavLink } from "react-router-dom";
import { getCsrfToken, logout, type PublicUser } from "../services/api";
import { useState, type ReactNode } from "react";

const icons: Record<string, ReactNode> = {
    "/dashboard": <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/></svg>,
    "/capture": <svg viewBox="0 0 24 24"><path d="M4 12h3l2-5 4 10 2-5h5"/></svg>,
    "/memories": <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>,
    "/recall": <svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l4 4"/></svg>,
    "/privacy": <svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-5"/></svg>
};

export default function AppShell({ user, onLogout, children }: {
    user: PublicUser;
    onLogout: () => void;
    children: ReactNode;
}) {
    const [loading, setLoading] = useState(false);
    async function signOut() {
        if (loading) return;
        setLoading(true);
        try { await logout(await getCsrfToken()); onLogout(); }
        catch { onLogout(); }
        finally { setLoading(false); }
    }
    return (
        <div className="app-shell">
            <header className="workspace-header">
                <NavLink to="/dashboard" className="wordmark">chronis.</NavLink>
                <div className="account-menu">
                    <NavLink to="/devices" className="device-access">Locket</NavLink>
                    <span className="avatar" aria-label={`Account for ${user.displayName || user.email}`}>
                        {(user.displayName || user.email).slice(0, 1).toUpperCase()}
                    </span>
                    <button type="button" onClick={() => void signOut()} disabled={loading} aria-label="Sign out">
                        {loading ? "..." : "Sign out"}
                    </button>
                </div>
            </header>
            <main className="workspace-main">{children}</main>
            <nav className="floating-dock" aria-label="Primary navigation">
                {[
                    ["/dashboard", "Locket"],
                    ["/capture", "Capture"],
                    ["/memories", "Timeline"],
                    ["/recall", "Recall"],
                    ["/privacy", "Privacy"]
                ].map(([path, label]) => <NavLink key={path} to={path} end={path === "/dashboard"}>
                    {icons[path]}<span>{label}</span>
                </NavLink>)}
            </nav>
        </div>
    );
}
