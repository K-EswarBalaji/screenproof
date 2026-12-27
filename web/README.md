# ScreenProof app (v0.1)

ScreenProof checks a payment or chat screenshot for signs that it was edited or made up. It runs on the phone: the screenshot is never uploaded.

## What v0.1 does

| Step / check | Status in v0.1 |
|---|---|
| A. Quality gate: file type, JPEG compression level, phone size, editing app named in the file, AI mark (IPTC / C2PA) in the file | Working |
| B. Recognise the screen (payment, chat, unknown) | Working |
| C. Read the text on the phone (Tesseract.js), with the **golden rule**: rules never fire on unclear text | Working |
| Check 1: Edit finder (AI) | Trained and tested, left out: on whole screens it caught 13% of typed edits (PNG) and almost nothing on WhatsApp copies or copied text. See `../training/` |
| Check 2: Layout: are the title, status word and amount centred as on a real receipt (Google Pay, PhonePe, BHIM) | Working, weak sign only: learnt from just 16 real screenshots. Font check not built |
| Check 2b: Painted over and retyped: looks around the amount, date and time for a painted patch (a rectangle with four straight edges just around that one detail, in a colour slightly off from the background) | Working, medium sign (added 24 Dec 2026). Misses a patch painted in exactly the background colour |
| Check 3: Phone and drawing: screen size, computer screenshot, coloured (ClearType) text edges | Working (coloured-edge threshold is experimental) |
| Check 4: Logic: time later than the clock, wrong weekday, impossible or future date, UPI reference not 12 digits or made up, headline amount vs details, amount in words vs digits, day in the reference number (small hint), chat times going backwards, old payment note. A payment that is pending, processing or failed gets its own verdict, "Not a completed payment" | Working |
| D-E. Points (strong 3 / medium 2 / weak 1), verdict, red boxes, reasons, advice | Working |
| F. Match with my received payments (paste bank SMS; money in only, balance ignored), bill amount and own name/UPI ID compared with the screenshot, seen-before memory, common excuses | Working |
| Share from WhatsApp (Web Share Target) and offline use (service worker) | Built; needs HTTPS hosting to test on a phone |

## Run it

```
npm install          # first time only
npm run dev          # http://localhost:5173 on this computer
npm run phone        # builds the finished app and serves it to phones on the same Wi-Fi (run again after a code change)
```

On a phone over plain Wi-Fi (http), checking works, but "Add to home screen" and Share need the site to be hosted on HTTPS.

## Put it online (not done yet: only with the owner's approval)

`npm run build` makes `dist/` (about 47 MB, mostly the text reader; nothing private). Any free static host works if it serves the site at the **root** of its address, because the app, its offline helper and its install file use paths that start with `/`:

- **Netlify** (recommended): free account, "Add new site" -> "Deploy manually", drag the `dist` folder in. It reads `dist/_headers`, so the security rule is also sent as a header. Address: `https://<name>.netlify.app`.
- **Cloudflare Pages**: also reads `_headers`; upload `dist` the same way.
- **GitHub Pages** at `<user>.github.io/screenproof/` does **not** work as built (a sub-folder address). shortcut: root-only paths; switch to relative paths and a `base` setting if a sub-folder host is ever needed.

After it is online, test on a phone: "Add to home screen", Share -> ScreenProof from WhatsApp, airplane mode (offline), and the time per check.

## Tests

```
npm run privacy      # records all network traffic, plants code that tries to leak data, checks offline use
node scripts/seen-check.mjs samples/fresh   # seen-before memory: different screenshots and compressed copies
npm test             # 107 unit tests for the rules, layout check, quality gate, memory, payment match and verdict
npm run samples      # makes SamplePay / SampleChat test screenshots in samples/out (genuine and planted mistakes)
npm run e2e          # builds the site, checks every sample in Chrome, tests payment match, bill and own-name
                     # checks, memory, keyboard use and the too-large-picture guard (22 tests);
                     # saves result screenshots to ../docs/screenshots
npm run evaluate     # accuracy: 142 varied synthetic screenshots -> ../docs/evaluation-v0.1.md
WORDS=1 node scripts/ocr-dump.mjs samples/testset/x.png   # debug: what the text reader saw (with word confidences)
```

The samples are drawn by Chrome with grey text smoothing, like a phone. `fake-computer-drawn.png` keeps Windows' coloured text edges on purpose, and the phone-and-drawing check catches it. SamplePay and SampleChat are fictional apps made for testing; they copy no real app.

## Accuracy (synthetic screenshots only)

