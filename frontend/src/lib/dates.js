// Locale-independent Azerbaijani date helpers (browser ICU data for "az" is unreliable: it can print "M12").
const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];
const pad = n => String(n).padStart(2, '0');
const toDate = v => {
  if (!v) return null;
  const raw = String(v), m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
/** "06 dek" (day + short month). Returns null for empty input, the raw text for unparsable input. */
export const fmtDate = v => { if (!v) return null; const d = toDate(v); return d ? `${pad(d.getDate())} ${MONTHS[d.getMonth()]}` : String(v); };
/** "06.12.2026 15:30" */
export const fmtDateTime = v => { const d = v ? toDate(v) : null; return d ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '—'; };
export const fmtTime = v => { const m = String(v || '').match(/^(\d{1,2}):(\d{2})/); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''; };
