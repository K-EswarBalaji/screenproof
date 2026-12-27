import { useCallback, useEffect, useRef, useState } from "react";
import { analyze, TooLarge, type Analysis, type Step } from "./engine/analyze";
import { clearMemory } from "./engine/memory";
import { checkExpected, matchPayment, parseReceived, type Facts, type MatchResult } from "./engine/match";
import type { CheckReport, Finding, VerdictKind } from "./engine/types";

type View = { kind: "home" } | { kind: "working"; step: Step; url: string } | { kind: "result"; a: Analysis } | { kind: "error"; msg: string };

const STEP_TEXT: Record<Step, string> = {
  quality: "Checking the image condition",
  reading: "Reading the text on this device",
  checking: "Checking times, dates and numbers",
  done: "Done",
};


// Example screenshots of our fictional apps (SamplePay, SampleChat), bundled in public/examples.
const EXAMPLES = [
  { file: "genuine-payment.png", label: "Genuine payment", hint: "Everything adds up", tone: "ok" },
  { file: "fake-weekday.png", label: "Wrong weekday", hint: "Edited date", tone: "bad" },
  { file: "fake-amount-mismatch.png", label: "Two amounts", hint: "Edited amount", tone: "bad" },
  { file: "fake-chat-order.png", label: "Chat out of order", hint: "Edited chat", tone: "warn" },
];

// Synthetic screenshots, ten newest unseen sets together (docs/evaluation-v0.3-unseen-14142, -57721, v0.4-unseen-60221, v0.5-unseen-73303, -88001, v0.6-unseen-50417, -61829, v0.7-final-23121, -40961, -91733): each scored once, before any change made because of it.
const ACCURACY = { genuine: 840, falseAlarms: 0, fakes: 912, caught: 854 };   // the ten newest unseen sets plus 80513 and 35791 (with cover-and-retype fakes)

export default function App() {
  const [view, setView] = useState<View>({ kind: "home" });
  const input = useRef<HTMLInputElement>(null);

  const run = useCallback(async (file: Blob) => {
    if (!file.type.startsWith("image/")) { setView({ kind: "error", msg: "That file is not an image. Please choose a picture." }); return; }
    const url = URL.createObjectURL(file);
    setView({ kind: "working", step: "quality", url });
    scrollTo({ top: 0 });
    try {
      const a = await analyze(file, step => setView(v => (v.kind === "working" ? { ...v, step } : v)));
      (globalThis as any).__screenproofLast = a;   // read by the browser tests
      setView({ kind: "result", a });
      scrollTo({ top: 0 });
    } catch (e) {
      console.error(e);
      setView({ kind: "error", msg: e instanceof TooLarge ? "This picture is far larger than a phone screenshot, so it can't be checked. Please use the original screenshot." : "Something went wrong while checking this image. Please try again." });
    }
  }, []);

  const runExample = useCallback(async (file: string) => {
    try { run(await (await fetch(import.meta.env.BASE_URL + "examples/" + file)).blob()); }
    catch { setView({ kind: "error", msg: "The example couldn't be loaded." }); }
  }, [run]);

  // Image shared from another app (WhatsApp -> Share -> ScreenProof), stored by the service worker.
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("shared")) return;
    history.replaceState(null, "", location.pathname);
    caches.open("screenproof-share").then(async c => {
      const r = await c.match("/shared-image");
      if (r) { await c.delete("/shared-image"); run(await r.blob()); }
    }).catch(() => {});
  }, [run]);

  // Paste a screenshot (Ctrl+V on a computer)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find(x => x.type.startsWith("image/"));
      if (f) run(f);
    };
    addEventListener("paste", onPaste);
    return () => removeEventListener("paste", onPaste);
  }, [run]);

  return (
    <div className={"app view-" + view.kind}>
      <header className="top">
        <div className="wrap top-in">
          <button className="brand" onClick={() => setView({ kind: "home" })} aria-label="ScreenProof home">
            <Logo /> <span>ScreenProof</span>
          </button>
          <span className="private" title="Your screenshot is checked on this device and never uploaded"><LockIcon /> On-device · private</span>
        </div>
      </header>
      <main className="wrap">
        {view.kind === "home" && <Home onFile={run} onExample={runExample} input={input} />}
        {view.kind === "working" && <Working step={view.step} url={view.url} />}
        {view.kind === "result" && <Result a={view.a} onAgain={() => { setView({ kind: "home" }); setTimeout(() => input.current?.click(), 50); }} />}
        {view.kind === "error" && (
          <div className="card error rise" data-testid="error"><p>{view.msg}</p><button className="primary" onClick={() => setView({ kind: "home" })}>Back</button></div>
        )}
      </main>
      <footer className="foot">
        <div className="wrap">
          <p>Screenshots never leave this device. ScreenProof gives warnings, not proof: always confirm important payments in your own bank or UPI app.</p>
          <button className="link" onClick={() => { clearMemory(localStorage); alert("ScreenProof's memory of checked screenshots was cleared."); }}>Clear memory</button>
        </div>
      </footer>
    </div>
  );
}