| Test set | Genuine flagged (false alarms) | Fakes caught | Right when it answers |
|---|---|---|---|
| Development set (seed 2026, used while tuning) | 0 / 70 | 68 / 72 (94%) | 97% |
| Second set (seed 777; one bug it revealed was then fixed) | 0 / 70 | 64 / 72 (89%) before the fix, 65 / 72 (90%) after | 94%, then 95% |
| Unseen set (seed 90210; run once) | 0 / 70 | 66 / 72 (92%) | 96% |
| Unseen set (seed 31415; led to the 'time of checking' clock rule) | 0 / 70 | 60 / 72 (83%) | 92% |
| Unseen set (seed 27182; run once) | 0 / 70 | 69 / 72 (96%) | 98% |
| Unseen set (seed 16180; its false alarm led to the double-check step) | 1 / 70 | 66 / 72 (92%) | 95% |
| Two unseen sets together (seeds 57721 and 14142; run once) | 0 / 140 | 136 / 144 (94%) | 97% |
| Unseen set (seed 60221; run once on 17 Dec) | 0 / 70 | 66 / 72 (92%) | 96% |
| Unseen set (seed 73303; run once on 18 Dec; its misses led to the rupee-sign fix) | 0 / 70 | 61 / 72 (85%) | 92% |
| Unseen set (seed 88001; run once, after the fix) | 0 / 70 | 66 / 72 (92%) | 96% |
| Unseen set (seed 50417; run once on 22 Dec; its misses led to the chat-time re-read) | 0 / 70 | 69 / 72 (96%) | 98% |
| Unseen set (seed 61829; run once, after the fixes) | 0 / 70 | 71 / 72 (99%) | 99% |
| **Final test: three new unseen sets (seeds 23121, 40961 and 91733; run once on 23 Dec, nothing changed after)** | **0 / 210** | **212 / 216 (98%)** | **99%** |
| **Ten newest unseen sets together (60221 onwards, plus 57721 and 14142)** | **0 / 700** | **681 / 720 (95%)** | |
| **Blind test on real screenshots (24 Dec; 5 edited, 15 honest copies; unchanged app)** | **0 / 15** | **0 / 5** | |
| **Unseen set with cover-and-retype fakes (seed 80513; 24 Dec, after the painted-patch check; run once)** | **0 / 70** | **85 / 96 (89%)**; cover-and-retype: 18 / 24 | |
| Unseen set (seed 35791; 25 Dec, app unchanged; run once) | 0 / 70 | 88 / 96 (92%); cover-and-retype: 18 / 24 | |
| **Twelve newest unseen sets together (the ten above plus 80513 and 35791; the number shown in the app)** | **0 / 840** | **854 / 912 (94%)** | |

From seed 27182 on, each screenshot is checked 1 to 120 minutes after it was "taken". A 12-hour clock is easier to interpret then, so this set is not directly comparable with the older ones. The layout check was added later and does not apply to the fictional apps in these sets.

Real screenshots: 0 of 16 (Google Pay, PhonePe and BHIM) raised a warning; 15 got "no problems" and 1 "can't tell" (since 24 Dec evening 13 and 3, because an unread amount now gives "can't tell"). 5 of them were also sent through WhatsApp and checked as received: 0 warnings, all "no problems" (one copy was first not recognised as a payment, because compression hid the ₹ sign; "reference number" now counts as a payment word). 21 real images in all: still too few for a rate.

**Blind test (24 Dec), details in [docs/blind-test-2026-12-24.md](../docs/blind-test-2026-12-24.md).** 5 real screenshots with a different amount pasted over the real one, plus 15 copies re-saved, resized or colour-shifted. The unchanged app: 0 of 15 honest copies warned, **0 of 5 edits caught**. Cause: the amount wasn't read (the ₹ sign looks like a 2 or 3 to the reader). Fixed afterwards: the big amount's drawn shapes are counted to tell the sign from a digit (amount now read on 8 of the 16 earlier real screenshots instead of 3, and on all 15 honest copies), Google Pay's big amount is compared with its "Payment of ₹… completed" sentence, and an unread amount is said out loud (since the evening of 24 Dec: "Can't tell: the amount couldn't be read"). Later the same day the bill-amount box was made to work on PhonePe too (amount found on 14 of 16 real screenshots), and the build and test tools were upgraded (Vite 8, Vitest 5, React plugin 6; `npm audit` now finds 0 problems) with identical test answers. The 5 edits are still not caught after the fix: the pasted boxes and test stamps hide the numbers. The three final-test sets (426 made-up screenshots) gave exactly the same answers after the change: 0 false alarms, 212 of 216 caught.

