import { useEffect, useState } from "react";

export type LocketVariant = "hero" | "auth" | "observatory" | "compact";
export type LocketState = "unregistered" | "registered" | "permitted" | "disabled" | "loading";

export default function ChronisLocket({
    variant = "hero",
    state = "registered"
}: {
    variant?: LocketVariant;
    state?: LocketState;
}) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(timer);
    }, []);
    const permitted = state === "permitted";
    const disabled = state === "disabled";
    return (
        <div className={`locket locket-${variant} ${permitted ? "locket-permitted" : ""} ${disabled ? "locket-disabled" : ""}`}>
            <svg viewBox="0 0 520 620" role="img" aria-label={`Chronis locket, ${permitted ? "capture permitted" : disabled ? "capture disabled" : state}`}>
                <defs>
                    <radialGradient id={`face-${variant}`} cx="45%" cy="36%" r="68%">
                        <stop offset="0" stopColor="#24202c"/>
                        <stop offset=".72" stopColor="#121116"/>
                        <stop offset="1" stopColor="#09090b"/>
                    </radialGradient>
                    <linearGradient id={`metal-${variant}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#77727f"/>
                        <stop offset=".14" stopColor="#e4e1e8"/>
                        <stop offset=".34" stopColor="#756f7c"/>
                        <stop offset=".58" stopColor="#d3cfda"/>
                        <stop offset=".78" stopColor="#77717f"/>
                        <stop offset="1" stopColor="#b7b2c0"/>
                    </linearGradient>
                    <filter id={`shadow-${variant}`} x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow dx="0" dy="18" stdDeviation="18" floodColor="#000" floodOpacity=".55"/>
                    </filter>
                    <clipPath id={`glass-${variant}`}><circle cx="260" cy="300" r="176"/></clipPath>
                    <linearGradient id={`edge-${variant}`} x1="0" y1=".2" x2="1" y2=".8">
                        <stop offset="0" stopColor="#5a5661"/><stop offset=".18" stopColor="#f0edf4"/><stop offset=".38" stopColor="#827d89"/><stop offset=".68" stopColor="#d9d5df"/><stop offset="1" stopColor="#686470"/>
                    </linearGradient>
                    <linearGradient id={`shine-${variant}`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stopColor="#fff" stopOpacity="0"/><stop offset=".42" stopColor="#fff" stopOpacity=".08"/><stop offset=".5" stopColor="#fff" stopOpacity=".75"/><stop offset=".58" stopColor="#fff" stopOpacity=".06"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
                    </linearGradient>
                </defs>
                <g fill="none" stroke="#8f879b" strokeWidth="3" strokeLinecap="round">
                    {Array.from({length: 22}).map((_, i) => {
                        const left = i % 2 === 0;
                        const y = 20 + i * 7;
                        const x = left ? 245 - i * 3.2 : 275 + i * 3.2;
                        return <ellipse key={i} cx={x} cy={y} rx="13" ry="5" transform={`rotate(${left ? -38 : 38} ${x} ${y})`} fill="#1a181f" stroke="#777080" strokeWidth="2"/>;
                    })}
                    <ellipse cx="260" cy="300" rx="206" ry="206" strokeOpacity=".18"/>
                    <ellipse cx="260" cy="300" rx="226" ry="226" strokeOpacity=".08"/>
                </g>
                <g filter={`url(#shadow-${variant})`}>
                    <ellipse cx="260" cy="156" rx="28" ry="34" fill={`url(#edge-${variant})`} stroke="#ded9e5" strokeWidth="3"/>
                    <ellipse cx="260" cy="156" rx="15" ry="20" fill="#0b0b0e" stroke="#777080" strokeWidth="4"/>
                    <path d="M252 176 C252 187 268 187 268 176 L268 126 C268 116 252 116 252 126 Z" fill={`url(#metal-${variant})`} opacity=".95"/>
                    <circle cx="260" cy="300" r="206" fill={`url(#edge-${variant})`} stroke="#ddd8e5" strokeWidth="4"/>
                    <circle cx="260" cy="300" r="196" fill={`url(#metal-${variant})`} stroke="#62606a" strokeWidth="2"/>
                    <circle cx="260" cy="300" r="188" fill="#18151d" stroke="#8a8393" strokeWidth="3"/>
                    <circle cx="260" cy="300" r="177" fill={`url(#face-${variant})`} stroke="#51485c" strokeWidth="2"/>
                    <circle cx="260" cy="300" r="168" fill="none" stroke="#766b84" strokeOpacity=".38"/>
                    {permitted && <circle cx="260" cy="300" r="166" fill="none" stroke="#b8a5d5" strokeWidth="2" opacity=".42"/>}
                    <ellipse cx="220" cy="205" rx="118" ry="48" fill="#fff" opacity=".025" transform="rotate(-28 220 205)" clipPath={`url(#glass-${variant})`}/>
                    <rect className="locket-sweep" x="-210" y="120" width="110" height="360" fill={`url(#shine-${variant})`} transform="rotate(-18 260 300)" clipPath={`url(#glass-${variant})`}/>
                    {Array.from({length: 24}).map((_, i) => {
                        const angle = (i * 15 - 90) * Math.PI / 180;
                        const x1 = 260 + Math.cos(angle) * 151;
                        const y1 = 300 + Math.sin(angle) * 151;
                        const x2 = 260 + Math.cos(angle) * (i % 6 === 0 ? 136 : 145);
                        const y2 = 300 + Math.sin(angle) * (i % 6 === 0 ? 136 : 145);
                        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#aaa1b5" strokeOpacity={i % 6 === 0 ? ".75" : ".28"} strokeWidth={i % 6 === 0 ? 2 : 1}/>;
                    })}
                    <circle cx="260" cy="300" r="94" fill="#0d0c10" stroke="#3b3543" strokeWidth="1"/>
                    <g textAnchor="middle" fill="#f0edf4">
                        <text x="260" y="238" fontSize="12" letterSpacing="5" fill="#a99db7">CHRONIS</text>
                        {variant === "auth" ? (
                            <g>
                                <rect x="222" y="292" width="76" height="62" rx="8" fill="#17151c" stroke="#777080"/>
                                <path d="M238 292 V278 C238 248 282 248 282 278 V292" fill="none" stroke="#c4bfce" strokeWidth="7"/>
                                <circle cx="260" cy="322" r="5" fill="#b8a5d5"/>
                            </g>
                        ) : (
                            <>
                                <text x="260" y="304" fontSize="42" fontFamily="Georgia, serif" letterSpacing="-2">
                                    {now.toLocaleTimeString([], {hour: "2-digit", minute: "2-digit", hour12: false})}
                                </text>
                                <text x="260" y="334" fontSize="12" letterSpacing="3" fill="#c4bfce">
                                    {now.toLocaleDateString([], {month: "short", day: "2-digit"}).toUpperCase()}
                                </text>
                            </>
                        )}
                    </g>
                    <rect x="440" y="286" width="34" height="54" rx="17" fill="#686470" stroke="#c9c4d1" strokeWidth="2"/>
                    <rect x="447" y="294" width="20" height="38" rx="10" fill="#a8a3af"/>
                    <line x1="457" y1="300" x2="457" y2="326" stroke="#eeeaf3" strokeWidth="2"/>
                    <circle cx="260" cy="432" r="5" fill={permitted ? "#b8a5d5" : disabled ? "#817a8d" : "#c4bfce"} />
                    <text x="260" y="452" textAnchor="middle" fontSize="9" letterSpacing="2" fill="#817a8d">
                        {permitted ? "CAPTURE" : disabled ? "PRIVATE" : "LOCKET"}
                    </text>
                </g>
            </svg>
        </div>
    );
}
