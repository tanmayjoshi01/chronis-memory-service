
import { useEffect, useState } from "react";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import ProtectedRoute from "./components/ProtectedRoute";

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
        <BrowserRouter>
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
                                <DashboardPage
                                    user={user}
                                    onLogout={() => setUser(null)}
                                />
                            )}
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="*"
                    element={<Navigate to="/" replace />}
                />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
