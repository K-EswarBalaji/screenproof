# ScreenProof — accuracy on the synthetic unseen test set (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **91.7%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **95.7%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 88001 · 2026-12-18 · median 5.5 s per image, slowest 9.1 s (3 at a time).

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
| genuine | 69 | 0 | 0 | 0 | 1 |
| fake | 6 | 31 | 35 | 0 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 66/72 = **91.7%** (with the right reason: 91.7%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.7%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 13 | 86.7% | 0 |
| logic.weekday_mismatch | 12 | 10 | 83.3% | 0 |
| logic.upi_ref_length | 12 | 12 | 100.0% | 0 |
| logic.amount_mismatch | 12 | 12 | 100.0% | 0 |
| logic.chat_time_backwards | 15 | 13 | 86.7% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| png | 91 | 88.5% | 0.0% | 0.0% |
| whatsapp | 26 | 100.0% | 0.0% | 3.8% |
| jpeg85 | 25 | 100.0% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1170x2532 | 55 | 92.9% | 0.0% | 1.8% |
| 1080x2400 | 43 | 95.0% | 0.0% | 0.0% |
| 720x1600 | 44 | 87.5% | 0.0% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 24h | 63 | 96.9% | 0.0% | 1.6% |
| 12h | 79 | 87.5% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| yearless-12h | 7 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 15 | 100.0% | 0.0% | 0.0% |
| today-12h | 10 | 80.0% | 0.0% | 0.0% |
| wd-long-12h | 18 | 80.0% | 0.0% | 0.0% |
| time-on-date | 14 | 100.0% | 0.0% | 0.0% |
| mdy-12h | 14 | 100.0% | 0.0% | 0.0% |
| numeric-24h | 15 | 87.5% | 0.0% | 0.0% |
| wd-dmy-24h | 14 | 100.0% | 0.0% | 0.0% |
| chat-12h-ampm | 13 | 75.0% | 0.0% | 0.0% |
| chat-24h | 22 | 90.9% | 0.0% | 4.5% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| QuickWallet | 39 | 95.7% | 0.0% | 0.0% |
| PayLite | 31 | 93.3% | 0.0% | 0.0% |
| Pretend app 1 | 37 | 89.5% | 0.0% | 0.0% |
| undefined | 35 | 86.7% | 0.0% | 2.9% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| true | 55 | 92.6% | 0.0% | 1.8% |
| false | 87 | 91.1% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Segoe UI | 22 | 100.0% | 0.0% | 0.0% |
| Verdana | 33 | 100.0% | 0.0% | 0.0% |
| Tahoma | 34 | 90.5% | 0.0% | 0.0% |
| Arial | 33 | 76.5% | 0.0% | 3.0% |
| Roboto | 20 | 100.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-time-after-clock-13.png | fake | no_problems | logic.time_after_clock | — | png, 1170x2532, clock 12h, numeric-24h |
| fake-time-after-clock-15.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 12h, today-12h |
| fake-weekday-02.png | fake | no_problems | logic.weekday_mismatch | logic.old_payment | png, 720x1600, clock 24h, wd-long-12h |
| fake-weekday-06.png | fake | no_problems | logic.weekday_mismatch | — | png, 1170x2532, clock 12h, wd-long-12h |
| fake-chat-order-07.png | fake | no_problems | logic.chat_time_backwards | — | png, 1080x2400, clock 12h, chat-12h-ampm |
| fake-chat-order-14.png | fake | no_problems | logic.chat_time_backwards | — | png, 720x1600, clock 12h, chat-24h |