/* ---------------- Home ---------------- */

function Home({ onFile, onExample, input }: { onFile: (f: Blob) => void; onExample: (f: string) => void; input: React.RefObject<HTMLInputElement> }) {
  const [drag, setDrag] = useState(false);
  return (
    <div className="home">
      <section className="hero rise">
        <div className="hero-copy">
          <span className="eyebrow">Payment &amp; chat screenshot checker</span>
          <h1>Is this screenshot <span className="grad">real</span>?</h1>
          <p>Fake payment screenshots cheat shopkeepers and sellers every day. ScreenProof looks for the mistakes that editing leaves behind, in a few seconds, without uploading your screenshot.</p>
          <ul className="chips">
            <li><LockIcon /> Screenshot never uploaded</li>
            <li><BoltIcon /> Takes a few seconds</li>
            <li><EyeIcon /> Shows where and why</li>
          </ul>
        </div>
        <div className="pick">
        <label
          className={"drop" + (drag ? " drag" : "")}
          // the real file input is hidden, so the drop area itself takes keyboard focus
          tabIndex={0} role="button" aria-label="Choose a screenshot"
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
        >
          <input ref={input} type="file" accept="image/*" data-testid="file" hidden onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
          <span className="drop-icon"><UploadIcon /></span>
          <strong>Choose a screenshot</strong>
          <span className="drop-sub">or drop it here · paste with Ctrl+V · on Android: Share → ScreenProof</span>
        </label>
        </div>
      </section>

      <section className="examples rise d1">
        <div className="sec-head"><h2>Try an example</h2><span className="muted">Made with our pretend apps SamplePay and SampleChat</span></div>
        <div className="ex-grid">
          {EXAMPLES.map(x => (
            <button key={x.file} className="ex" onClick={() => onExample(x.file)} data-testid={"example-" + x.file}>
              <span className="ex-img"><img src={import.meta.env.BASE_URL + "examples/" + x.file} alt="" /></span>
              <span className="ex-text"><b>{x.label}</b><span className={"dot " + x.tone}>{x.hint}</span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="rise d2">
        <div className="sec-head"><h2>What ScreenProof checks</h2></div>
        <div className="feat-grid">
          <Feature icon={<ImageIcon />} title="Image condition" text="Was it compressed, resized, saved in an editing app like Photoshop, or marked as made by AI?" />
          <Feature icon={<ClockIcon />} title="Times and dates" text="A payment later than the phone's clock, a wrong weekday, a date in the future." />
          <Feature icon={<HashIcon />} title="Numbers" text="Two different amounts on one receipt, words that don't match the digits, or a UPI reference without 12 digits." />
          <Feature icon={<ChatIcon />} title="Chat order" text="Message times that go backwards, which a chat app never shows." />
          <Feature icon={<PhoneIcon />} title="Phone or computer?" text="Text drawn by a computer has coloured edges a phone screenshot doesn't." />
          <Feature icon={<RepeatIcon />} title="Seen before" text="Warns when an old screenshot is shown to you again as a new payment." />
          <Feature icon={<SparkIcon />} title="AI edit finder" text="Trained and tested, but it missed too many edits, so it is not used yet." soon />
        </div>
      </section>

      <section className="card accuracy rise d3">
        <div>
          <h2>How accurate is it?</h2>
          <p className="muted">Tested on {ACCURACY.genuine + ACCURACY.fakes} made-up screenshots in 3 phone sizes, light and dark, PNG and WhatsApp-compressed. On a test set made by someone else it caught far fewer: 31 of 113 fakes, with no false alarms on 114 genuine ones. Almost half of those fakes were real screenshots used again or paid to someone else, which only your own account can show. Real-world accuracy still has to be measured on real screenshots.</p>
        </div>
        <div className="stats">
          <div><b>{ACCURACY.falseAlarms}</b><span>false alarms on {ACCURACY.genuine} genuine screenshots</span></div>
          <div><b>{Math.round((100 * ACCURACY.caught) / ACCURACY.fakes)}%</b><span>of edited screenshots caught</span></div>
        </div>
      </section>

      <details className="card excuses rise d3">
        <summary>Common excuses cheaters use</summary>
        <ul>
          <li>"The payment is done, it will show in your account in two hours. Server is slow."</li>
          <li>"See, the screenshot says successful." A screenshot is a claim, not proof.</li>
          <li>"I sent extra by mistake, please return the difference." Never send money back because of a screenshot: check your own app first.</li>
          <li>"Your soundbox is not working." Check your bank or UPI app before handing over goods.</li>
          <li>"Send a small processing fee first, then the full payment will clear." Real payments never need a fee from you.</li>
          <li>"Install this app or enter your PIN to receive the money." You never need a PIN or an app to receive money.</li>
          <li>"I'm getting late, check it later." A genuine customer can wait 30 seconds while you check.</li>
        </ul>
      </details>
    </div>
  );
}

function Feature({ icon, title, text, soon }: { icon: React.ReactNode; title: string; text: string; soon?: boolean }) {
  return (
    <div className={"feat" + (soon ? " soon" : "")}>
      <span className="feat-icon">{icon}</span>
      <div><b>{title}</b>{soon && <span className="soon-tag">Not used yet</span>}<p>{text}</p></div>
    </div>
  );
}

/* ---------------- Working ---------------- */

function Working({ step, url }: { step: Step; url: string }) {
  const order: Step[] = ["quality", "reading", "checking"];
  const cur = order.indexOf(step);
  return (
    <section className="working rise" aria-live="polite">
      <div className="phone scanning"><img src={url} alt="Screenshot being checked" /><div className="beam" /><div className="grid-fx" /></div>
      <div className="work-side">
        <h2>Checking your screenshot…</h2>
        <div className="bar"><span style={{ width: `${((cur + 1) / (order.length + 1)) * 100}%` }} /></div>
        <ol className="steps">
          {order.map((s, i) => <li key={s} className={i < cur ? "done" : i === cur ? "now" : ""}>{STEP_TEXT[s]}</li>)}
        </ol>
        <p className="muted">Everything happens on this device. The first check takes a little longer while the text reader loads.</p>
      </div>
    </section>
  );
}

/* ---------------- Result ---------------- */

const STRENGTH_WORD: Record<string, string> = { strong: "Strong sign", medium: "Warning sign", weak: "Small sign", info: "Note" };
const KIND_WORD: Record<VerdictKind, string> = { likely_fake: "Likely fake", suspicious: "Suspicious", no_problems: "No problems found", not_paid: "Not paid", inconclusive: "Can't tell" };

const HINDI: Record<VerdictKind, string> = {
  likely_fake: "यह स्क्रीनशॉट नकली लगता है। इस पर भरोसा न करें।",
  suspicious: "यह स्क्रीनशॉट संदिग्ध है। भरोसा करने से पहले जाँच लें।",
  no_problems: "कोई गड़बड़ी नहीं मिली। फिर भी अपने खाते में पैसे देख लें।",
  not_paid: "भुगतान पूरा नहीं हुआ है। अभी सामान न दें।",
  inconclusive: "पक्का नहीं कहा जा सकता। असली स्क्रीनशॉट माँगें।",
};

function Result({ a, onAgain }: { a: Analysis; onAgain: () => void }) {
  const findings = a.reports.flatMap(r => r.findings).sort((x, y) => rank(y) - rank(x));
  const shown = findings.filter(f => f.strength !== "info");
  const notes = findings.filter(f => f.strength === "info");
  const [all, setAll] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const v = a.verdict;
  const num = (f: Finding) => shown.indexOf(f) + 1;
  const when = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return (
    <div className="result" data-testid="result" data-verdict={v.kind} data-screen={a.screen} data-findings={findings.map(f => f.id).join(",")}>
      <p className="print-only report-head">ScreenProof report · checked {when} · on-device</p>
      <aside className="col-shot rise">
        <div className="phone">
          <img src={a.imageUrl} alt="The checked screenshot" />
          <svg viewBox={`0 0 ${a.width} ${a.height}`} preserveAspectRatio="none">
            {findings.flatMap(f => f.boxes.map((b, i) => (
              <rect key={f.id + i} x={b.x - 8} y={b.y - 8} width={b.w + 16} height={b.h + 16} rx={14}
                className={"mark " + f.strength + (active === f.id ? " on" : active ? " dim" : "")} />
            )))}
          </svg>
          {shown.map(f => f.boxes.slice(0, 1).map(b => (
            <button key={f.id} className={"pin " + f.strength + (active === f.id ? " on" : "")} aria-label={`Reason ${num(f)}`}
              style={{ left: `${(Math.max(0, b.x - 8) / a.width) * 100}%`, top: `${(Math.max(0, b.y - 8) / a.height) * 100}%` }}
              onClick={() => setActive(active === f.id ? null : f.id)}>{num(f)}</button>
          )))}
        </div>
        {shown.length > 0 && <p className="hint muted no-print">Tap a reason or a number to see where it is</p>}
      </aside>

      <div className="col-main">
        <section className={"verdict rise " + v.kind}>
          <div className="v-top">
            <VerdictIcon kind={v.kind} />
            <div>
              <span className="v-kicker">Verdict · {/^(One thing|No editing)/.test(v.headline) ? "Something to check" : KIND_WORD[v.kind]}</span>
              <h1>{v.headline}</h1>
              <p className="hindi" lang="hi">{HINDI[v.kind]}</p>
              <p>{a.screen === "payment" ? "Payment screenshot" : a.screen === "chat" ? "Chat screenshot" : "Screenshot"} · checked in {(a.ms / 1000).toFixed(1)} s on this device</p>
            </div>
          </div>
          {v.kind !== "not_paid" && <Meter kind={v.kind} points={v.points} />}
        </section>

        {a.seen && (
          <section className="banner seen rise">
            <RepeatIcon /> <span><b>{a.seen.by === "reference" ? "Seen before." : "Looks like one you checked before."}</b> {a.seen.by === "reference" ? "You checked a payment with this reference number" : "You checked a very similar screenshot"} on {new Date(a.seen.entry.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}. {a.seen.by === "reference" ? "If you were not expecting it again, it may be an old screenshot shown again." : "There was no readable reference number to compare on both, so check whether it is the same one."}</span>
          </section>
        )}

        {a.screen === "payment" && a.facts && <ClaimCard f={a.facts} text={a.lines.map(l => l.text).join("\n")} />}

        {shown.length > 0 && (
          <section className="card reasons rise d1">
            <h2>Why</h2>
            <ol>
              {(all ? shown : shown.slice(0, 3)).map(f => (
                <li key={f.id} className={active === f.id ? "on" : ""} tabIndex={0}
                  onMouseEnter={() => setActive(f.id)} onMouseLeave={() => setActive(null)}
                  onClick={() => setActive(f.id)}
                  onKeyDown={e => (e.key === "Enter" || e.key === " ") && setActive(active === f.id ? null : f.id)}>
                  <span className={"num " + f.strength}>{num(f)}</span>
                  <div>
                    <span className={"tag " + f.strength}>{STRENGTH_WORD[f.strength]}</span>
                    <p className="what">{f.title}</p>
                    <p className="why">{f.why}</p>
                  </div>
                </li>
              ))}
            </ol>
            {shown.length > 3 && !all && <button className="link" onClick={() => setAll(true)}>+ {shown.length - 3} more</button>}
          </section>
        )}

        {notes.map(f => <section key={f.id} className="banner note rise d1"><InfoIcon /> <span><b>Note.</b> {f.title} {f.why}</span></section>)}

        <section className="card checklist rise d2">
          <h2>Evidence checklist</h2>
          <ul>{a.reports.map(r => <CheckRow key={r.check} r={r} />)}</ul>
          <p className="muted small">Screen type: {a.screenReason}</p>
        </section>

        {a.screen === "payment" && <MatchPanel a={a} />}

        <section className="card advice rise d3">
          <h2>What to do</h2>
          <ul>{v.advice.map(t => <li key={t}>{t}</li>)}</ul>
          {a.screen === "payment" && <PoliteMessage />}
          <details className="polite">
            <summary>Already lost money?</summary>
            <p>In India, call the cybercrime helpline <a href="tel:1930">1930</a> as soon as you can, best within the first hour, when the money is most likely to be stopped, or report it at <b>cybercrime.gov.in</b>. Also tell your bank.</p>
            <p>Keep the original screenshot and the chat. "Save report" below keeps this result with them.</p>
          </details>
        </section>

        <div className="actions no-print">
          <button className="primary" onClick={onAgain}>{"Check another screenshot"}</button>
          <button className="secondary" onClick={() => print()}><SaveIcon /> Save report</button>
        </div>
      </div>
    </div>
  );
}

function rank(f: Finding) { return { strong: 3, medium: 2, weak: 1, info: 0 }[f.strength]; }

/** Risk meter: evidence points on a scale; zones match the verdict rules (2 = suspicious, 3+ = likely fake). */
function Meter({ kind, points }: { kind: VerdictKind; points: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(points), 60); return () => clearTimeout(t); }, [points]);
  // Place the needle inside the zone its verdict belongs to (zones: 0-1, 2, 3+ points)
  const STOPS = [0.08, 0.22, 0.415, 0.6, 0.72, 0.84, 0.95];
  const pos = STOPS[Math.min(Math.round(shown), STOPS.length - 1)];
  return (
    <div className={"meter " + kind} aria-label={`Evidence points: ${points}`}>
      <div className="track">
        <span className="z ok" /><span className="z warn" /><span className="z bad" />
        {kind !== "inconclusive" && <span className="needle" style={{ left: `calc(${pos * 100}% - ${pos * 14}px)` }} />}
      </div>
      <div className="labels"><span>No problems</span><span>Suspicious</span><span>Likely fake</span></div>
      <p className="m-note">{kind === "inconclusive" ? "Not enough clear text to judge. Try the original screenshot instead of a forwarded copy." : `Evidence points: ${points}. Strong signs count 3, warning signs 2, small signs 1.`}</p>
    </div>
  );
}

function CheckRow({ r }: { r: CheckReport }) {
  const flagged = r.findings.some(f => f.strength !== "info");
  const state = r.status === "not_built" ? "soon" : flagged ? "flag" : r.status === "limited" || r.status === "skipped" ? "limited" : "pass";
  const label = { soon: "Not used yet", flag: "Found a problem", limited: "Couldn't check much", pass: "Passed" }[state];
  return (
    <li className={"check " + state}>
      <span className="ck-icon">{state === "pass" ? <CheckIcon /> : state === "flag" ? <AlertIcon /> : state === "soon" ? <ClockIcon /> : <DashIcon />}</span>
      <div>
        <div className="ck-head"><b>{r.name}</b><span className="st">{label}</span></div>
        <p>{r.note}</p>
      </div>
    </li>
  );
}

const MESSAGES = [
  { lang: "en", name: "English", text: "Hello, I can't see this payment in my account yet. Please open your payment app and send me the UPI reference number. I will confirm as soon as the money arrives. Thank you." },
  { lang: "hi", name: "हिन्दी", text: "नमस्ते, यह भुगतान अभी मेरे खाते में नहीं दिख रहा है। कृपया अपना पेमेंट ऐप खोलकर मुझे UPI रेफरेंस नंबर भेज दीजिए। पैसे आते ही पुष्टि कर दी जाएगी। धन्यवाद।" },
];

/** A message that asks, and accuses nobody: our checks can be wrong, and the person may be honest. */
function PoliteMessage() {
  const [pick, setPick] = useState(0), [copied, setCopied] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    box.current!.select();                         // if copying is not allowed (plain http), the text is at least selected
    try { await navigator.clipboard.writeText(MESSAGES[pick].text); setCopied(true); } catch { setCopied(document.execCommand("copy")); }
  };
  return (
    <details className="polite no-print">
      <summary>Money not there? Send a polite message</summary>
      <div className="langs">{MESSAGES.map((m, i) => <button key={m.lang} lang={m.lang} aria-pressed={i === pick} onClick={() => { setPick(i); setCopied(false); }}>{m.name}</button>)}</div>
      <textarea ref={box} readOnly rows={4} lang={MESSAGES[pick].lang} value={MESSAGES[pick].text} aria-label="Message" />
      <button className="secondary" onClick={copy}>{copied ? "Copied" : "Copy message"}</button>
    </details>
  );
}

/** A real payment to somebody else, or of another amount, passes every check. Only the user knows what they expect. */
const ME_KEY = "screenproof.me";   // the user's own names and UPI IDs, kept on this device only
function ClaimCard({ f, text }: { f: Facts; text: string }) {
  const rows = [[f.received ? "Received from" : "Paid to", f.who], ["Amount", f.amount && "Rs " + f.amount], ["When", f.when]];
  const [bill, setBill] = useState(""), [me, setMe] = useState(() => localStorage.getItem(ME_KEY) ?? "");
  const billNum = parseFloat(bill.replace(/,/g, "")), c = checkExpected(f, text, { bill: Number.isFinite(billNum) ? billNum : null, me });
  const shown = f.amount && "Rs " + f.amount, rs = (n: number) => "Rs " + n.toLocaleString("en-IN");
  return (
    <section className="card claim rise d1" data-testid="claim">
      <h2>Is this your payment?</h2>
      {f.received && <p className="bad">This screen shows money that came <b>in</b> to the phone's owner, not money paid to you.</p>}
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || <span className="muted">Not clear: look at the screenshot</span>}</dd></div>)}</dl>
      <p className="muted">Compare the name, amount and time with what you expect. A genuine screenshot of a payment to someone else has no mistakes to find.</p>
      <div className="expect">
        <label>Bill amount (Rs)<input inputMode="decimal" value={bill} onChange={e => setBill(e.target.value)} placeholder="e.g. 4500" data-testid="bill" /></label>
        <label>Your name or UPI ID <span className="muted">(saved on this device; separate several with commas)</span>
          <input value={me} onChange={e => { setMe(e.target.value); localStorage.setItem(ME_KEY, e.target.value); }} placeholder="e.g. Ravi General Store, ravistore@okaxis" data-testid="me" /></label>
      </div>
      <div aria-live="polite" data-testid="expect">
        {c.amount === "same" && <p className="ok">The amount matches the bill.</p>}
        {c.amount === "less" && <p className="bad">The screenshot shows {shown}, but the bill is {rs(billNum)}: {rs(billNum - parseFloat(f.amount!.replace(/,/g, "")))} short.</p>}
        {c.amount === "more" && <p className="warn">The screenshot shows {shown}, more than the bill ({rs(billNum)}). If you are asked to return the difference, wait until the full amount is in your own account: this is a common trick.</p>}
        {c.payee === "you" && <p className="ok">Paid to you: the name or UPI ID matches what you saved.</p>}
        {c.payee === "other" && <p className="bad">Paid to "{f.who}", not to the name or UPI ID you saved. A genuine payment to someone else is a common trick.</p>}
        {c.payee === "unclear" && <p className="muted">Who was paid couldn't be read clearly: check it on the screenshot.</p>}
      </div>
    </section>
  );
}

