
import { useEffect, useState } from "react";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    useLocation,
    useNavigate
} from "react-router-dom";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import DevicesPage from "./pages/DevicesPage";
import CapturePage from "./pages/CapturePage";
import MemoriesPage from "./pages/MemoriesPage";
import RecallPage from "./pages/RecallPage";
import PrivacyPage from "./pages/PrivacyPage";
import AppShell from "./components/AppShell";
import ProtectedRoute from "./components/ProtectedRoute";
import { AppProvider } from "./components/AppContext";

import {
    getCurrentUser,
    type PublicUser
} from "./services/api";

import "./App.css";

function App() {
    const [user, setUser] = useState<PublicUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        getCurrentUser()
            .then(result => {
                if (active) setUser(result.user);
            })
            .catch(() => {
                if (active) setUser(null);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    return (
        <AppProvider>
        <BrowserRouter>
            <RouteExperience>
            <Routes>
                <Route path="/" element={<HomePage />} />

                <Route
                    path="/login"
                    element={
                        user
                            ? <Navigate to="/dashboard" replace />
                            : <LoginPage onLogin={setUser} />
                    }
                />

                <Route
                    path="/register"
                    element={
                        user
                            ? <Navigate to="/dashboard" replace />
                            : <RegisterPage
                                onRegister={() => {
                                    window.location.href = "/login";
                                }}
                            />
                    }
                />

                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute
                            authenticated={!!user}
                            loading={loading}
                        >
                            {user && (
                                <AppShell user={user} onLogout={() => setUser(null)}><DashboardPage /></AppShell>
                            )}
                        </ProtectedRoute>
                    }
                />
                {[
                    ["/devices", DevicesPage],
                    ["/capture", CapturePage],
                    ["/memories", MemoriesPage],
                    ["/recall", RecallPage],
                    ["/privacy", PrivacyPage]
                ].map(([path, Page]) => (
                    <Route key={String(path)} path={String(path)} element={
                        <ProtectedRoute authenticated={!!user} loading={loading}>
                            {user && <AppShell user={user} onLogout={() => setUser(null)}>
                                {(() => { const Component = Page as React.ComponentType; return <Component />; })()}
                            </AppShell>}
                        </ProtectedRoute>
                    } />
                ))}

                <Route
                    path="*"
                    element={<Navigate to="/" replace />}
                />
            </Routes>
            </RouteExperience>
        </BrowserRouter>
        </AppProvider>
    );
}

function RouteExperience({children}:{children:React.ReactNode}) {
    const location = useLocation();
    const navigate = useNavigate();
    useEffect(() => {
        const handleClick = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const target = event.target instanceof Element ? event.target.closest("a") : null;
            if (!target) return;
            const href = target.getAttribute("href");
            if (!href || !href.startsWith("/") || target.getAttribute("download")) return;
            event.preventDefault();
            const changeRoute = () => navigate(href);
            const doc = document as Document & { startViewTransition?: (callback: () => void) => { finished: Promise<void> } };
            if (doc.startViewTransition) doc.startViewTransition(changeRoute);
            else changeRoute();
        };
        document.addEventListener("click", handleClick);
        return () => document.removeEventListener("click", handleClick);
    }, [navigate]);
    return <div className={`route-experience route-${location.pathname === "/" ? "landing" : location.pathname.slice(1).split("/")[0]}`} key={location.pathname}>
        {children}
    </div>;
}

export default App;
