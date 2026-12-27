# ScreenProof — accuracy on the synthetic development set (used while tuning the rules) (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **94.4%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **97.2%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 2026 · 2026-12-12 · median 2.0 s per image, slowest 3.8 s (3 at a time).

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
| fake | 4 | 32 | 36 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 68/72 = **94.4%** (with the right reason: 94.4%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.0%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 12 | 80.0% | 0 |
| logic.weekday_mismatch | 12 | 12 | 100.0% | 0 |
| logic.upi_ref_length | 12 | 12 | 100.0% | 0 |
| logic.amount_mismatch | 12 | 12 | 100.0% | 0 |
| logic.chat_time_backwards | 15 | 14 | 93.3% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| jpeg85 | 34 | 93.3% | 0.0% | 0.0% |
| whatsapp | 24 | 100.0% | 0.0% | 0.0% |
| png | 84 | 93.9% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1080x2400 | 47 | 100.0% | 0.0% | 0.0% |
| 1170x2532 | 44 | 95.5% | 0.0% | 0.0% |
| 720x1600 | 51 | 89.3% | 0.0% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 12h | 79 | 95.1% | 0.0% | 0.0% |
| 24h | 63 | 93.5% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| mdy-12h | 9 | 100.0% | 0.0% | 0.0% |
| wd-long-12h | 18 | 100.0% | 0.0% | 0.0% |
| numeric-24h | 16 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 9 | 100.0% | 0.0% | 0.0% |
| wd-dmy-24h | 18 | 80.0% | 0.0% | 0.0% |
| time-on-date | 13 | 100.0% | 0.0% | 0.0% |
| yearless-12h | 14 | 87.5% | 0.0% | 0.0% |
| today-12h | 10 | 100.0% | 0.0% | 0.0% |
| chat-24h | 20 | 100.0% | 0.0% | 0.0% |
| chat-12h-ampm | 15 | 85.7% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| QuickWallet | 31 | 94.4% | 0.0% | 0.0% |
| Pretend app 1 | 38 | 94.1% | 0.0% | 0.0% |
| PayLite | 38 | 95.5% | 0.0% | 0.0% |
| undefined | 35 | 93.3% | 0.0% | 0.0% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| true | 51 | 100.0% | 0.0% | 0.0% |
| false | 91 | 91.3% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Verdana | 21 | 100.0% | 0.0% | 0.0% |
| Segoe UI | 23 | 80.0% | 0.0% | 0.0% |
| Tahoma | 44 | 91.3% | 0.0% | 0.0% |
| Roboto | 30 | 100.0% | 0.0% | 0.0% |
| Arial | 24 | 100.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-time-after-clock-02.png | fake | no_problems | logic.time_after_clock | — | png, 1170x2532, clock 12h, yearless-12h |
| fake-time-after-clock-06.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 24h, wd-dmy-24h |
| fake-time-after-clock-15.png | fake | no_problems | logic.time_after_clock | — | png, 720x1600, clock 12h, wd-dmy-24h |
| fake-chat-order-08.jpg | fake | no_problems | logic.chat_time_backwards | — | jpeg85, 720x1600, clock 24h, chat-12h-ampm |
