import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ChronisLocket from "../components/ChronisLocket";
import TimeRipple from "../components/TimeRipple";
import { listDevices, listEvents, listMemories, type CapturedEvent, type Memory, type PublicDevice } from "../services/api";

export default function DashboardPage() {
    const [devices, setDevices] = useState<PublicDevice[]>([]);
    const [events, setEvents] = useState<CapturedEvent[]>([]);
    const [memories, setMemories] = useState<Memory[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [question, setQuestion] = useState("");
    const [entryRipple, setEntryRipple] = useState(false);
    const entryTimer = useRef<number | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;
        Promise.all([listDevices(), listMemories()]).then(async ([d, m]) => {
            if (!active) return;
            setDevices(d.devices); setMemories(m.memories);
            const gathered = await Promise.all(d.devices.map(device => listEvents(device.id).then(r => r.events).catch(() => [])));
            if (active) setEvents(gathered.flat().sort((a,b) => b.capturedAt.localeCompare(a.capturedAt)));
        }).catch(e => active && setError(e instanceof Error ? e.message : "Unable to load your observatory."))
        .finally(() => {
            if (active) {
                setLoading(false);
                setEntryRipple(true);
                entryTimer.current = window.setTimeout(() => setEntryRipple(false), 400);
            }
        });
        return () => { active = false; if (entryTimer.current) window.clearTimeout(entryTimer.current); };
    }, []);

    const device = devices[0];
    const repeated = memories.filter(m => m.memoryType === "repeated").sort((a,b) => b.lastObservedAt.localeCompare(a.lastObservedAt))[0];
    const latestEvent = events[0];
    const today = new Date().toLocaleDateString([], {weekday:"long", month:"long", day:"numeric"});
    function submitRecall(e: React.FormEvent) {
        e.preventDefault();
        if (question.trim()) navigate("/recall", {state:{question}});
    }

    return (
        <section className="observatory">
            <header className="observatory-heading">
                <div><p className="editorial-kicker">{today}</p><h1>Here.<br/><em>Now.</em></h1><p>Your life, on your terms.</p></div>
                {device && <button type="button" className="text-action" onClick={() => navigate("/devices")}>Manage locket <span>→</span></button>}
            </header>
            {loading && <p className="workspace-loading">Opening your observatory…</p>}
            {error && <p className="error-message" role="alert">{error}</p>}
            <div className="observatory-center">
                <article className="context-note context-left">
                    <p className="editorial-kicker">LATEST MOMENT</p>
                    {latestEvent ? <>
                        <strong>{latestEvent.payload}</strong>
                        <time>{new Date(latestEvent.capturedAt).toLocaleString()}</time>
                        <button type="button" onClick={() => navigate("/memories")}>View original event →</button>
                    </> : <><strong>No captured moment yet</strong><p>Capture a moment when the privacy switch permits it.</p></>}
                </article>
                <div className="locket-observatory">
                    <div className="time-rings"/>
                    <TimeRipple active={entryRipple}/>
                    <ChronisLocket variant="observatory" state={!device ? "unregistered" : device.switchState ? "permitted" : "disabled"} />
                </div>
                <article className="context-note context-right">
                    <p className="editorial-kicker">RECURRING MEMORY</p>
                    {repeated ? <>
                        <strong>{repeated.content}</strong>
                        <time>Observed {new Date(repeated.lastObservedAt).toLocaleDateString()}</time>
                        <button type="button" onClick={() => navigate("/memories")}>Open memory detail →</button>
                    </> : <><strong>No recurring memory yet</strong><p>Repeated observations appear here when the backend forms them.</p></>}
                </article>
            </div>
            <div className="observatory-controls">
                <div className="privacy-line">
                    <span className={`privacy-orb ${device?.switchState ? "active" : ""}`}/>
                    <div><small>PRIVACY SWITCH</small><strong>{device ? (device.switchState ? "Capture permitted" : "Capture disabled") : "No locket connected"}</strong></div>
                </div>
                {device ? <div className="control-actions">
                    <button type="button" onClick={() => navigate("/devices")}>Physical switch</button>
                    <button type="button" className="primary-action" onClick={() => navigate("/capture")}>Capture a moment</button>
                </div> : <button type="button" className="primary-action" onClick={() => navigate("/devices")}>Connect your first locket</button>}
            </div>
            <form className="observatory-recall" onSubmit={submitRecall}>
                <label htmlFor="observatory-question">What would you like to remember?</label>
                <div><input id="observatory-question" value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask about a moment, decision or commitment"/><button type="submit" aria-label="Search memories">→</button></div>
            </form>
        </section>
    );
}
