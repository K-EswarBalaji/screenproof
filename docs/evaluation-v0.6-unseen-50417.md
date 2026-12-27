# ScreenProof — accuracy on the synthetic unseen test set (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **95.8%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **97.9%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 50417 · 2026-12-22 · median 5.3 s per image, slowest 10.3 s (3 at a time).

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
| fake | 3 | 30 | 39 | 0 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 69/72 = **95.8%** (with the right reason: 95.8%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.7%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 15 | 100.0% | 0 |
| logic.weekday_mismatch | 12 | 12 | 100.0% | 0 |
| logic.upi_ref_length | 12 | 11 | 91.7% | 0 |
| logic.amount_mismatch | 12 | 12 | 100.0% | 0 |
| logic.chat_time_backwards | 15 | 13 | 86.7% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| png | 88 | 97.9% | 0.0% | 0.0% |
| jpeg85 | 28 | 93.3% | 0.0% | 0.0% |
| whatsapp | 26 | 88.9% | 0.0% | 3.8% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1170x2532 | 51 | 100.0% | 0.0% | 2.0% |
| 720x1600 | 45 | 95.2% | 0.0% | 0.0% |
| 1080x2400 | 46 | 91.7% | 0.0% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 24h | 76 | 97.3% | 0.0% | 1.3% |
| 12h | 66 | 94.3% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| mdy-12h | 8 | 66.7% | 0.0% | 0.0% |
| wd-long-12h | 19 | 100.0% | 0.0% | 0.0% |
| numeric-24h | 13 | 100.0% | 0.0% | 0.0% |
| time-on-date | 13 | 100.0% | 0.0% | 0.0% |
| yearless-12h | 16 | 100.0% | 0.0% | 0.0% |
| today-12h | 10 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 12 | 100.0% | 0.0% | 0.0% |
| wd-dmy-24h | 16 | 100.0% | 0.0% | 0.0% |
| chat-12h-ampm | 20 | 100.0% | 0.0% | 0.0% |
| chat-24h | 15 | 75.0% | 0.0% | 6.7% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Pretend app 1 | 34 | 94.7% | 0.0% | 0.0% |
| PayLite | 42 | 100.0% | 0.0% | 0.0% |
| QuickWallet | 31 | 100.0% | 0.0% | 0.0% |
| undefined | 35 | 86.7% | 0.0% | 2.9% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| true | 49 | 100.0% | 0.0% | 2.0% |
| false | 93 | 93.6% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Tahoma | 23 | 100.0% | 0.0% | 0.0% |
| Arial | 26 | 92.3% | 0.0% | 3.8% |
| Verdana | 36 | 89.5% | 0.0% | 0.0% |
| Roboto | 30 | 100.0% | 0.0% | 0.0% |
| Segoe UI | 27 | 100.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-ref-length-07.png | fake | no_problems | logic.upi_ref_length | — | png, 1080x2400, clock 12h, mdy-12h |
| fake-chat-order-08.jpg | fake | no_problems | logic.chat_time_backwards | — | whatsapp, 720x1600, clock 12h, chat-24h |
| fake-chat-order-13.jpg | fake | no_problems | logic.chat_time_backwards | — | jpeg85, 1080x2400, clock 24h, chat-24h |