function MatchPanel({ a }: { a: Analysis }) {
  const [text, setText] = useState("");
  const [res, setRes] = useState<MatchResult | null>(null);
  return (
    <section className={"card match rise d3" + (res ? "" : " no-print")}>
      <h2>Did the money really arrive?</h2>
      <p className="muted">Paste your own bank SMS or UPI notification. ScreenProof compares it with the screenshot{a.claim.ref ? ` (reference ${a.claim.ref})` : ""}. It stays on this device.</p>
      <textarea value={text} onChange={e => setText(e.target.value)} rows={3} placeholder="e.g. Rs.45.00 credited to your a/c ... UPI Ref no 412345678901" data-testid="sms" />
      <button className="secondary no-print" onClick={() => setRes(matchPayment(a.claim, parseReceived(text)))}>Compare</button>
      {res && <MatchMessage r={res} />}
    </section>
  );
}

function MatchMessage({ r }: { r: MatchResult }) {
  switch (r.kind) {
    case "found": return <p className="ok" data-testid="match">Found in your payments{r.payment.amount !== null ? `: Rs ${r.payment.amount}` : ""}. The money arrived.</p>;
    case "outgoing": return <p className="bad" data-testid="match">This reference number is in a message about money going <b>out</b> of your account, not coming in. It is not a payment to you.</p>;
    case "amount_differs": return <p className="bad" data-testid="match">The reference number is in your payments, but the amount you received (Rs {r.payment.amount}) is different from the screenshot.</p>;
    case "amount_only": return <p className="warn" data-testid="match">A payment of the same amount arrived, but the reference number couldn't be matched. Check the time and sender.</p>;
    case "not_found": return <p className="bad" data-testid="match">Not found in the messages you pasted. Don't hand over goods until the money shows in your own account.</p>;
    case "nothing_to_match": return <p className="muted" data-testid="match">Paste at least one bank SMS or notification first.</p>;
  }
}

