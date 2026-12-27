// Check 4: logic. Do the times, dates and numbers make sense?
// Golden rule: a rule only fires on text the reader is confident about (CONF_MIN).
// Pure functions over OCR lines, unit-tested in tests/logic.test.ts.

import type { Box, Finding, OcrLine, ScreenType } from "./types";

export const CONF_MIN = 75;           // word confidence (0-100) needed before a rule may use a value
const STATUS_BAR_FRAC = 0.055;        // status bar = top 5.5% of the screen

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export interface ClockTime { h: number; m: number; ampm: "am" | "pm" | null; box: Box; h24: boolean }
export interface EventTime {
  y: number; mo: number; d: number;          // first reading of the date; mo: 0-11
  alts: { y: number; mo: number; d: number }[];   // every possible reading (10/12/2026 has two)
  yearless: boolean;                         // no year written; year assumed
  weekday: number | null;                    // 0-6 if written
  weekdayConf: number;                       // reader confidence in the weekday word
  time: { h: number; m: number; ampm: "am" | "pm" | null; h24: boolean } | null;
  isToday: boolean;                          // written as "Today"
  box: Box; text: string;
}

export interface LogicResult { findings: Finding[]; evaluated: number; notes: string[] }

/** The time written in a line (e.g. the time at the end of a chat bubble) was read clearly. */
const timeClear = (l: OcrLine) => {
  const tw = l.words.filter(w => /\d[:.]\d/.test(w.text)), ap = l.words.filter(w => /^[ap]\.?m\.?$/i.test(w.text));
  return l.conf >= CONF_MIN - 10 && tw.length > 0 && tw.every(w => w.conf >= CONF_MIN) && ap.every(w => w.conf >= 60);
};
const confident = (l: OcrLine) => l.conf >= CONF_MIN && l.words.every(w => w.conf >= CONF_MIN - 10);

export function daysInMonth(y: number, mo: number) { return new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); }

