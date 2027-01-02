import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ChronisLocket from "../components/ChronisLocket";
import { useAppContext } from "../components/AppContext";
import { getCsrfToken, listDevices, registerDevice, setDeviceSwitch, reportDeviceSwitch, type PublicDevice } from "../services/api";

export default function DevicesPage() {
    const [devices, setDevices] = useState<PublicDevice[]>([]);
    const [identifier, setIdentifier] = useState("");
    const [secret, setSecret] = useState("");
    const [newSecret, setNewSecret] = useState("");
    const [error, setError] = useState("");
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const app = useAppContext();

    async function refresh() {
        try { setDevices((await listDevices()).devices); setError(""); }
        catch (e) { setError(e instanceof Error ? e.message : "Unable to load devices."); }
    }
    useEffect(() => { void refresh(); }, []);
    async function register(e: React.FormEvent) {
        e.preventDefault(); if (loading) return;
        setLoading(true); setError("");
        try {
            const result = await registerDevice({deviceIdentifier:identifier}, await getCsrfToken());
            setNewSecret(result.deviceSecret); setSecret(result.deviceSecret);
            app.setSelectedDeviceId(result.device.id); app.setDeviceSecret(result.deviceSecret);
            setIdentifier(""); setStep(3); await refresh();
        } catch (e) { setError(e instanceof Error ? e.message : "Registration failed."); }
        finally { setLoading(false); }
    }
    async function ownerSwitch(device: PublicDevice, state: boolean) {
        setError("");
        try { await setDeviceSwitch(device.id, state, await getCsrfToken()); await refresh(); }
        catch (e) { setError(e instanceof Error ? e.message : "Switch update failed."); }
    }
    async function report(device: PublicDevice, state: boolean) {
        if (!secret) { setError("Enter the device credential to report a switch state."); return; }
        setError("");
        try { await reportDeviceSwitch(device.id, secret, state, new Date().toISOString()); app.setSelectedDeviceId(device.id); app.setDeviceSecret(secret); await refresh(); }
        catch (e) { setError(e instanceof Error ? e.message : "Switch report failed."); }
    }

    return (
        <section className="device-workspace">
            <header className="workspace-title"><p className="editorial-kicker">LOCKET MANAGEMENT</p><h1>Pair your companion.</h1></header>
            {error && <p className="error-message" role="alert">{error}</p>}
            <div className="pairing-layout">
                <div className="pairing-visual"><ChronisLocket variant="compact" state={devices[0]?.switchState ? "permitted" : "unregistered"} /></div>
                <div className="pairing-flow">
                    <div className="step-track"><span className={step >= 1 ? "active" : ""}>1</span><i/><span className={step >= 2 ? "active" : ""}>2</span><i/><span className={step >= 3 ? "active" : ""}>3</span></div>
                    {step === 1 && <form onSubmit={e => {e.preventDefault(); setStep(2);}}>
                        <p className="editorial-kicker">STEP 1 · IDENTIFY</p><h2>What is this locket called?</h2>
                        <label htmlFor="device-name">Locket identifier</label><input id="device-name" value={identifier} onChange={e => setIdentifier(e.target.value)} minLength={3} maxLength={128} placeholder="my-chronis-locket" required />
                        <button className="primary-action" disabled={!identifier.trim()}>Continue</button>
                    </form>}
                    {step === 2 && <form onSubmit={register}>
                        <p className="editorial-kicker">STEP 2 · REGISTER</p><h2>Register with your account</h2>
                        <p>This creates a device identifier and a one-time simulator credential.</p>
                        <div className="button-row"><button type="button" className="text-action" onClick={() => setStep(1)}>Back</button><button className="primary-action" disabled={loading}>{loading ? "Registering…" : "Register locket"}</button></div>
                    </form>}
                    {step === 3 && <div>
                        <p className="editorial-kicker">STEP 3 · CREDENTIAL</p><h2>Save this once.</h2>
                        {newSecret && <><code className="secret-value">{newSecret}</code><button type="button" className="secondary-action" onClick={() => void navigator.clipboard.writeText(newSecret)}>Copy credential</button><p className="credential-warning">Copy this credential now. It cannot be retrieved later.</p></>}
                        <button className="primary-action" onClick={() => navigate("/capture")}>Continue to Capture</button>
                    </div>}
                </div>
            </div>
            <div className="credential-panel">
                <label htmlFor="saved-credential">Previously saved credential</label>
                <input id="saved-credential" type="password" value={secret} onChange={e => setSecret(e.target.value)} placeholder="Paste a credential for this simulator session"/>
            </div>
            <div className="device-registry">
                {devices.map(device => <article className="device-record" key={device.id}>
                    <ChronisLocket variant="compact" state={device.switchState ? "permitted" : "disabled"} />
                    <div className="device-record-info"><p className="editorial-kicker">REGISTERED LOCKET</p><h2>{device.deviceIdentifier}</h2>
                        <span className={`privacy-state ${device.switchState ? "on" : "off"}`}>{device.switchState ? "Capture permitted" : "Capture disabled"}</span>
                        <small>Switch reported {new Date(device.switchUpdatedAt).toLocaleString()}</small>
                    </div>
                    <div className="device-actions">
                        <button type="button" onClick={() => void ownerSwitch(device,true)}>Remote ON</button>
                        <button type="button" onClick={() => void ownerSwitch(device,false)}>Remote OFF</button>
                        <button type="button" className="text-action" onClick={() => void report(device,true)}>Report ON</button>
                        <button type="button" className="text-action" onClick={() => void report(device,false)}>Report OFF</button>
                    </div>
                </article>)}
                {devices.length === 0 && <p className="empty-annotation">No locket is registered yet.</p>}
            </div>
        </section>
    );
}
