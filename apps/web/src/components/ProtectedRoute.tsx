
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

interface Props {
    authenticated: boolean;
    loading: boolean;
    children: ReactNode;
}

export default function ProtectedRoute({
    authenticated,
    loading,
    children
}: Props) {
    if (loading) {
        return <main className="loading-screen">Loading Chronis...</main>;
    }

    if (!authenticated) {
        return <Navigate to="/login" replace />;
    }

    return children;
}
