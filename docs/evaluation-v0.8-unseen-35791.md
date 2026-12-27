# ScreenProof — accuracy on the synthetic unseen set seed 35791 (25 Dec, app unchanged) (v0.1)

> **In short.** 166 made-up screenshots (70 genuine, 96 with a planted mistake) were checked by the real app in Chrome.
> It caught **91.7%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **95.2%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 35791 · 2026-12-25 · median 2.3 s per image, slowest 5.5 s (3 at a time).

## What was varied
- **Designs:** 3 fictional payment apps + 1 fictional chat app, light and dark (35% dark).
- **Fonts:** Roboto, Segoe UI, Arial, Verdana, Tahoma.
- **Phone sizes:** 720×1600, 1080×2400, 1170×2532 (iPhone-like).
- **Clock:** 24-hour ("14:32") and 12-hour without am/pm ("2:32").
- **When it was checked:** 1 to 120 minutes after the screenshot was taken, on the same day.
- **Date formats:** 8 (e.g. "Thu, 10 Dec 2026, 14:32", "10 Dec, 2:32 pm", "10/12/2026 14:32", "2:32 pm on 10 Dec 2026", "Today, 2:32 pm").
- **How it was saved:** PNG (60%), JPEG quality 85 (20%), WhatsApp-like: half size + JPEG 60 (20%).

