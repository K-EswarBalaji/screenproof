# ScreenProof — accuracy on the synthetic unseen set, seed 14142 (run once, rules unchanged since) (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **97.2%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **98.6%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 14142 · 2026-12-13 · median 5.4 s per image, slowest 7.9 s (3 at a time).

## What was varied
- **Designs:** 3 fictional payment apps + 1 fictional chat app, light and dark (35% dark).
- **Fonts:** Roboto, Segoe UI, Arial, Verdana, Tahoma.
- **Phone sizes:** 720×1600, 1080×2400, 1170×2532 (iPhone-like).
- **Clock:** 24-hour ("14:32") and 12-hour without am/pm ("2:32").
- **When it was checked:** 1 to 120 minutes after the screenshot was taken, on the same day.
- **Date formats:** 8 (e.g. "Thu, 10 Dec 2026, 14:32", "10 Dec, 2:32 pm", "10/12/2026 14:32", "2:32 pm on 10 Dec 2026", "Today, 2:32 pm").
- **How it was saved:** PNG (60%), JPEG quality 85 (20%), WhatsApp-like: half size + JPEG 60 (20%).

## Confusion table (rows = truth, columns = app's verdict)
|  | no_problems | suspicious | likely_fake | inconclusive |
|---|---|---|---|---|
| genuine | 69 | 0 | 0 | 1 |
| fake | 2 | 32 | 38 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 70/72 = **97.2%** (with the right reason: 97.2%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.7%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 15 | 100.0% | 0 |
| logic.weekday_mismatch | 12 | 11 | 91.7% | 0 |
| logic.upi_ref_length | 12 | 11 | 91.7% | 0 |
| logic.amount_mismatch | 12 | 12 | 100.0% | 0 |
| logic.chat_time_backwards | 15 | 15 | 100.0% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| png | 89 | 100.0% | 0.0% | 0.0% |
| jpeg85 | 29 | 100.0% | 0.0% | 0.0% |
| whatsapp | 24 | 80.0% | 0.0% | 4.2% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1170x2532 | 53 | 100.0% | 0.0% | 0.0% |
| 1080x2400 | 41 | 100.0% | 0.0% | 0.0% |
| 720x1600 | 48 | 89.5% | 0.0% | 2.1% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 24h | 78 | 97.3% | 0.0% | 0.0% |
| 12h | 64 | 97.1% | 0.0% | 1.6% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| mdy-12h | 8 | 100.0% | 0.0% | 0.0% |
| yearless-12h | 17 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 14 | 100.0% | 0.0% | 0.0% |
| time-on-date | 10 | 75.0% | 0.0% | 0.0% |
| wd-dmy-24h | 15 | 100.0% | 0.0% | 0.0% |
| today-12h | 15 | 100.0% | 0.0% | 6.7% |
| numeric-24h | 8 | 100.0% | 0.0% | 0.0% |
| wd-long-12h | 20 | 92.3% | 0.0% | 0.0% |
| chat-12h-ampm | 13 | 100.0% | 0.0% | 0.0% |
| chat-24h | 22 | 100.0% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| PayLite | 34 | 100.0% | 0.0% | 0.0% |
| QuickWallet | 35 | 100.0% | 0.0% | 2.9% |
| Pretend app 1 | 38 | 90.5% | 0.0% | 0.0% |
| undefined | 35 | 100.0% | 0.0% | 0.0% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| true | 58 | 92.9% | 0.0% | 1.7% |
| false | 84 | 100.0% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Arial | 37 | 100.0% | 0.0% | 0.0% |
| Roboto | 25 | 100.0% | 0.0% | 0.0% |
| Segoe UI | 30 | 90.9% | 0.0% | 3.3% |
| Tahoma | 26 | 91.7% | 0.0% | 0.0% |
| Verdana | 24 | 100.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-weekday-11.jpg | fake | no_problems | logic.weekday_mismatch | logic.old_payment | whatsapp, 720x1600, clock 24h, wd-long-12h |
| fake-ref-length-09.jpg | fake | no_problems | logic.upi_ref_length | — | whatsapp, 720x1600, clock 12h, time-on-date |
