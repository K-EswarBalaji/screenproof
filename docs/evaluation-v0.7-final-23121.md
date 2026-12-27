# ScreenProof — accuracy on the synthetic final unseen 23121 (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **97.2%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **98.6%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 23121 · 2026-12-23 · median 3.6 s per image, slowest 6.7 s (3 at a time).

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
| fake | 2 | 32 | 38 | 0 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 70/72 = **97.2%** (with the right reason: 97.2%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.0%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 14 | 93.3% | 0 |
| logic.weekday_mismatch | 12 | 12 | 100.0% | 0 |
| logic.upi_ref_length | 12 | 12 | 100.0% | 0 |
| logic.amount_mismatch | 12 | 12 | 100.0% | 0 |
| logic.chat_time_backwards | 15 | 14 | 93.3% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| jpeg85 | 31 | 100.0% | 0.0% | 0.0% |
| whatsapp | 27 | 94.4% | 0.0% | 0.0% |
| png | 84 | 97.7% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1080x2400 | 57 | 93.1% | 0.0% | 0.0% |
| 720x1600 | 50 | 100.0% | 0.0% | 0.0% |
| 1170x2532 | 35 | 100.0% | 0.0% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 12h | 75 | 94.9% | 0.0% | 0.0% |
| 24h | 67 | 100.0% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| numeric-24h | 20 | 100.0% | 0.0% | 0.0% |
| yearless-12h | 11 | 100.0% | 0.0% | 0.0% |
| today-12h | 13 | 90.0% | 0.0% | 0.0% |
| mdy-12h | 4 | 100.0% | 0.0% | 0.0% |
| time-on-date | 14 | 100.0% | 0.0% | 0.0% |
| wd-dmy-24h | 16 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 11 | 100.0% | 0.0% | 0.0% |
| wd-long-12h | 18 | 100.0% | 0.0% | 0.0% |
| chat-24h | 20 | 88.9% | 0.0% | 0.0% |
| chat-12h-ampm | 15 | 100.0% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Pretend app 1 | 33 | 100.0% | 0.0% | 0.0% |
| PayLite | 36 | 100.0% | 0.0% | 0.0% |
| QuickWallet | 38 | 95.7% | 0.0% | 0.0% |
| undefined | 35 | 93.3% | 0.0% | 0.0% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| true | 44 | 95.0% | 0.0% | 0.0% |
| false | 98 | 98.1% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Verdana | 30 | 100.0% | 0.0% | 0.0% |
| Segoe UI | 25 | 100.0% | 0.0% | 0.0% |
| Tahoma | 35 | 100.0% | 0.0% | 0.0% |
| Roboto | 33 | 95.0% | 0.0% | 0.0% |
| Arial | 19 | 90.9% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-time-after-clock-07.jpg | fake | no_problems | logic.time_after_clock | — | whatsapp, 1080x2400, clock 12h, today-12h |
| fake-chat-order-06.png | fake | no_problems | logic.chat_time_backwards | — | png, 1080x2400, clock 12h, chat-24h |