## Confusion table (rows = truth, columns = app's verdict)
|  | no_problems | suspicious | likely_fake | not_paid | inconclusive |
|---|---|---|---|---|---|
| genuine | 70 | 0 | 0 | 0 | 0 |
| fake | 8 | 34 | 54 | 0 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 88/96 = **91.7%** (with the right reason: 72.9%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.0%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 14 | 93.3% | 0 |
| logic.weekday_mismatch | 12 | 12 | 100.0% | 0 |
| logic.upi_ref_length | 12 | 11 | 91.7% | 0 |
| logic.amount_mismatch | 12 | 12 | 100.0% | 0 |
| logic.chat_time_backwards | 15 | 15 | 100.0% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |
| retyped | 24 | 0 | 0.0% | 0 |

**Correction (25 Dec):** the "retyped" row above reads 0 because of a counting mistake in evaluate.mjs: the test label was "retyped" but the app names the finding "retyped.patch". The painted patch was in fact found on **10 of 24** cover-and-retype fakes in this set. The verdicts, the catch rate and the false-alarm rate above are not affected; "with the right reason" is a little too low for the same reason. Fixed in evaluate.mjs the same day.

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| jpeg85 | 37 | 85.7% | 0.0% | 0.0% |
| png | 96 | 92.9% | 0.0% | 0.0% |
| whatsapp | 33 | 94.7% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1080x2400 | 47 | 95.8% | 0.0% | 0.0% |
| 720x1600 | 58 | 86.5% | 0.0% | 0.0% |
| 1170x2532 | 61 | 94.3% | 0.0% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 12h | 92 | 89.1% | 0.0% | 0.0% |
| 24h | 74 | 95.1% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| today-12h | 13 | 87.5% | 0.0% | 0.0% |
| time-on-date | 22 | 84.6% | 0.0% | 0.0% |
| mdy-12h | 12 | 100.0% | 0.0% | 0.0% |
| wd-long-12h | 23 | 86.7% | 0.0% | 0.0% |
| yearless-12h | 9 | 83.3% | 0.0% | 0.0% |
| wd-dmy-24h | 25 | 100.0% | 0.0% | 0.0% |
| numeric-24h | 13 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 14 | 80.0% | 0.0% | 0.0% |
| chat-12h-ampm | 17 | 100.0% | 0.0% | 0.0% |
| chat-24h | 18 | 100.0% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Pretend app 1 | 48 | 93.5% | 0.0% | 0.0% |
| PayLite | 47 | 92.3% | 0.0% | 0.0% |
| QuickWallet | 36 | 83.3% | 0.0% | 0.0% |
| undefined | 35 | 100.0% | 0.0% | 0.0% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| false | 107 | 89.6% | 0.0% | 0.0% |
| true | 59 | 96.6% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Verdana | 32 | 100.0% | 0.0% | 0.0% |
| Roboto | 35 | 84.2% | 0.0% | 0.0% |
| Arial | 36 | 94.7% | 0.0% | 0.0% |
| Tahoma | 28 | 86.7% | 0.0% | 0.0% |
| Segoe UI | 35 | 90.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-time-after-clock-10.png | fake | no_problems | logic.time_after_clock | — | png, 1170x2532, clock 12h, today-12h |
| fake-ref-length-03.jpg | fake | no_problems | logic.upi_ref_length | — | whatsapp, 720x1600, clock 24h, wd-long-12h |
| fake-retyped-01.jpg | fake | likely_fake | retyped | retyped.patch, logic.amount_mismatch | jpeg85, 720x1600, clock 12h, numeric-24h |
| fake-retyped-02.png | fake | likely_fake | retyped | logic.amount_mismatch | png, 720x1600, clock 12h, yearless-12h |
| fake-retyped-03.png | fake | likely_fake | retyped | retyped.patch, logic.amount_mismatch | png, 720x1600, clock 24h, wd-long-12h |
| fake-retyped-04.png | fake | no_problems | retyped | logic.old_payment | png, 720x1600, clock 12h, time-on-date |
| fake-retyped-05.png | fake | likely_fake | retyped | logic.amount_mismatch | png, 1170x2532, clock 24h, wd-dmy-24h |
| fake-retyped-06.png | fake | likely_fake | retyped | retyped.patch, retyped.patch | png, 1080x2400, clock 12h, wd-long-12h |
| fake-retyped-07.jpg | fake | likely_fake | retyped | retyped.patch, retyped.patch | jpeg85, 1080x2400, clock 12h, numeric-24h |
| fake-retyped-08.jpg | fake | likely_fake | retyped | logic.amount_mismatch | jpeg85, 1170x2532, clock 24h, mdy-12h |
| fake-retyped-09.png | fake | likely_fake | retyped | retyped.patch, logic.amount_mismatch | png, 1170x2532, clock 12h, time-on-date |
| fake-retyped-10.png | fake | likely_fake | retyped | retyped.patch, logic.amount_mismatch | png, 1080x2400, clock 12h, yearless-12h |
| fake-retyped-11.jpg | fake | likely_fake | retyped | logic.amount_mismatch | whatsapp, 720x1600, clock 24h, today-12h |
| fake-retyped-12.jpg | fake | no_problems | retyped | logic.old_payment | jpeg85, 720x1600, clock 12h, yearless-12h |
| fake-retyped-13.jpg | fake | likely_fake | retyped | logic.amount_mismatch | jpeg85, 1170x2532, clock 12h, numeric-24h |
| fake-retyped-14.jpg | fake | likely_fake | retyped | retyped.patch, logic.amount_mismatch | whatsapp, 1080x2400, clock 12h, wd-long-12h |
| fake-retyped-15.png | fake | no_problems | retyped | logic.old_payment | png, 720x1600, clock 24h, time-on-date |
| fake-retyped-16.png | fake | likely_fake | retyped | retyped.patch, retyped.patch | png, 1170x2532, clock 24h, time-on-date |
| fake-retyped-17.jpg | fake | likely_fake | retyped | logic.amount_mismatch | jpeg85, 1080x2400, clock 24h, wd-dmy-24h |
| fake-retyped-18.jpg | fake | no_problems | retyped | logic.old_payment | jpeg85, 720x1600, clock 12h, dmy-12h |
| fake-retyped-19.jpg | fake | no_problems | retyped | logic.old_payment | jpeg85, 1080x2400, clock 12h, dmy-12h |
| fake-retyped-20.png | fake | no_problems | retyped | logic.old_payment | png, 1170x2532, clock 12h, wd-long-12h |
| fake-retyped-21.jpg | fake | suspicious | retyped | retyped.patch | jpeg85, 1080x2400, clock 12h, time-on-date |
| fake-retyped-22.png | fake | likely_fake | retyped | logic.amount_mismatch | png, 720x1600, clock 12h, time-on-date |
| fake-retyped-23.jpg | fake | likely_fake | retyped | logic.amount_mismatch | jpeg85, 1080x2400, clock 12h, wd-dmy-24h |
| fake-retyped-24.png | fake | suspicious | retyped | retyped.patch, logic.old_payment | png, 1170x2532, clock 24h, mdy-12h |