function to24(h: number, ampm: "am" | "pm" | null) {
  if (!ampm) return h;
  if (ampm === "am") return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

const TIME_RE = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*([ap])?\.?\s*(m)?\b/i;

function parseTime(s: string) {
  const m = s.match(TIME_RE);
  if (!m) return null;
  const ap = m[3] ? (m[3].toLowerCase() === "a" ? "am" : "pm") : null;
  const h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
  if (ap && (h < 1 || h > 12)) return null;
  // "01:59" (leading zero) or an hour above 12 only appears on 24-hour clocks
  return { h, m: mi, ampm: ap as "am" | "pm" | null, h24: !ap && (h > 12 || (m[1].length === 2 && m[1][0] === "0")) };
}

/** The phone's clock in the status bar (top of the screen). */
export function findClock(lines: OcrLine[], imgH: number): ClockTime | null {
  const top = lines.filter(l => l.box.y + l.box.h / 2 < imgH * STATUS_BAR_FRAC && confident(l));
  for (const l of top) {
    const t = parseTime(l.text);
    if (t) return { ...t, box: l.box };
  }
  return null;
}

// Month and weekday words: real spellings only, so names like "Mayank" or "Junaid" are not read as months.
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const WD = "(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\\.?";
const DATE_DMY = new RegExp(`(?:\\b${WD},?\\s+)?\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MON}\\b,?\\s+(\\d{4})\\b`, "i");
const DATE_MDY = new RegExp(`(?:\\b${WD},?\\s+)?\\b${MON}\\b\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "i");
// Year-less forms: "12 Dec, 2:02 pm", "Dec 12, 2:02 pm"
const DATE_DM = new RegExp(`(?:\\b${WD},?\\s+)?\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MON}\\b(?!,?\\s*\\d{4})`, "i");
const DATE_MD = new RegExp(`(?:\\b${WD},?\\s+)?\\b${MON}\\b\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!,?\\s*\\d{4}|[:.]\\d)`, "i");
// Numbers only: "2026-12-10" (always year-month-day) and "10/12/2026" (day/month or month/day)
const DATE_ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const DATE_NUM = new RegExp(`(?:\\b${WD},?\\s+)?\\b(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4})\\b`, "i");
const ANY_DATE = [DATE_DMY, DATE_MDY, DATE_ISO, DATE_NUM, DATE_DM, DATE_MD];

const WEEKDAY_CONF_MIN = 85;   // a misread weekday ("Thu" as "Tue") must never accuse anyone

function wdIndex(s: string | undefined): number | null {
  if (!s) return null;
  const i = WEEKDAYS.indexOf(s.slice(0, 3).toLowerCase());
  return i >= 0 ? i : null;
}

interface Ymd { y: number; mo: number; d: number }
const valid = (r: Ymd) => r.mo >= 0 && r.mo < 12 && r.d >= 1 && r.d <= daysInMonth(r.y, r.mo);
const monIdx = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());

/** Dates (with their time, if written on the same or next line) found in the screen. */
export function findEventTimes(lines: OcrLine[], imgH: number, now: Date): EventTime[] {
  const out: EventTime[] = [];
  const body = lines.filter(l => l.box.y + l.box.h / 2 >= imgH * STATUS_BAR_FRAC);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  body.forEach((l, i) => {
    // The reader sometimes glues a label to the next word ("DateSunday,"): split at a lower-to-upper join
    const s = l.text.replace(/([a-z])([A-Z])/g, "$1 $2");
    let alts: Ymd[] = [], wdWord: string | undefined, isToday = false, yearless = false;
    let m: RegExpMatchArray | null;
    if ((m = s.match(DATE_DMY))) { wdWord = m[1]; alts = [{ d: +m[2], mo: monIdx(m[3]), y: +m[4] }]; }
    else if ((m = s.match(DATE_MDY))) { wdWord = m[1]; alts = [{ mo: monIdx(m[2]), d: +m[3], y: +m[4] }]; }
    else if ((m = s.match(DATE_ISO))) { alts = [{ y: +m[1], mo: +m[2] - 1, d: +m[3] }]; }
    else if ((m = s.match(DATE_NUM))) {
      wdWord = m[1];
      const a = +m[2], b = +m[3], y = +m[4];
      alts = [{ d: a, mo: b - 1, y }];                    // day/month (India, UK)
      if (a !== b) alts.push({ d: b, mo: a - 1, y });     // month/day (US)
    }
    else if ((m = s.match(DATE_DM)) || (m = s.match(DATE_MD))) {
      const dm = DATE_DM.test(s);
      const d = dm ? +m[2] : +m[3], mo = monIdx(dm ? m[3] : m[2]);
      if (d > 31) return;                                 // not a date ("Mar 45" is something else)
      wdWord = m[1]; yearless = true;
      // No year written: assume this year, or last year if this year's date is still to come
      let y = now.getFullYear();
      if (new Date(y, mo, Math.min(d, 28)).getTime() - startToday > 86400000) y--;
      alts = [{ y, mo, d }, { y: y - 1, mo, d }];
    }
    else if (/\btoday\b/i.test(s) && TIME_RE.test(s)) { isToday = true; alts = [{ y: now.getFullYear(), mo: now.getMonth(), d: now.getDate() }]; }
    else return;
    // An icon or the next column can be glued onto the line ("412345678901 [1} 5th Jul 26,"): then judge the date's own words
    const own = m ? l.words.filter(w => { const t = w.text.replace(/^\W+|\W+$/g, "").toLowerCase(); return t && m![0].toLowerCase().includes(t); }) : [];
    if (!confident(l) && !(own.length && own.every(w => w.conf >= CONF_MIN))) return;
    const rest = m ? s.replace(m[0], " ") : s;
    let time = parseTime(rest);
    const next = body[i + 1];
    if (!time && next && confident(next) && !ANY_DATE.some(r => r.test(next.text))) time = parseTime(next.text);
    // How sure the reader is of the weekday word itself
    const wd = wdIndex(wdWord);
    const wdConf = wd === null ? 0 : Math.min(...l.words.filter(w => w.text.toLowerCase().includes(wdWord!.slice(0, 3).toLowerCase())).map(w => w.conf), l.conf);
    out.push({ ...alts[0], alts, yearless, weekday: wd, weekdayConf: wdConf, time, isToday, box: l.box, text: s });
  });
  return out;
}

function fmtDate(e: Ymd) { return `${e.d} ${MONTHS[e.mo][0].toUpperCase()}${MONTHS[e.mo].slice(1)} ${e.y}`; }
function pad(n: number) { return String(n).padStart(2, "0"); }

/** A garbled chat time ("2108", "o0s:15") is replaced only if every digits-only re-read gives the same real time. */
export const agreedTime = (readings: string[]) =>
  readings.length >= 3 && readings.every(t => t === readings[0]) && /^([01]?\d|2[0-3]):[0-5]\d$/.test(readings[0]) ? readings[0] : null;

/** Reference-number labels whose number is a UPI reference (always 12 digits). */
const UPI_REF_LABEL = /\b(upi\s*(ref(erence)?|transaction)\s*(no\.?|number|id)?|utr(\s*(no\.?|number))?|rrn)\b/i;

/** At most two different digits, or counting up or down all the way. By chance: less than one real number in a million. */
export const madeUp = (digits: string) => new Set(digits).size <= 2 || [1, 9].some(step => [...digits].every((d, i) => !i || +d === (+digits[i - 1] + step) % 10));

/** Apps often put a label and its value on separate lines ("UTR" above the number) or far apart on
 *  one row. Join each short label-only line with the value below it or beside it. */
function labelValueLines(lines: OcrLine[]): OcrLine[] {
  const out: OcrLine[] = [];
  const sorted = [...lines].sort((a, b) => a.box.y - b.box.y);
  const join = (a: OcrLine, b: OcrLine): OcrLine => {
    const x = Math.min(a.box.x, b.box.x), y = Math.min(a.box.y, b.box.y);
    return { text: `${a.text} ${b.text}`, conf: Math.min(a.conf, b.conf), words: [...a.words, ...b.words],
      box: { x, y, w: Math.max(a.box.x + a.box.w, b.box.x + b.box.w) - x, h: Math.max(a.box.y + a.box.h, b.box.y + b.box.h) - y } };
  };
  sorted.forEach((a, i) => {
    if (/\d/.test(a.text) || a.text.length > 30) return;
    for (const b of sorted.slice(i + 1, i + 4)) {
      const sameRow = Math.abs((a.box.y + a.box.h / 2) - (b.box.y + b.box.h / 2)) < Math.min(a.box.h, b.box.h) / 2 && b.box.x > a.box.x;
      const below = b.box.y >= a.box.y + a.box.h * 0.5 && b.box.y - (a.box.y + a.box.h) < a.box.h * 2.2 && Math.abs(b.box.x - a.box.x) < a.box.h * 3;
      if ((sameRow || below) && /\d/.test(b.text)) { out.push(join(a, b)); break; }
    }
  });
  return out;
}

/** Possible minute-of-day readings of a time. Without am/pm, "4:30" could be 04:30 or 16:30. */
function readings(t: { h: number; m: number; ampm: "am" | "pm" | null; h24: boolean }) {
  if (t.ampm || t.h24 || t.h === 0 || t.h > 12) return [to24(t.h, t.ampm) * 60 + t.m];
  return [(t.h % 12) * 60 + t.m, (t.h % 12 + 12) * 60 + t.m];
}

const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** "Four Thousand Five Hundred" -> 4500. null if any word is not a number word, so a misread word never accuses. */
export function wordsToNumber(text: string): number | null {
  let total = 0, part = 0, any = false;
  for (const w of text.toLowerCase().split(/[\s-]+/).filter(w => w && w !== "and")) {
    const big = { thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, crore: 1e7, crores: 1e7 }[w];
    if (UNITS.includes(w)) part += UNITS.indexOf(w);
    else if (TENS.includes(w)) part += 20 + 10 * TENS.indexOf(w);
    else if (w === "hundred") part = (part || 1) * 100;
    else if (big) { total += (part || 1) * big; part = 0; }
    else return null;
    any = true;
  }
  return any ? total + part : null;
}

// A whole status line, so "processing fee" or "no pending payments" doesn't count
const NOT_PAID = /^\W*(?:status\W*)?(?:(?:your |upi |money )?(?:payment|transaction|transfer)\s+)?(?:status\W*)?(?:is |has |was )?(?:still )?(?:pending|processing|(?:in|under) (?:progress|process(?:ing)?)|initiated|failed|failure|declined|rejected|cancell?ed|scheduled|unsuccessful|on hold|not (?:completed|successful))\W*$|^\W*(?:processing|pending|failed) (?:payment|transaction|transfer)\W*$|^\W*(?:payment |money )?request(?:ed)? sent\W*$/i;
const PAID = /\b(success(ful|fully)?|completed|paid)\b/i, NOT_YET = /\b(not|once|if|when|until|will|be|after)\b/i;

/** The screen itself says that the payment is pending, failed or only asked for. Not a sign of a fake, but no money has arrived. */
export function notPaid(lines: OcrLine[]): Finding | null {
  // Some apps list the steps ("initiated", then "completed"), so a line that says it was paid wins, even an unclear one
  if (lines.some(l => PAID.test(l.text) && !NOT_YET.test(l.text))) return null;
  const l = lines.find(l => confident(l) && NOT_PAID.test(l.text));
  return l ? { id: "logic.not_paid", check: "logic", strength: "info",
    title: `This screen says "${l.text.replace(/^[^a-z]+|[^a-z]+$/gi, "")}". It does not say that the money was sent.`,
    why: "Only a completed payment reaches you. A pending one can still fail, and a failed or requested one brings no money.", boxes: [l.box] } : null;
}

export function checkLogic(lines: OcrLine[], imgH: number, screen: ScreenType, now: Date): LogicResult {
  const findings: Finding[] = [];
  const notes: string[] = [];
  let evaluated = 0;
  const clock = findClock(lines, imgH);
  const events = findEventTimes(lines, imgH, now);
  if (!clock) notes.push("The phone's clock at the top couldn't be read clearly.");
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sameDay = (r: Ymd) => r.y === now.getFullYear() && r.mo === now.getMonth() && r.d === now.getDate();
  const dayMs = (r: Ymd) => new Date(r.y, r.mo, r.d).getTime();

  for (const e of events) {
    evaluated++;
    // Year-less: Feb 29 exists in some year, so check the month length in a leap year
    const ok = e.yearless ? e.alts.filter(r => r.mo >= 0 && r.d >= 1 && r.d <= daysInMonth(2024, r.mo)) : e.alts.filter(valid);
    // Impossible date: invalid under every possible reading
    if (ok.length === 0) {
      findings.push({ id: "logic.impossible_date", check: "logic", strength: "strong",
        title: `The date "${e.text.trim()}" does not exist.`,
        why: "A real app never shows a date that isn't on the calendar.", boxes: [e.box] });
      continue;
    }
    let cand = e.yearless ? ok.filter(valid) : ok;
    if (cand.length === 0) continue;
    // Weekday mismatch: wrong under every reading, and the weekday word was read clearly
    if (e.weekday !== null) {
      if (e.weekdayConf < WEEKDAY_CONF_MIN) notes.push("A weekday couldn't be read clearly enough to check it.");
      else if (cand.every(r => new Date(r.y, r.mo, r.d).getDay() !== e.weekday)) {
        const r = cand[0];
        findings.push({ id: "logic.weekday_mismatch", check: "logic", strength: "strong",
          title: e.yearless
            ? `The screen says ${WEEKDAY_NAMES[e.weekday]}, but ${r.d} ${MONTHS[r.mo][0].toUpperCase()}${MONTHS[r.mo].slice(1)} was not a ${WEEKDAY_NAMES[e.weekday]} this year or last year.`
            : `The screen says ${WEEKDAY_NAMES[e.weekday]}, but ${fmtDate(r)} is a ${WEEKDAY_NAMES[new Date(r.y, r.mo, r.d).getDay()]}.`,
          why: "A real app works out the weekday automatically, so it can't be wrong.", boxes: [e.box] });
      } else {
        // A clear weekday tells us which reading is meant (e.g. which year, or day/month order)
        cand = cand.filter(r => new Date(r.y, r.mo, r.d).getDay() === e.weekday);
      }
    }
    // Future date (more than one day ahead, to allow for time zones), under every reading
    if (!e.yearless && cand.every(r => dayMs(r) - startToday > 86400000)) {
      findings.push({ id: "logic.future_date", check: "logic", strength: "strong",
        title: `The date ${fmtDate(cand[0])} is in the future.`,
        why: "A payment or message can't come from a date that hasn't happened yet.", boxes: [e.box] });
    }
    // Event time later than the phone's clock. Only when the event is today, so the screenshot
    // must have been taken today as well. Every possible reading of both times must agree.
    const primary = e.yearless ? cand.slice(0, 1) : cand;
    if (clock && e.time && (e.isToday || primary.every(sameDay))) {
      evaluated++;
      // A phone set to 24-hour time shows app times in 24-hour form too
      const evR = !e.time.ampm && clock.h24 ? [e.time.h * 60 + e.time.m] : readings(e.time);
      // The payment is dated today, so the screenshot was taken today, before this moment. At 8:40 in the
      // morning a clock showing 8:26 can't mean the evening. (Not for the word "Today": that could be any day.)
      const past = e.isToday ? [] : readings(clock).filter(t => t <= now.getHours() * 60 + now.getMinutes() + 5);
      const clR = past.length ? past : readings(clock);
      if (Math.min(...evR) - Math.max(...clR) >= 1) {
        findings.push({ id: "logic.time_after_clock", check: "logic", strength: "strong",
          title: `The time ${e.time.h24 ? pad(e.time.h) : e.time.h}:${pad(e.time.m)}${e.time.ampm ? " " + e.time.ampm.toUpperCase() : ""} is later than the phone's clock (${clock.h24 ? pad(clock.h) : clock.h}:${pad(clock.m)}${clock.ampm ? " " + clock.ampm.toUpperCase() : ""}).`,
          why: "A screenshot can't show something that happened after the moment it was taken.", boxes: [e.box, clock.box] });
      }
    }
    // Old payment: possible replay of an old genuine screenshot (use the most recent reading)
    if (screen === "payment") {
      const recent = cand.reduce((a, b) => (dayMs(b) > dayMs(a) ? b : a));
      const ageDays = Math.round((startToday - dayMs(recent)) / 86400000);
      if (ageDays >= 1) findings.push({ id: "logic.old_payment", check: "logic", strength: "info",
        title: `This payment was made ${ageDays === 1 ? "yesterday" : ageDays + " days ago"} (${fmtDate(recent)}).`,
        why: "An old, genuine screenshot can be shown again as if it were a new payment. Check that this payment is the one you expect.", boxes: [e.box] });
    }
  }

  const fields = [...lines, ...labelValueLines(lines)];
  // UPI reference number length
  for (const l of fields) {
    if (!UPI_REF_LABEL.test(l.text)) continue;
    const after = l.text.slice(l.text.search(UPI_REF_LABEL)).replace(UPI_REF_LABEL, "");
    const digitRun = after.match(/[0-9][0-9 ]{5,}[0-9]/);
    if (!digitRun) continue;
    // Only the number itself must be clear: icons beside it (a copy button) are often misread as letters
    const numWords = l.words.filter(w => /^\d{3,}$/.test(w.text) && digitRun[0].includes(w.text));
    if (!numWords.length || numWords.some(w => w.conf < CONF_MIN)) { notes.push("A reference number couldn't be read clearly, so it wasn't checked."); continue; }
    evaluated++;
    const digits = digitRun[0].replace(/\s/g, "");
    if (digits.length !== 12) findings.push({ id: "logic.upi_ref_length", check: "logic", strength: "medium",
      title: `The UPI reference number has ${digits.length} digits. UPI reference numbers have 12.`,
      why: "UPI reference numbers are given by the payment network and always have the same length.", boxes: [l.box] });
    else if (madeUp(digits)) findings.push({ id: "logic.ref_made_up", check: "logic", strength: "medium",
      title: `The UPI reference number ${digits} looks made up.`,
      why: "A number like 111111111111 or 123456789012 almost never comes from a real payment, but it is easy to type.", boxes: [l.box] });
  }

  // Many UPI reference numbers begin with the last digit of the year and the day of the year (6344... = 10 Dec 2026), but only
  // 1 of our 5 genuine ones does. So a number that doesn't fit the date means nothing. Only a number that clearly names another
  // day shortly before the date on the screen is worth a look: an old receipt with a new date. By chance that is about 1 in 350.
  const ref = lines.flatMap(l => l.words).filter(w => /^\d{12}$/.test(w.text) && w.conf >= CONF_MIN), dated = events.filter(e => !e.yearless && e.alts.length === 1 && valid(e.alts[0]));
  if (screen === "payment" && ref.length === 1 && dated.length === 1 && lines.some(l => UPI_REF_LABEL.test(l.text))) {
    const shown = new Date(dated[0].y, dated[0].mo, dated[0].d), day = +ref[0].text.slice(1, 4);
    const year = [shown.getFullYear(), shown.getFullYear() - 1].find(y => y % 10 === +ref[0].text[0]), made = year && day >= 1 && day <= 366 ? new Date(year, 0, day) : null;
    const gap = made ? Math.round((shown.getTime() - made.getTime()) / 86400000) : 0;
    if (made && gap >= 2 && gap <= 30) findings.push({ id: "logic.ref_day", check: "logic", strength: "weak",
      title: `The UPI reference number looks like one from ${fmtDate({ y: made.getFullYear(), mo: made.getMonth(), d: made.getDate() })}, ${gap} days before the date on the screen.`,
      why: "Many of these numbers begin with the day of the payment. An old receipt with a new date would look like this, but it can also be chance.", boxes: [ref[0].box, dated[0].box] });
  }

  // PhonePe transaction IDs carry the date and time of the payment: T + YYMMDDHHMMSS + more digits.
  // Someone who edits the time on the screen but not the ID contradicts themselves.
  if (lines.some(l => /phonepe\s+transaction\s+id/i.test(l.text))) {
    const word = lines.flatMap(l => l.words).find(w => /^T\d{20,24}$/.test(w.text) && w.conf >= CONF_MIN);
    const p = word && word.text.match(/^T(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)/)!.slice(1).map(Number);
    const idDay = p && { y: 2000 + p[0], mo: p[1] - 1, d: p[2] };
    const shown = events.filter(e => e.time && !e.isToday);
    // Only when the ID really holds a date, and the screen shows exactly one date and time
    if (word && p && idDay && valid(idDay) && p[3] < 24 && p[4] < 60 && p[5] < 60 && shown.length === 1) {
      evaluated++;
      const e = shown[0], idMin = dayMs(idDay) / 60000 + p[3] * 60 + p[4];
      const gap = Math.min(...e.alts.filter(valid).flatMap(r => readings(e.time!).map(t => Math.abs(dayMs(r) / 60000 + t - idMin))));
      if (gap > 10 && gap < Infinity) findings.push({ id: "logic.id_time_mismatch", check: "logic", strength: "medium",
        title: `The transaction ID was made on ${fmtDate(idDay)} at ${pad(p[3])}:${pad(p[4])}, which is not the time shown on the screen.`,
        why: "PhonePe writes the date and time of the payment inside the transaction ID, so the two should agree.", boxes: [e.box, word.box] });
    }
  }

  const unpaid = screen === "payment" && notPaid(lines);
  if (unpaid) { evaluated++; findings.push(unpaid); }

  // Commas in the wrong place: "1,0000" is what adding a zero to "1,000" gives. Both the Indian style
  // (1,00,000) and the Western style (100,000) are accepted.
  if (screen === "payment") for (const l of lines) {
    if (!confident(l)) continue;
    const m = l.text.replace(/[₹]/g, " Rs ").match(/(?:\brs\.?|\binr)\s*(\d[\d,]*\d)(?![\d,])/i);
    if (!m || !m[1].includes(",")) continue;
    evaluated++;
    if (!/^\d{1,2}(,\d{2})*,\d{3}$/.test(m[1]) && !/^\d{1,3}(,\d{3})+$/.test(m[1])) findings.push({ id: "logic.number_grouping", check: "logic", strength: "medium",
      title: `The commas in the amount "${m[1]}" are in the wrong place.`,
      why: "Apps place the commas automatically. Adding or removing a digit by hand often leaves them wrong.", boxes: [l.box] });
  }

  // Headline amount vs a labelled amount
  const amt = (s: string) => {
    const m = s.replace(/[₹]/g, " Rs ").match(/(?:rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
    return m ? parseFloat(m[1].replace(/,/g, "")) : null;
  };
  const withAmt = lines.filter(l => confident(l) && amt(l.text) !== null);
  if (screen === "payment" && withAmt.length >= 1) {
    const headline = withAmt.reduce((a, b) => (b.box.h > a.box.h ? b : a));
    const labelled = fields.filter(l => confident(l) && amt(l.text) !== null).filter(l => l !== headline && /\b(amount|total|paid)\b/i.test(l.text) && !/cashback|reward|fee|balance/i.test(l.text));
    for (const l of labelled) {
      evaluated++;
      const a = amt(headline.text)!, b = amt(l.text)!;
      if (Math.abs(a - b) > 0.005 && l.conf >= 90 && headline.conf >= 90)
        findings.push({ id: "logic.amount_mismatch", check: "logic", strength: "strong",
          title: `The big amount (Rs ${a.toLocaleString("en-IN")}) does not match the amount in the details (Rs ${b.toLocaleString("en-IN")}).`,
          why: "A real payment screen shows the same amount everywhere.", boxes: [headline.box, l.box] });
    }
  }

  // The amount in words ("Rupees Four Thousand Five Hundred Only") is easily forgotten when the digits are edited.
  // Only a complete sentence counts, up to "only"; it may go on in the next line.
  if (screen === "payment" && withAmt.length) {
    const headline = withAmt.reduce((a, b) => (b.box.h > a.box.h ? b : a)), byY = [...lines].sort((a, b) => a.box.y - b.box.y);
    byY.forEach((l, i) => {
      if (!/\brupees?\b/i.test(l.text)) return;
      const used = /\bonly\b/i.test(l.text) ? [l] : byY.slice(i, i + 2), m = used.map(x => x.text).join(" ").match(/\brupees?\s+([a-z\s-]+?)\s+only\b/i);
      const said = m && used.every(confident) ? wordsToNumber(m[1]) : null;
      if (said === null || headline.conf < 90) return;
      evaluated++;
      const digits = Math.floor(amt(headline.text)!);
      if (said !== digits) findings.push({ id: "logic.amount_words", check: "logic", strength: "strong",
        title: `The amount in words (Rs ${said.toLocaleString("en-IN")}) does not match the amount in numbers (Rs ${digits.toLocaleString("en-IN")}).`,
        why: "A real app writes both from the same amount, so they always agree.", boxes: [headline.box, ...used.map(x => x.box)] });
    });
  }

  // Chat: message times, in reading order
  if (screen === "chat") {
    const DATE_CHIP = /^(today|yesterday|(mon|tues|wednes|thurs|fri|satur|sun)day|\d{1,2}\s+[a-z]+\s+\d{4}|[a-z]+\s+\d{1,2},\s*\d{4})$/i;
    const END_TIME = /(?<![\d.,$€£₹])([01]?\d|2[0-3])[:.]([0-5]\d)\s*([ap]\.?m\.?)?\s*[^0-9a-z%]{0,4}$/i;   // time at the end of a bubble; not the end of a price ("$3,136.37") or a percentage
    const ONLY_TIME = /^\W*([01]?\d|2[0-3])[:.][0-5]\d\s*([ap]\.?m\.?)?\W*$/i;
    const width = Math.max(...lines.map(l => l.box.x + l.box.w));
    const body = [...lines].filter(l => l.box.y + l.box.h / 2 >= imgH * 0.1).sort((a, b) => a.box.y - b.box.y);
    // "last seen today at 10:00" under the contact's name
    const seenLine = lines.find(l => l.box.y < imgH * 0.15 && /last seen today/i.test(l.text) && timeClear(l));
    const lastSeen = seenLine && parseTime(seenLine.text);
    let prev: { t: number; has12: boolean; box: Box } | null = null;
    let today = false;      // below a "Today" line, so these messages are from the day of the screenshot
    body.forEach((l, i) => {
      const txt = l.text.trim(), next = body[i + 1];
      if (l === seenLine) return;
      if (DATE_CHIP.test(txt)) {
        const mid = (l.box.x + l.box.w / 2) / width;      // date lines are centred; a one-word message isn't
        prev = null; today = /^today$/i.test(txt) && mid > 0.35 && mid < 0.65; return;
      }
      const m = txt.match(END_TIME);
      if (!m || !timeClear(l)) return;
      // A time that is part of the message ("Meet me at 5:30"), not the time it was sent
      if (/\b(at|by|till|until|from|before|after|around|about|is|to|and|or|between)\s*$/i.test(txt.slice(0, m.index))) return;
      if (!ONLY_TIME.test(txt) && next && ONLY_TIME.test(next.text) && next.box.y - (l.box.y + l.box.h) < l.box.h * 1.5) return;
      const ap = m[3] ? (m[3][0].toLowerCase() === "a" ? "am" : "pm") : null;
      const h = +m[1], mi = +m[2];
      const t = ap ? to24(h, ap) * 60 + mi : (h % 12) * 60 + mi;
      const has12 = !ap && h <= 12;
      if (prev) {
        evaluated++;
        let back = prev.t - t;
        if (has12 || prev.has12) back = ((back % 720) + 720) % 720;   // 12-hour clock: 12:58 -> 1:02 is forward
        if (back >= 1 && back < 360)
          findings.push({ id: "logic.chat_time_backwards", check: "logic", strength: "medium",
            title: "Message times go backwards without a new date in between.",
            why: "Chat apps list messages in the order they were sent, so times only go forward.", boxes: [prev.box, l.box] });
      }
      prev = { t, has12, box: l.box };

      // Compare with the clock and "last seen": only for today's messages, and only if later under every reading
      const time = parseTime(txt.slice(m.index));
      if (!today || !time) return;
      const laterThan = (other: { h: number; m: number; ampm: "am" | "pm" | null; h24: boolean }) =>
        Math.min(...(!time.ampm && other.h24 ? [time.h * 60 + time.m] : readings(time))) - Math.max(...readings(other)) >= 1;
      if (clock) {
        evaluated++;
        if (laterThan(clock)) findings.push({ id: "logic.chat_after_clock", check: "logic", strength: "medium",
          title: "A message from today is later than the phone's clock.",
          why: "A screenshot can't show a message that was sent after it was taken.", boxes: [l.box, clock.box] });
      }
      if (lastSeen && seenLine && l.box.x < width * 0.2) {      // their messages are on the left
        evaluated++;
        if (laterThan(lastSeen)) findings.push({ id: "logic.chat_last_seen", check: "logic", strength: "medium",
          title: "The person sent a message after they were \"last seen\".",
          why: "Sending a message means being online, so \"last seen\" can't be earlier than their last message.", boxes: [seenLine.box, l.box] });
      }
    });
  }

  // One finding per rule id is enough to explain; keep the first, merge boxes.
  const merged = new Map<string, Finding>();
  for (const f of findings) {
    const m = merged.get(f.id);
    if (m) m.boxes.push(...f.boxes); else merged.set(f.id, { ...f, boxes: [...f.boxes] });
  }
  return { findings: [...merged.values()], evaluated, notes };
}
