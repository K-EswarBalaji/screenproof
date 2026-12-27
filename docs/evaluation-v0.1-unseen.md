# ScreenProof — accuracy on the synthetic unseen test set (seed 90210, run once, no changes afterwards) (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **91.7%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **96.5%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 90210 · 2026-12-12 · median 7.9 s per image, slowest 29.1 s (3 at a time).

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
| fake | 5 | 30 | 36 | 1 |

- **Catch rate** (fake → suspicious or likely fake): 66/72 = **91.7%** (with the right reason: 91.7%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.7%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 12 | 80.0% | 0 |
| logic.weekday_mismatch | 12 | 12 | 100.0% | 0 |
| logic.upi_ref_length | 12 | 11 | 91.7% | 0 |
| logic.amount_mismatch | 12 | 12 | 100.0% | 0 |
| logic.chat_time_backwards | 15 | 13 | 86.7% | 1 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| png | 78 | 93.0% | 0.0% | 0.0% |
| jpeg85 | 30 | 100.0% | 0.0% | 0.0% |
| whatsapp | 34 | 81.3% | 0.0% | 2.9% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 720x1600 | 48 | 80.8% | 0.0% | 0.0% |
| 1170x2532 | 46 | 100.0% | 0.0% | 0.0% |
| 1080x2400 | 48 | 95.8% | 0.0% | 2.1% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 24h | 71 | 93.9% | 0.0% | 0.0% |
| 12h | 71 | 89.7% | 0.0% | 1.4% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| wd-long-12h | 24 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 14 | 100.0% | 0.0% | 0.0% |
| time-on-date | 11 | 80.0% | 0.0% | 0.0% |
| numeric-24h | 22 | 91.7% | 0.0% | 0.0% |
| today-12h | 7 | 75.0% | 0.0% | 0.0% |
| wd-dmy-24h | 15 | 90.9% | 0.0% | 0.0% |
| mdy-12h | 6 | 100.0% | 0.0% | 0.0% |
| yearless-12h | 8 | 100.0% | 0.0% | 0.0% |
| chat-12h-ampm | 19 | 71.4% | 0.0% | 5.3% |
| chat-24h | 16 | 100.0% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Pretend app 1 | 39 | 92.3% | 0.0% | 0.0% |
| QuickWallet | 29 | 84.6% | 0.0% | 0.0% |
| PayLite | 39 | 100.0% | 0.0% | 0.0% |
| undefined | 35 | 86.7% | 0.0% | 2.9% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| false | 91 | 90.9% | 0.0% | 0.0% |
| true | 51 | 92.9% | 0.0% | 2.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Tahoma | 28 | 100.0% | 0.0% | 0.0% |
| Verdana | 27 | 85.7% | 0.0% | 0.0% |
| Segoe UI | 32 | 93.3% | 0.0% | 0.0% |
| Roboto | 30 | 86.7% | 0.0% | 0.0% |
| Arial | 25 | 93.3% | 0.0% | 4.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-time-after-clock-07.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 24h, time-on-date |
| fake-time-after-clock-08.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 12h, today-12h |
| fake-time-after-clock-11.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 12h, wd-dmy-24h |
| fake-ref-length-09.jpg | fake | no_problems | logic.upi_ref_length | — | whatsapp, 720x1600, clock 12h, numeric-24h |
| fake-chat-order-11.jpg | fake | inconclusive | logic.chat_time_backwards | — | whatsapp, 1080x2400, clock 12h, chat-12h-ampm |
| fake-chat-order-12.jpg | fake | no_problems | logic.chat_time_backwards | — | whatsapp, 720x1600, clock 24h, chat-12h-ampm |