/* ---------------- Icons ---------------- */

const I = (d: string, extra?: React.ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} />{extra}</svg>
);
function Logo() {
  return <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs><rect x="6" y="1.5" width="20" height="29" rx="5" fill="url(#lg)" /><rect x="9" y="5.5" width="14" height="18" rx="2" fill="#eef2ff" /><path d="M12 14.8l2.6 2.6 5.2-5.6" stroke="#16a34a" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
const UploadIcon = () => <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M12 15V8m-3 3l3-3 3 3" /></svg>;
const LockIcon = () => I("M7 11V8a5 5 0 0110 0v3M5.5 11h13v9.5h-13z");
const BoltIcon = () => I("M13 2L4.5 13.5H12L11 22l8.5-11.5H12z");
const EyeIcon = () => I("M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z", <circle cx="12" cy="12" r="3" />);
const ImageIcon = () => I("M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4", <circle cx="15.5" cy="8.5" r="1.5" />);
const ClockIcon = () => I("M12 7v5l3 2", <circle cx="12" cy="12" r="9" />);
const HashIcon = () => I("M5 9h14M5 15h14M10 4L8 20M16 4l-2 16");
const ChatIcon = () => I("M4 5h16v11H9l-5 4z");
const PhoneIcon = () => I("M8 2.5h8a2 2 0 012 2v15a2 2 0 01-2 2H8a2 2 0 01-2-2v-15a2 2 0 012-2zM11 18.5h2");
const RepeatIcon = () => I("M17 2l3 3-3 3M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 01-4 4H4");
const SparkIcon = () => I("M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z");
const InfoIcon = () => I("M12 11v6M12 7.5v.5", <circle cx="12" cy="12" r="9" />);
const SaveIcon = () => I("M12 3v12m-4-4l4 4 4-4M5 21h14");
const CheckIcon = () => I("M5 12.5l4.5 4.5L19 7.5");
const AlertIcon = () => I("M12 8v5m0 3.5v.5");
const DashIcon = () => I("M7 12h10");
function VerdictIcon({ kind }: { kind: string }) {
  const p = { likely_fake: "M8 8l8 8M16 8l-8 8", suspicious: "M12 7v6m0 3.5v.5", no_problems: "M7 12.5l3 3 7-7", not_paid: "M12 7v5.5l3.5 2", inconclusive: "M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5m0 2.5v.5" }[kind];
  return <svg className="vicon" width="52" height="52" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d={p} strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>;
}
