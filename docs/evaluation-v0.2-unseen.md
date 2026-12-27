# ScreenProof — accuracy on the synthetic unseen set, seed 31415 (made after the rules were fixed, run once) (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **83.3%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **91.5%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 31415 · 2026-12-13 · median 4.7 s per image, slowest 8.8 s (3 at a time).

## What was varied
- **Designs:** 3 fictional payment apps + 1 fictional chat app, light and dark (35% dark).
- **Fonts:** Roboto, Segoe UI, Arial, Verdana, Tahoma.
- **Phone sizes:** 720×1600, 1080×2400, 1170×2532 (iPhone-like).
- **Clock:** 24-hour ("14:32") and 12-hour without am/pm ("2:32").
- **Date formats:** 8 (e.g. "Thu, 10 Dec 2026, 14:32", "10 Dec, 2:32 pm", "10/12/2026 14:32", "2:32 pm on 10 Dec 2026", "Today, 2:32 pm").
- **How it was saved:** PNG (60%), JPEG quality 85 (20%), WhatsApp-like: half size + JPEG 60 (20%).

## Confusion table (rows = truth, columns = app's verdict)
|  | no_problems | suspicious | likely_fake | inconclusive |
|---|---|---|---|---|
| genuine | 70 | 0 | 0 | 0 |
| fake | 12 | 31 | 29 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 60/72 = **83.3%** (with the right reason: 83.3%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.0%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 8 | 53.3% | 0 |
| logic.weekday_mismatch | 12 | 11 | 91.7% | 0 |
| logic.upi_ref_length | 12 | 11 | 91.7% | 0 |
| logic.amount_mismatch | 12 | 10 | 83.3% | 0 |
| logic.chat_time_backwards | 15 | 14 | 93.3% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| png | 84 | 93.5% | 0.0% | 0.0% |
| whatsapp | 30 | 66.7% | 0.0% | 0.0% |
| jpeg85 | 28 | 64.3% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 720x1600 | 61 | 73.5% | 0.0% | 0.0% |
| 1080x2400 | 42 | 88.9% | 0.0% | 0.0% |
| 1170x2532 | 39 | 95.0% | 0.0% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 24h | 74 | 86.1% | 0.0% | 0.0% |
| 12h | 68 | 80.6% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| time-on-date | 18 | 90.0% | 0.0% | 0.0% |
| mdy-12h | 15 | 50.0% | 0.0% | 0.0% |
| wd-dmy-24h | 15 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 13 | 87.5% | 0.0% | 0.0% |
| wd-long-12h | 18 | 91.7% | 0.0% | 0.0% |
| today-12h | 10 | 66.7% | 0.0% | 0.0% |
| numeric-24h | 10 | 50.0% | 0.0% | 0.0% |
| yearless-12h | 8 | 83.3% | 0.0% | 0.0% |
| chat-24h | 19 | 87.5% | 0.0% | 0.0% |
| chat-12h-ampm | 16 | 100.0% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Pretend app 1 | 46 | 90.5% | 0.0% | 0.0% |
| PayLite | 27 | 73.3% | 0.0% | 0.0% |
| QuickWallet | 34 | 76.2% | 0.0% | 0.0% |
| undefined | 35 | 93.3% | 0.0% | 0.0% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| false | 93 | 81.8% | 0.0% | 0.0% |
| true | 49 | 85.7% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Verdana | 27 | 81.3% | 0.0% | 0.0% |
| Segoe UI | 21 | 70.0% | 0.0% | 0.0% |
| Roboto | 24 | 88.9% | 0.0% | 0.0% |
| Tahoma | 34 | 85.0% | 0.0% | 0.0% |
| Arial | 36 | 88.2% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-time-after-clock-03.jpg | fake | no_problems | logic.time_after_clock | — | jpeg85, 720x1600, clock 24h, time-on-date |
| fake-time-after-clock-04.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 24h, today-12h |
| fake-time-after-clock-07.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 12h, mdy-12h |
| fake-time-after-clock-08.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 12h, numeric-24h |
| fake-time-after-clock-09.jpg | fake | no_problems | logic.time_after_clock | — | jpeg85, 720x1600, clock 12h, yearless-12h |
| fake-time-after-clock-10.jpg | fake | no_problems | logic.time_after_clock | — | jpeg85, 1080x2400, clock 12h, numeric-24h |
| fake-time-after-clock-12.jpg | fake | no_problems | logic.time_after_clock | — | whatsapp, 1080x2400, clock 12h, today-12h |
| fake-weekday-05.jpg | fake | no_problems | logic.weekday_mismatch | logic.old_payment | jpeg85, 720x1600, clock 12h, wd-long-12h |
| fake-ref-length-06.jpg | fake | no_problems | logic.upi_ref_length | — | whatsapp, 720x1600, clock 12h, dmy-12h |
| fake-amount-mismatch-01.jpg | fake | no_problems | logic.amount_mismatch | — | whatsapp, 720x1600, clock 24h, numeric-24h |
| fake-amount-mismatch-03.jpg | fake | no_problems | logic.amount_mismatch | — | jpeg85, 1170x2532, clock 24h, mdy-12h |
| fake-chat-order-08.jpg | fake | no_problems | logic.chat_time_backwards | — | whatsapp, 720x1600, clock 24h, chat-24h |
