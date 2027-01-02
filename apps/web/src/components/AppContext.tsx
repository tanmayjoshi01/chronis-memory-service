import { createContext, useContext, useState, type ReactNode } from "react";

type AppContextValue = {
    selectedDeviceId: string;
    setSelectedDeviceId: (id: string) => void;
    deviceSecret: string;
    setDeviceSecret: (secret: string) => void;
    clearDeviceCredentials: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
    const [selectedDeviceId, setSelectedDeviceId] = useState("");
    const [deviceSecret, setDeviceSecret] = useState("");
    return <AppContext.Provider value={{
        selectedDeviceId,
        setSelectedDeviceId,
        deviceSecret,
        setDeviceSecret,
        clearDeviceCredentials: () => { setSelectedDeviceId(""); setDeviceSecret(""); }
    }}>{children}</AppContext.Provider>;
}

export function useAppContext() {
    const value = useContext(AppContext);
    if (!value) throw new Error("AppContext provider is missing.");
    return value;
}
