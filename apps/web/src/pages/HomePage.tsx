import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ChronisLocket from "../components/ChronisLocket";
import { checkBackendHealth, type HealthResponse } from "../services/api";

export default function HomePage() {
    const [, setHealth] = useState<HealthResponse | null>(null);
    useEffect(() => { let active = true; checkBackendHealth().then(r => active && setHealth(r)).catch(() => undefined); return () => { active = false; }; }, []);
    return (
        <main className="landing-page">
            <header className="landing-header">
                <Link to="/" className="wordmark">chronis.</Link>
                <nav><Link to="/login">Sign in</Link><Link className="landing-primary" to="/register">Get started</Link></nav>
            </header>
            <section className="landing-hero">
                <div className="landing-copy">
                    <p className="editorial-kicker reveal-one">THE ART OF REMEMBERING</p>
                </div>
                <div className="landing-hardware">
                    <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
                    <ChronisLocket variant="hero" state="registered"/>
                </div>
                <div className="landing-title reveal-two">
                    <h1>Time moves.<br/><em>Memories remain.</em></h1>
                    <p>Life, remembered on your terms.</p>
                    <Link className="landing-action" to="/register">Experience Chronis <span>→</span></Link>
                </div>
            </section>
            <section className="landing-notes" aria-label="Chronis features">
                <div><span>01</span><p>Capture meaningful moments.</p></div>
                <div><span>02</span><p>Remember decisions and commitments.</p></div>
                <div><span>03</span><p>Recall with original evidence.</p></div>
                <div><span>04</span><p>Control your personal data.</p></div>
            </section>
        </main>
    );
}
