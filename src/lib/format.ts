/**
 * Numeric formats that read the same in Uzbek and English. Browsers often ship without Uzbek
 * locale data and print dates as "2026 M12 22", which also differs from the server's HTML.
 */
const tashkent = { timeZone: 'Asia/Tashkent' } as const;
const day = { day: '2-digit', month: '2-digit' } as const;
const time = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** 22.12.2026, 19:15 (Tashkent time) */
export const dateTimeFormat = new Intl.DateTimeFormat('de-DE', { ...day, year: 'numeric', ...time, ...tashkent });
/** 22.12.2026 (Tashkent time) */
export const dateFormat = new Intl.DateTimeFormat('de-DE', { ...day, year: 'numeric', ...tashkent });
/** 22.12.2026 for a calendar date stored without a time */
export const calendarDateFormat = new Intl.DateTimeFormat('de-DE', { ...day, year: 'numeric', timeZone: 'UTC' });
/** 22.12., 19:15 (Tashkent time) */
export const shortDateTimeFormat = new Intl.DateTimeFormat('de-DE', { ...day, ...time, ...tashkent });
/** 12 480.5 */
export const numberFormat = { format: (value: number) => grouped.format(value).replaceAll(',', '\u00a0') };
