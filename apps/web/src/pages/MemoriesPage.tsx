import { useEffect, useState } from "react";
import { getMemory, listDevices, listEvents, listMemories, type CapturedEvent, type Memory } from "../services/api";
import EmptyState from "../components/EmptyState";
import { useNavigate } from "react-router-dom";

export default function MemoriesPage() {
    const navigate=useNavigate();
    const [memories,setMemories]=useState<Memory[]>([]);
    const [events,setEvents]=useState<CapturedEvent[]>([]);
    const [selected,setSelected]=useState<Memory|null>(null);
    const [search,setSearch]=useState("");
    const [filter,setFilter]=useState("all");
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState("");

    useEffect(()=>{
        let active=true;
        Promise.all([listMemories(),listDevices()]).then(async ([m,d])=>{
            if(!active)return;
            setMemories(m.memories);
            const gathered=await Promise.all(d.devices.map(x=>listEvents(x.id).then(r=>r.events).catch(()=>[])));
            if(active)setEvents(gathered.flat().sort((a,b)=>b.capturedAt.localeCompare(a.capturedAt)));
        }).catch(e=>active&&setError(e instanceof Error?e.message:"Unable to load the timeline"))
        .finally(()=>active&&setLoading(false));
        return()=>{active=false};
    },[]);
    async function openMemory(memory:Memory){
        setError("");
        try{setSelected((await getMemory(memory.id)).memory);}
        catch(e){setError(e instanceof Error?e.message:"Unable to open memory.");}
    }
    const visibleMemories=memories.filter(m=>{
        const typeMatch=filter==="all"||(filter==="explicit"&&m.memoryType!=="repeated")||(filter==="repeated"&&m.memoryType==="repeated");
        return typeMatch&&m.content.toLowerCase().includes(search.toLowerCase());
    });
    const visibleEvents=events.filter(()=>filter==="all"||filter==="events");
    const groups=new Map<string,CapturedEvent[]>();
    visibleEvents.filter(e=>e.payload.toLowerCase().includes(search.toLowerCase())).forEach(e=>{
        const key=new Date(e.capturedAt).toLocaleDateString([], {month:"long",day:"numeric",year:"numeric"});
        groups.set(key,[...(groups.get(key)??[]),e]);
    });

    return (
        <section className="timeline-workspace">
            <header className="workspace-title"><p className="editorial-kicker">PERSONAL MEMORY ARCHIVE</p><h1>Moments in time.</h1></header>
            <div className="timeline-toolbar">
                <label htmlFor="timeline-search">Search<input id="timeline-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search moments and memories"/></label>
                <div className="timeline-filters" aria-label="Archive filters">
                    {[["all","Everything"],["events","Captured moments"],["explicit","Explicit memories"],["repeated","Repeated memories"]].map(([value,label])=>
                        <button type="button" className={filter===value?"active":""} key={value} onClick={()=>setFilter(value)}>{label}</button>)}
                </div>
            </div>
            {loading&&<p className="workspace-loading">Gathering your moments…</p>}
            {error&&<p className="error-message" role="alert">{error}</p>}
            {!loading&&filter!=="events"&&visibleMemories.length>0&&<section className="memory-annotations">
                {visibleMemories.map(m=><button type="button" key={m.id} onClick={()=>void openMemory(m)}>
                    <span>{m.memoryType}</span><strong>{m.content}</strong><small>First {new Date(m.firstObservedAt).toLocaleDateString()} · Last {new Date(m.lastObservedAt).toLocaleDateString()}</small>
                </button>)}
            </section>}
            <div className="timeline-layout">
                <div className="timeline-stream">
                    {[...groups.entries()].map(([date,items])=><section className="timeline-day" key={date}>
                        <h2>{date}</h2>
                        {items.map(event=><article className="timeline-entry" key={event.id}>
                            <time>{new Date(event.capturedAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</time>
                            <div><p>{event.payload}</p><small>Event · {event.eventIdentifier}</small></div>
                        </article>)}
                    </section>)}
                    {!loading&&visibleEvents.length===0&&visibleMemories.length===0&&(
                        filter==="events"
                            ? <EmptyState kind="events" title="No captured moments" message="Capture a moment while a locket is ON." action="Open Capture" onAction={()=>navigate("/capture")}/>
                            : filter==="repeated"
                                ? <EmptyState kind="recurring" title="No recurring memories" message="Repeated observations appear when the backend identifies three qualifying observations." action="Open Capture" onAction={()=>navigate("/capture")}/>
                                : filter==="explicit"
                                    ? <EmptyState kind="memories" title="No explicit memories" message="Submit a decision or commitment to create a formed memory." action="Open Capture" onAction={()=>navigate("/capture")}/>
                                    : <EmptyState kind="memories" title="The archive is quiet" message="Your captured moments and formed memories will appear here." action="Open Capture" onAction={()=>navigate("/capture")}/>
                    )}
                </div>
                {selected&&<aside className="memory-detail" role="dialog" aria-label="Memory details">
                    <button type="button" className="detail-close" onClick={()=>setSelected(null)} aria-label="Close memory details">×</button>
                    <p className="editorial-kicker">{selected.memoryType} MEMORY</p><h2>{selected.content}</h2>
                    <small>First observed {new Date(selected.firstObservedAt).toLocaleString()}</small><br/><small>Last observed {new Date(selected.lastObservedAt).toLocaleString()}</small>
                    <h3>Original sources</h3>
                    {(selected.citations??[]).map((source,index)=><article className="source-entry" key={source.eventId}>
                        <span>{index+1}</span><div><time>{new Date(source.capturedAt).toLocaleString()}</time><p>{source.excerpt}</p><small>{source.eventIdentifier}</small></div>
                    </article>)}
                </aside>}
            </div>
        </section>
    );
}
