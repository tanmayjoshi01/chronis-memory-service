import { useEffect, useRef, useState } from "react";
import { useAppContext } from "../components/AppContext";
import EmptyState from "../components/EmptyState";
import { downloadExport, erasePrivacyData, getCsrfToken, getExport, listDevices, listExports, listPrivacyAudit,
    requestExport, type ErasureResponse, type ExportJob, type PrivacyAuditEntry, type PublicDevice } from "../services/api";

export default function PrivacyPage() {
    const [jobs,setJobs]=useState<ExportJob[]>([]);
    const [audit,setAudit]=useState<PrivacyAuditEntry[]>([]);
    const [devices,setDevices]=useState<PublicDevice[]>([]);
    const [confirmOpen,setConfirmOpen]=useState(false);
    const [confirmation,setConfirmation]=useState("");
    const [erasure,setErasure]=useState<ErasureResponse|null>(null);
    const [error,setError]=useState("");
    const [exportLoading,setExportLoading]=useState(false);
    const polling=useRef(new Set<string>());
    const pollingActive=useRef(true);
    const app=useAppContext();

    async function refresh(){
        try{const [e,a,d]=await Promise.all([listExports(),listPrivacyAudit(),listDevices()]);setJobs(e.jobs);setAudit(a.entries);setDevices(d.devices);}
        catch(e){setError(e instanceof Error?e.message:"Unable to load privacy data.");}
    }
    useEffect(()=>{pollingActive.current=true;void refresh();return()=>{pollingActive.current=false;polling.current.clear();};},[]);
    useEffect(()=>{
        if(!confirmOpen)return;
        function escape(e:KeyboardEvent){if(e.key==="Escape"){setConfirmOpen(false);setConfirmation("");}}
        window.addEventListener("keydown",escape);return()=>window.removeEventListener("keydown",escape);
    },[confirmOpen]);
    async function poll(job:ExportJob){
        if(polling.current.has(job.id))return;
        polling.current.add(job.id);
        let current=job;
        try{
            while(current.status==="pending"||current.status==="processing"){
                await new Promise(resolve=>setTimeout(resolve,800));
                if(!pollingActive.current)break;
                current=(await getExport(job.id)).job;
                setJobs(items=>items.map(item=>item.id===current.id?current:item));
            }
        }catch(e){setError(e instanceof Error?e.message:"Unable to poll export.");}
        finally{polling.current.delete(job.id);}
    }
    async function createExport(){
        if(exportLoading)return;
        setExportLoading(true);setError("");
        try{const {job}=await requestExport(await getCsrfToken());setJobs(items=>[job,...items]);await poll(job);}
        catch(e){setError(e instanceof Error?e.message:"Export request failed.");}
        finally{setExportLoading(false);}
    }
    async function download(job:ExportJob){
        try{const blob=await downloadExport(job.id);const url=URL.createObjectURL(blob);const anchor=document.createElement("a");anchor.href=url;anchor.download=`chronis-export-${job.id}.json`;anchor.click();URL.revokeObjectURL(url);}
        catch(e){setError(e instanceof Error?e.message:"Download failed.");}
    }
    async function erase(){
        if(confirmation!== "ERASE CAPTURED DATA")return;
        setError("");
        try{
            const result=await erasePrivacyData(confirmation,await getCsrfToken());
            setErasure(result);setConfirmOpen(false);setConfirmation("");app.clearDeviceCredentials();setJobs([]);setAudit([]);setDevices([]);
            await refresh();
        }catch(e){setError(e instanceof Error?e.message:"Erasure failed.");}
    }

    return (
        <section className="privacy-workspace">
            <header className="workspace-title"><p className="editorial-kicker">PERSONAL DATA OWNERSHIP</p><h1>Your data. Your choice.</h1></header>
            {error&&<p className="error-message" role="alert">{error}</p>}
            <div className="privacy-sections">
                <section className="privacy-section"><p className="editorial-kicker">CAPTURE PERMISSIONS</p><h2>Active lockets</h2>
                    {devices.length===0?<EmptyState kind="device" title="No registered devices" message="Pair a locket to manage capture permissions." action="Open device pairing" onAction={()=>window.location.href="/devices"} />:devices.map(d=><div className="permission-row" key={d.id}><div><strong>{d.deviceIdentifier}</strong><small>{d.switchState?"Capture permitted":"Capture disabled"}</small></div><span className={`privacy-state ${d.switchState?"on":"off"}`}>{d.switchState?"ON":"OFF"}</span></div>)}
                </section>
                <section className="privacy-section"><p className="editorial-kicker">TAKE YOUR MEMORIES WITH YOU</p><h2>Portable export</h2>
                    <button type="button" className="secondary-action" onClick={()=>void createExport()} disabled={exportLoading}>{exportLoading?"Requesting…":"Request export"}</button>
                    <div className="export-list">{jobs.length===0?<EmptyState kind="exports" title="No export history" message="Request an export to create a portable JSON snapshot."/>:jobs.map(job=><article key={job.id}><div><strong>{job.status}</strong><small>Requested {new Date(job.requestedAt).toLocaleString()}</small>{job.completedAt&&<small>Completed {new Date(job.completedAt).toLocaleString()}</small>}</div>{job.status==="completed"&&<button type="button" onClick={()=>void download(job)}>Download JSON</button>}</article>)}</div>
                </section>
                <section className="privacy-section"><p className="editorial-kicker">PRIVACY ACTIVITY</p><h2>Content-free activity</h2>
                    {audit.length===0?<p className="empty-annotation">No privacy activity is recorded.</p>:audit.map((entry,index)=><div className="audit-row" key={index}><div><strong>{entry.action.replaceAll("_"," ")}</strong><small>{new Date(entry.occurredAt).toLocaleString()}</small></div><div><span>{entry.result}</span><small>{Object.entries(entry.counts).map(([k,v])=>`${k}: ${v}`).join(" · ")}</small></div></div>)}
                </section>
                <section className="privacy-section privacy-destructive"><p className="editorial-kicker">ERASE CAPTURED DATA</p><h2>This is not account deletion.</h2>
                    <p>Erasure removes captured data, memories, devices and export artifacts. Your login account and permitted content-free audit records remain.</p>
                    <button type="button" className="destructive-action" onClick={()=>setConfirmOpen(true)}>Erase captured data</button>
                    {erasure&&<div className="erasure-result"><strong>Erasure completed</strong><p>{Object.entries(erasure.counts).map(([k,v])=>`${k}: ${v}`).join(" · ")}</p></div>}
                </section>
            </div>
            {confirmOpen&&<div className="confirm-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setConfirmOpen(false);setConfirmation("");}}}>
                <div className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="erase-title">
                    <p className="editorial-kicker">DESTRUCTIVE ACTION</p><h2 id="erase-title">Erase captured data?</h2>
                    <p>Type <strong>ERASE CAPTURED DATA</strong> to confirm.</p>
                    <label htmlFor="erase-confirmation">Confirmation</label><input id="erase-confirmation" value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoFocus/>
                    <div className="confirm-actions"><button type="button" onClick={()=>{setConfirmOpen(false);setConfirmation("");}}>Cancel</button><button type="button" className="destructive-action" disabled={confirmation!== "ERASE CAPTURED DATA"} onClick={()=>void erase()}>Erase captured data</button></div>
                </div>
            </div>}
        </section>
    );
}
