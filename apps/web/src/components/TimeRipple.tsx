export default function TimeRipple({ active = false }: { active?: boolean }) {
    if (!active) return null;
    return <span className="time-ripple" aria-hidden="true"><i/><i/><i/></span>;
}
