import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getCsrfToken, recall, type RecallResponse } from "../services/api";
import EmptyState from "../components/EmptyState";

export default function RecallPage() {
    const location=useLocation();
    const navigate=useNavigate();
    const [question,setQuestion]=useState((location.state as {question?:string}|null)?.question ?? "");
    const [response,setResponse]=useState<RecallResponse|null>(null);
    const [loading,setLoading]=useState(false);
    const [error,setError]=useState("");

    async function ask(value=question){
        if(!value.trim()||loading)return;
        setLoading(true);setError("");setResponse(null);
        try{setResponse(await recall(value,await getCsrfToken()));}
        catch(e){setError(e instanceof Error?e.message:"Recall failed.");}
        finally{setLoading(false);}
    }
    useEffect(()=>{
        const incoming=(location.state as {question?:string}|null)?.question;
        if(incoming){setQuestion(incoming);void ask(incoming);}
    },[]);
    return (
        <section className="recall-workspace">
            <header className="workspace-title recall-heading"><p className="editorial-kicker">PRIVATE RECALL</p><h1>Look back.</h1><p>Find clarity in your recorded moments.</p></header>
            <form className="recall-search" onSubmit={e=>{e.preventDefault();void ask();}}>
                <label htmlFor="recall-question">Ask your memory space</label>
                <div><input id="recall-question" value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What would you like to remember?" required/><button type="submit" disabled={loading} aria-label="Submit recall question">→</button></div>
            </form>
            <div className="suggested-questions">
                {["What did I decide about PostgreSQL?","What did I commit to completing?","What have I mentioned repeatedly?"].map(q=><button type="button" key={q} onClick={()=>{setQuestion(q);void ask(q);}}>{q}</button>)}
            </div>
            {loading&&<p className="workspace-loading">Searching recorded evidence…</p>}
            {error&&<p className="error-message" role="alert">{error}</p>}
            {response&&<div className="recall-result">
                {response.found?<article className="recall-answer"><p className="editorial-kicker">ANSWER</p><p>{response.answer}</p></article>:<div className="recall-empty"><EmptyState kind="recall" title="No recorded evidence" message="There is not enough recorded evidence to support this question."/></div>}
                {response.citations.length>0&&<div className="recall-citations"><p className="editorial-kicker">ORIGINAL SOURCES</p>{response.citations.map((citation,index)=><button type="button" key={citation.eventId} onClick={()=>navigate("/memories")} className="source-citation">
                    <span>{index+1}</span><div><time>{new Date(citation.capturedAt).toLocaleString()}</time><p>{citation.excerpt}</p><small>{citation.eventIdentifier}</small></div>
                </button>)}</div>}
            </div>}
        </section>
    );
}
