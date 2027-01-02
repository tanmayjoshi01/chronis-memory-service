export type EmptyIllustration = "device" | "events" | "memories" | "recurring" | "recall" | "exports";

export default function EmptyState({ kind, title, message, action, onAction }: {
    kind: EmptyIllustration;
    title: string;
    message: string;
    action?: string;
    onAction?: () => void;
}) {
    return (
        <div className="empty-state-illustrated">
            <svg viewBox="0 0 180 150" role="img" aria-label={title}>
                <circle cx="90" cy="78" r="48" fill="#151219" stroke="#393341"/>
                <circle cx="90" cy="78" r="39" fill="none" stroke="#66527E" opacity=".7"/>
                {kind === "device" && <><path d="M78 74V66c0-7 5-12 12-12s12 5 12 12v8" fill="none" stroke="#C4BFCE" strokeWidth="4"/><rect x="69" y="74" width="42" height="32" rx="5" fill="#201C28" stroke="#C4BFCE"/></>}
                {kind === "events" && <path d="M61 86h12l8-24 14 42 10-18h14" fill="none" stroke="#B8A5D5" strokeWidth="3"/>}
                {(kind === "memories" || kind === "recurring") && <><circle cx="90" cy="78" r="12" fill="#B8A5D5" opacity=".55"/><path d="M90 66V90M78 78H102" stroke="#C4BFCE" strokeWidth="2"/></>}
                {kind === "recall" && <><circle cx="82" cy="74" r="18" fill="none" stroke="#B8A5D5" strokeWidth="3"/><path d="M94 86l24 24" stroke="#B8A5D5" strokeWidth="3"/></>}
                {kind === "exports" && <><path d="M90 54v39M74 78l16 16 16-16" fill="none" stroke="#B8A5D5" strokeWidth="3"/><path d="M62 102h56" stroke="#C4BFCE" strokeWidth="3"/></>}
            </svg>
            <div><h2>{title}</h2><p>{message}</p>{action && onAction && <button type="button" className="primary-action" onClick={onAction}>{action}</button>}</div>
        </div>
    );
}
