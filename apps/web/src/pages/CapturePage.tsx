import { useEffect, useRef, useState } from "react";
import ChronisLocket from "../components/ChronisLocket";
import EmptyState from "../components/EmptyState";
import TimeRipple from "../components/TimeRipple";
import { useAppContext } from "../components/AppContext";
import { ingestEvents, listDevices, reportDeviceSwitch, type IngestionEvent, type PublicDevice } from "../services/api";

export default function CapturePage() {
    const [devices, setDevices] = useState<PublicDevice[]>([]);
    const [payload, setPayload] = useState("");
    const [advanced, setAdvanced] = useState(false);
    const [demos, setDemos] = useState(false);
    const [eventIdentifier, setEventIdentifier] = useState("");
    const [sequence, setSequence] = useState(1);
    const [capturedAt, setCapturedAt] = useState("");
    const [batch, setBatch] = useState<IngestionEvent[]>([]);
    const [previous, setPrevious] = useState<IngestionEvent[] | null>(null);
    const [feedback, setFeedback] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [ripple, setRipple] = useState(false);
    const rippleTimer = useRef<number | null>(null);
    const sequenceCounter = useRef(1_000_000_000);
    const app = useAppContext();

    useEffect(() => {
        let active=true;
        listDevices().then(r => active && setDevices(r.devices)).catch(e => active && setError(e instanceof Error ? e.message : "Unable to load devices."));
        return()=>{active=false;if(rippleTimer.current)window.clearTimeout(rippleTimer.current)};
    }, []);
    const selected = devices.find(d => d.id === app.selectedDeviceId) ?? devices[0];
    useEffect(() => {
        if (selected) app.setSelectedDeviceId(selected.id);
    }, [selected?.id]);

    function event(text: string, timestamp = new Date().toISOString(), id = `evt-${crypto.randomUUID()}`): IngestionEvent {
        sequenceCounter.current += 1;
        return {
            eventIdentifier: id,
            sequenceNumber: sequenceCounter.current,
            capturedAt: timestamp,
            payload: text
        };
    }
    async function submit(events: IngestionEvent[]) {
        if (!selected || !app.deviceSecret) { setError("Select a locket and enter its temporary credential."); return; }
        setLoading(true); setError(""); setFeedback("");
        setPrevious(events);
        try {
            const response = await ingestEvents(selected.id, app.deviceSecret, events);
            if (response.result.duplicates > 0) {
                setFeedback(`Identical event already recorded · accepted ${response.result.accepted} · duplicate ${response.result.duplicates} · total ${response.result.total}`);
            } else {
                setFeedback(`Moment captured · accepted ${response.result.accepted} · duplicate ${response.result.duplicates} · total ${response.result.total}`);
                setRipple(true);
                rippleTimer.current = window.setTimeout(() => setRipple(false), 400);
            }
            setBatch([]);
        } catch (e) { setError(e instanceof Error ? e.message : "Capture failed."); }
        finally { setLoading(false); }
    }
    async function normalCapture() {
        if (!payload.trim()) { setError("Enter a moment to capture."); return; }
        await submit([event(payload.trim())]); setPayload("");
    }
    async function reportSwitch(state: boolean) {
        if (!selected || !app.deviceSecret) { setError("A temporary device credential is required."); return; }
        setError(""); setFeedback("");
        try {
            await reportDeviceSwitch(selected.id, app.deviceSecret, state, new Date().toISOString());
            const current = await listDevices();
            setDevices(current.devices);
            setFeedback(state ? "Physical-style switch report: capture permitted." : "Physical-style switch report: capture disabled.");
        } catch (e) { setError(e instanceof Error ? e.message : "Switch report failed."); }
    }
    async function repeatedDemo() {
        const events: IngestionEvent[] = [0,7,14].map((offset) => {
            const date = new Date(); date.setUTCDate(date.getUTCDate()-offset);
            return event("I decided to study PostgreSQL.", date.toISOString(), `repeat-${crypto.randomUUID()}`);
        });
        await submit(events);
    }
    async function offAttempt() {
        if (selected) {
            await reportSwitch(false);
            await submit([event("This capture was attempted while OFF.")]);
        }
    }

    return (
        <section className="capture-workspace">
            <header className="workspace-title"><p className="editorial-kicker">SIMULATED WEARABLE CAPTURE</p><h1>A moment worth keeping.</h1></header>
            {feedback && <p className="success-message" role="status">{feedback}</p>}
            {error && <p className="error-message" role="alert">{error}</p>}
            {!selected && <EmptyState kind="device" title="Pair a locket to capture" message="Device capture requires a registered locket and temporary credential." action="Open device pairing" onAction={() => window.location.href="/devices"} />}
            <div className="capture-composition">
                <div className="capture-locket">
                    <TimeRipple active={ripple}/>
                    <ChronisLocket variant="compact" state={selected?.switchState ? "permitted" : "disabled"} />
                    <div className="capture-device-state">
                        <strong>{selected?.deviceIdentifier ?? "No locket selected"}</strong>
                        <span>{selected ? (selected.switchState ? "Capture permitted" : "Capture blocked") : "Unpaired"}</span>
                    </div>
                </div>
                <div className="capture-editor">
                    <div className="waveform" aria-hidden="true">{Array.from({length:38}).map((_,i)=><i key={i} style={{height:`${12+(i*13%34)}px`}} />)}</div>
                    <label htmlFor="capture-payload">Moment</label>
                    <textarea id="capture-payload" value={payload} onChange={e => setPayload(e.target.value)} placeholder="Record a moment in your own words…" disabled={!selected} />
                    <div className="physical-switch">
                        <span>Privacy switch</span>
                        <div><button type="button" className={selected?.switchState ? "selected" : ""} disabled={!selected} onClick={() => void reportSwitch(true)}>ON</button><button type="button" className={!selected?.switchState ? "selected" : ""} disabled={!selected} onClick={() => void reportSwitch(false)}>OFF</button></div>
                    </div>
                    {selected && !selected.switchState && <p className="privacy-explanation">Capture is unavailable because the backend-confirmed privacy switch is OFF.</p>}
                    <label htmlFor="capture-secret">Temporary device credential</label>
                    <input id="capture-secret" type="password" value={app.deviceSecret} onChange={e => app.setDeviceSecret(e.target.value)} placeholder="Enter the credential for this simulator session" disabled={!selected}/>
                    <button className="capture-primary" onClick={() => void normalCapture()} disabled={loading || !payload.trim() || !selected}>{loading ? "Capturing…" : "Capture moment"}</button>
                    <small className="simulated-note">Simulated wearable capture · no microphone or live hardware connection</small>
                </div>
            </div>
            <details open={advanced} onToggle={e => setAdvanced(e.currentTarget.open)} className="advanced-options">
                <summary>Advanced options</summary>
                <div className="advanced-grid">
                    <label>Event identifier<input value={eventIdentifier} onChange={e => setEventIdentifier(e.target.value)} /></label>
                    <label>Sequence number<input type="number" min={1} value={sequence} onChange={e => setSequence(Number(e.target.value))}/></label>
                    <label>Capture timestamp<input type="datetime-local" value={capturedAt} onChange={e => setCapturedAt(e.target.value)}/></label>
                    <button type="button" onClick={() => {
                        if (!payload.trim()) return;
                        const manual: IngestionEvent = {eventIdentifier:eventIdentifier || `evt-${crypto.randomUUID()}`,sequenceNumber:sequence,capturedAt:capturedAt ? new Date(capturedAt).toISOString():new Date().toISOString(),payload};
                        setBatch(items => [...items,manual]); setPayload("");
                    }}>Add to batch</button>
                    <button type="button" disabled={!batch.length} onClick={() => void submit(batch)}>Submit batch ({batch.length})</button>
                </div>
            </details>
            <details open={demos} onToggle={e => setDemos(e.currentTarget.open)} className="demonstration-tools">
                <summary>Demonstration tools</summary>
                <div className="demo-grid">
                    <button onClick={() => void submit(previous ?? [])} disabled={!previous}>Retry exact previous batch</button>
                    <button onClick={() => previous ? void submit([{...previous[0],payload:`${previous[0].payload} — conflicting copy`}]) : setError("Capture one event first.")}>Conflicting duplicate</button>
                    <button onClick={() => {const date=new Date();date.setUTCDate(date.getUTCDate()-20);void submit([event("A late-arriving PostgreSQL decision.",date.toISOString())]);}}>Late-arriving event</button>
                    <button onClick={() => void submit([event("I decided to study PostgreSQL.")])}>Explicit decision</button>
                    <button onClick={() => void submit([event("I will complete the Chronis assignment.")])}>Explicit commitment</button>
                    <button onClick={() => void repeatedDemo()}>Repeated phrase · 3 UTC days</button>
                    <button onClick={() => void offAttempt()}>Attempt capture while OFF</button>
                    <button onClick={() => void submit([event("x".repeat(17000))])}>Oversized payload</button>
                    <button onClick={() => void submit([event("Capture using explicitly entered credential.")])}>Erased/invalid credential attempt</button>
                    <button onClick={() => void reportSwitch(true)}>Timestamped ON report</button>
                    <button onClick={() => void reportSwitch(false)}>Timestamped OFF report</button>
                </div>
            </details>
        </section>
    );
}