**Painted-patch check (24 Dec, evening).** A photo editor fakes a screenshot by painting over a detail and typing a new one. The test maker now makes such fakes too (24 per set, on our own fictional apps only): the patch is picked with an eyedropper (exact colour), plain white or black, or a near colour, and the new text uses another font. The new check looks for the patch's four straight edges around the amount, date and time. A text-colour comparison was tried as well and dropped: real app designs use near shades of one colour on purpose, so it warned on 9 of 50 genuine made-up receipts. On the unseen set 80513 the app caught 18 of 24 such fakes: all 11 with a near-colour patch, and 4 that no other rule could catch (changed dates, both amounts changed). The 6 misses all had a patch in exactly the background colour, which leaves no trace. 0 of 70 genuine screenshots warned. The three final-test sets gave exactly the same answers, and on all 41 real pictures (16 genuine, 5 WhatsApp copies, 20 blind-test pictures) the check found nothing. Also changed: when the amount on a payment screen can't be read, the answer is now "Can't tell" instead of a green "No problems found". 3 of the 16 real screenshots get it now (was 1); 4 of the 5 blind-test edits get it instead of a green answer. The cover-and-retype fakes come from the same test maker as the check, so these numbers flatter it; the clean blind test with real photo-editor edits is the real measure.

**Third look at how others work (24 Dec, night).** Read: a 2026 thesis on forged financial screenshots (ELA + OCR + metadata, about 404 images, perfect score; it warns that made-up data flatters results), document-tampering research (DocTamper, CVPR 2023: JPEG block-grid breaks), and how ScamDekho and a fintech blog describe their checkers (app layout, font and component consistency, known fake templates, reference format; false alarms on cropped, compressed and dark-mode screenshots and after app redesigns). Checked here: 48 cropped copies of the 16 real screenshots (no status bar, bottom cut, edges trimmed) gave 0 false alarms (39 no problems, 9 can't tell). Not adopted: JPEG block-grid checks (flat app backgrounds compress to flat colour, so a patch leaves no grid trace there), a shared database of fake templates (would mean uploading screenshots), and a font-size check (only 16 real screenshots to learn from, and app redesigns would break it). Advice sharpened: never send money back because of a screenshot; call 1930 within the first hour if possible. Untested: real dark-mode screenshots and phones with large display text.

**Public data and fresh real screenshots (25 Dec).** Searched Kaggle, GitHub, Hugging Face and Roboflow: no public set of real or edited UPI payment screenshots (GitHub projects ship only a few demo pictures with no licence; STFD still needs a password). Ran the app on 400 unseen real Android screenshots of other apps from MobileViews (MIT): 1 false alarm (a crypto price list: "$1.00", "1.57%" read as chat times going backwards). Fixed in recognise.ts and logic.ts (a time may not follow a digit/comma/dot/currency sign or end in %), with tests; after: 0 / 400, 41 real pictures unchanged, 592 answers on 23121, 40961, 91733 and 35791 identical. Also fixed evaluate.mjs, which counted the painted-patch check as 0 (label "retyped" vs finding "retyped.patch"; the real figure was 10 / 24 on both 80513 and 35791). Tried a lower patch-edge limit (8): fewer patches found on the dev set, so reverted.

**New real screenshots (26 Dec).** 8 from the user's phone (7 Google Pay/PhonePe, 1 SMS; 4 dark mode), scored first on the unchanged app: 0 of 8 warned, 5 no problems, 3 can't tell (2 unread amounts, and the SMS, correctly unknown). Fixes in analyze.ts: a first read that isn't a number ("3/0" for 70) has no say in the shape count, and when the big number is skipped the strip under "To <name>" is read again (`readStrip`). After: 7 of 7 amounts read, the 16 earlier screenshots give 14 no problems and 2 can't tell; 592 answers on 23121, 40961, 91733 and 35791 identical.

**Test made by someone else (27 Dec).** Kaggle `rupeshrbih/fih26-s6-documents` (CC BY-NC-SA 4.0, synthetic): 40,740 UPI screenshots with labels and the bank ledger; `training/fetch_fih26.py` samples it. 3,082 of 14,659 "valid" rows have no ledger payment (undetected fakes), so genuine = matched to the ledger. Seed 2, 120 + 120: 0 / 120 warned and 9 / 120 caught before, 0 / 120 and **24 / 120** after the new `layout.amount_off_centre` rule (changed amounts 0 -> 15 of 24). The rule was written on seed 1; 2 of the 240 pictures are in both samples. 56 of the 120 fakes are unaltered pictures (reused or paid to someone else). **Same day, further changes:** `layout.no_date` (date wiped out), an old-payment headline, "Money sent" / UPI-ID lines count as payment signs, and `afterRupeeSign` for 620 read as 3620 (two bars: 461 of 464 signs, 0 of 497 digits 2/3/7). Final version on unseen seed 5 (earlier samples removed): 0 / 114 warned, **31 / 113 (27%)** caught, changed amounts 14 / 21, 15 more shown as an old payment. Seeds 3 and 4, on in-between versions: 32 / 116 and 34 / 112 caught, 0 / 117 warned both times. Known gap: a clock cut off in a tilted photo. Seeds 1 to 5 are used up: score the next rule on a new one.

Varied: 3 fictional payment designs plus a chat app, light and dark, 5 fonts, 3 phone sizes, 12- and 24-hour clocks, 8 date formats, PNG, JPEG and WhatsApp-like compression. These are **not** real-world numbers: those need real screenshots. Some of the remaining misses are on purpose. A 12-hour clock without am/pm ("10:27") could be morning or evening. Unless the time of checking settles it, the time rule stays silent instead of risking a false accusation.

## Privacy

The screenshot is never sent anywhere. A Content Security Policy (set in `vite.config.ts`) makes the browser block contact with any other website. In `npm run privacy`, planted code got data out 6 of 6 ways without the rule and 0 of 6 with it. The rule applies to the built app, not to `npm run dev`. It is in the page and in `dist/_headers`; other hosts need the same header set by hand so it also covers `sw.js`. It does not protect against a modified copy of the app on another website, or a page tampered with over plain http.

## Accessibility

Checked with axe-core (WCAG 2 A and AA rules) on the start and result pages, phone and laptop sizes, light and dark: no problems after two colour fixes (23 Dec). The whole app works with the keyboard (the drop area takes focus; Enter opens the file chooser), and animations stop when the phone asks for reduced motion. Not yet tried with a real screen reader.

## Lessons from building it

- **Mostly white screens have nearly the same small fingerprint.** The first seen-before memory (9 x 8 grid) treated 7.5% of different test screenshots as the same. Now two readable reference numbers decide it; the picture (32 x 64 grid) is compared only when a number is missing, and never across different amounts. On 142 different screenshots: 0 wrong warnings. On 40 compressed copies: 40 recognised.

- **The golden rule applies to the value, not the whole line.** One unclear word ("today?") in a chat bubble used to hide a perfectly read time. Rules now check the confidence of the values they use. Unclear times and reference numbers are re-read digits-only at three sizes and trusted only if every read agrees.
- **Dark mode hid the green chat bubbles.** After inverting a dark screen, coloured panels turned mid-grey and the text reader skipped them as pictures. Mid-greys are now lifted to white.
- **Labels often sit above their values** ("UTR" on one line, the number below). Label and value lines are joined before the reference-number and amount rules run.
- **Dates come in many forms.** Year-less ("12 Dec, 2:02 pm"), numeric ("10/12/2026": day/month or month/day) and "2:02 pm on 12 Dec 2026" are read. A rule fires only if it is true under **every** possible reading. A clearly read weekday also settles which reading is meant.

- **The rupee sign confuses the text reader.** It lowers the confidence of the big amount. The amount is therefore re-read digits-only at three sizes and accepted **only if all four reads agree**. On a WhatsApp-compressed screenshot one read turned Rs 45 into "345" while the others said "45": the reads disagreed, so the value was ignored instead of causing a false accusation.
- **"01:59" is a 24-hour clock.** A leading zero never appears on a 12-hour clock, so the time rule can be sure which reading is meant.
- **A 1366 x 768 computer screenshot has the same shape as a 1080 x 1920 phone screen.** Landscape images that aren't an exact phone size are treated as computer screenshots.

## Files

- `src/engine/` — the checker: `quality.ts`, `recognise.ts`, `ocr.ts`, `logic.ts`, `phone.ts`, `memory.ts`, `match.ts`, `weigh.ts`, `layout.ts`, `retyped.ts`, `analyze.ts` (the pipeline)
- `src/App.tsx`, `src/styles.css` — the screens
- `public/sw.js`, `public/manifest.webmanifest` — offline use and Share target
- `scripts/` — asset copy, sample maker, browser test, OCR debug tool
- `tests/` — unit tests
