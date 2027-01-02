const WEEKDAYS = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday"
] as const;

export type TemporalResolution = {
    source: string;
    resolved: string;
};

function formatUtc(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function weekdayIndex(name: string): number {
    const index = WEEKDAYS.indexOf(name as typeof WEEKDAYS[number]);
    return index >= 0 ? index : -1;
}

export function resolveEventRelativeTime(
    text: string,
    capturedAt: Date
): TemporalResolution[] {
    const resolutions: TemporalResolution[] = [];
    const sourceDate = new Date(Date.UTC(
        capturedAt.getUTCFullYear(),
        capturedAt.getUTCMonth(),
        capturedAt.getUTCDate()
    ));

    const collect = (source: string, resolved: string) => resolutions.push({ source, resolved });
    const yesterday = new Date(sourceDate);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const tomorrow = new Date(sourceDate);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    for (const match of text.matchAll(/\btoday\b/giu)) collect(match[0], formatUtc(sourceDate));
    for (const match of text.matchAll(/\byesterday\b/giu)) collect(match[0], formatUtc(yesterday));
    for (const match of text.matchAll(/\btomorrow\b/giu)) collect(match[0], formatUtc(tomorrow));
    for (const match of text.matchAll(/\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/giu)) {
        const target = weekdayIndex(match[1]!);
        let difference = sourceDate.getUTCDay() - target;
        if (difference <= 0) difference += 7;
        const date = new Date(sourceDate);
        date.setUTCDate(date.getUTCDate() - difference);
        collect(match[0], formatUtc(date));
    }
    for (const match of text.matchAll(/\bnext\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/giu)) {
        const target = weekdayIndex(match[1]!);
        let difference = target - sourceDate.getUTCDay();
        if (difference <= 0) difference += 7;
        const date = new Date(sourceDate);
        date.setUTCDate(date.getUTCDate() + difference);
        collect(match[0], formatUtc(date));
    }
    return resolutions;
}

export function resolveEventRelativeText(text: string, capturedAt: Date): string {
    let resolved = text;
    const sourceDate = new Date(Date.UTC(
        capturedAt.getUTCFullYear(),
        capturedAt.getUTCMonth(),
        capturedAt.getUTCDate()
    ));
    resolved = resolved.replace(/\btoday\b/giu, formatUtc(sourceDate));
    resolved = resolved.replace(/\byesterday\b/giu, (() => {
        const date = new Date(sourceDate);
        date.setUTCDate(date.getUTCDate() - 1);
        return formatUtc(date);
    })());
    resolved = resolved.replace(/\btomorrow\b/giu, (() => {
        const date = new Date(sourceDate);
        date.setUTCDate(date.getUTCDate() + 1);
        return formatUtc(date);
    })());
    resolved = resolved.replace(/\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/giu,
        (_expression, weekday: string) => {
            const target = weekdayIndex(weekday.toLowerCase());
            let difference = sourceDate.getUTCDay() - target;
            if (difference <= 0) difference += 7;
            const date = new Date(sourceDate);
            date.setUTCDate(date.getUTCDate() - difference);
            return `last ${weekday} (${formatUtc(date)})`;
        });
    resolved = resolved.replace(/\bnext\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/giu,
        (_expression, weekday: string) => {
            const target = weekdayIndex(weekday.toLowerCase());
            let difference = target - sourceDate.getUTCDay();
            if (difference <= 0) difference += 7;
            const date = new Date(sourceDate);
            date.setUTCDate(date.getUTCDate() + difference);
            return `next ${weekday} (${formatUtc(date)})`;
        });
    return resolved;
}
