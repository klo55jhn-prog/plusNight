// Lee los horarios más habituales de OpenStreetMap, p. ej. "Th-Sa 23:00-06:00; Su off".
// Si el horario es más raro devuelve null: es mejor no decir nada que equivocarse.
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAY_ES = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

type Span = [from: number, to: number]; // minutos desde las 00:00; "to" puede pasar de 1440

function parse(hours: string): Span[][] | null {
  const week: Span[][] = DAYS.map(() => []);
  if (/^\s*24\/7\s*$/.test(hours)) return DAYS.map(() => [[0, 1440]]);
  for (const raw of hours.split(';')) {
    const rule = raw.trim();
    if (!rule) continue;
    const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)*)(.*)$/);
    if (!m) return null;
    const daysText = m[1].replace(/\s/g, '');
    const timesText = m[2].trim();
    let days = [0, 1, 2, 3, 4, 5, 6];
    if (daysText) {
      const set = new Set<number>();
      for (const part of daysText.split(',').filter(Boolean)) {
        if (part === 'PH') continue; // festivos: no los sabemos calcular
        const [a, b = a] = part.split('-').map((d) => DAYS.indexOf(d));
        if (a < 0 || b < 0) return null;
        for (let i = a; ; i = (i + 1) % 7) {
          set.add(i);
          if (i === b) break;
        }
      }
      days = [...set];
    }
    if (/^(off|closed)$/i.test(timesText)) {
      for (const d of days) week[d] = [];
      continue;
    }
    const spans: Span[] = [];
    for (const t of timesText.split(',')) {
      const s = t.trim().match(/^(\d{1,2}):(\d{2})\s*(?:-\s*(\d{1,2}):(\d{2}))?(\+)?$/);
      if (!s || (!s[3] && !s[5])) return null;
      const from = +s[1] * 60 + +s[2];
      let to = s[3] ? +s[3] * 60 + +s[4] : from + 300;
      if (to <= from) to += 1440;
      spans.push([from, to]);
    }
    for (const d of days) week[d] = spans;
  }
  return week;
}

/** ¿Está abierto en ese momento? null = no se sabe. */
export function isOpenAt(hours: string | null, when: Date): boolean | null {
  const week = hours ? parse(hours) : null;
  if (!week) return null;
  const day = (when.getDay() + 6) % 7;
  const now = when.getHours() * 60 + when.getMinutes();
  return (
    week[day].some(([a, b]) => now >= a && now < b) || week[(day + 6) % 7].some(([a, b]) => now + 1440 >= a && now + 1440 < b)
  );
}

/** Horario con los días en español. */
export function hoursText(hours: string): string {
  return hours
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, (d) => DAY_ES[DAYS.indexOf(d)])
    .replace(/\bPH\b/g, 'festivos')
    .replace(/\b(off|closed)\b/gi, 'cerrado')
    .replace(/24\/7/, 'Abierto 24 horas')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s*;\s*/g, '\n');
}
