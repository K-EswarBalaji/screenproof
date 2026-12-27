# ScreenProof — accuracy on the synthetic unseen set, seed 16180 (run once) (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **91.7%** of the fakes, wrongly raised a warning on **1.4%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **95.1%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 16180 · 2026-12-13 · median 3.1 s per image, slowest 6.2 s (3 at a time).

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
| genuine | 69 | 1 | 0 | 0 |
| fake | 6 | 31 | 35 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 66/72 = **91.7%** (with the right reason: 91.7%)
- **False-alarm rate** (genuine → suspicious or likely fake): 1/70 = **1.4%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.0%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 14 | 93.3% | 0 |
| logic.weekday_mismatch | 12 | 11 | 91.7% | 0 |
| logic.upi_ref_length | 12 | 11 | 91.7% | 0 |
| logic.amount_mismatch | 12 | 10 | 83.3% | 0 |
| logic.chat_time_backwards | 15 | 14 | 93.3% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| whatsapp | 26 | 66.7% | 0.0% | 0.0% |
| png | 86 | 97.7% | 2.3% | 0.0% |
| jpeg85 | 30 | 94.1% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1170x2532 | 46 | 95.5% | 0.0% | 0.0% |
| 720x1600 | 51 | 85.7% | 0.0% | 0.0% |
| 1080x2400 | 45 | 95.5% | 4.3% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 24h | 78 | 89.7% | 2.6% | 0.0% |
| 12h | 64 | 93.9% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| wd-dmy-24h | 24 | 88.2% | 0.0% | 0.0% |
| time-on-date | 6 | 100.0% | 0.0% | 0.0% |
| yearless-12h | 13 | 100.0% | 0.0% | 0.0% |
| today-12h | 12 | 75.0% | 0.0% | 0.0% |
| numeric-24h | 14 | 100.0% | 0.0% | 0.0% |
| wd-long-12h | 16 | 85.7% | 11.1% | 0.0% |
| dmy-12h | 6 | n/a | 0.0% | 0.0% |
| mdy-12h | 16 | 100.0% | 0.0% | 0.0% |
| chat-12h-ampm | 17 | 85.7% | 0.0% | 0.0% |
| chat-24h | 18 | 100.0% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| QuickWallet | 37 | 94.4% | 0.0% | 0.0% |
| Pretend app 1 | 37 | 90.9% | 6.7% | 0.0% |
| PayLite | 33 | 88.2% | 0.0% | 0.0% |
| undefined | 35 | 93.3% | 0.0% | 0.0% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| false | 90 | 93.9% | 0.0% | 0.0% |
| true | 52 | 87.0% | 3.4% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Roboto | 32 | 100.0% | 5.9% | 0.0% |
| Tahoma | 29 | 85.7% | 0.0% | 0.0% |
| Verdana | 27 | 81.3% | 0.0% | 0.0% |
| Segoe UI | 35 | 95.0% | 0.0% | 0.0% |
| Arial | 19 | 100.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| genuine-payment-31.png | genuine | suspicious | — | logic.upi_ref_length | png, 1080x2400, clock 24h, wd-long-12h |
| fake-time-after-clock-06.jpg | fake | no_problems | logic.time_after_clock | — | whatsapp, 1080x2400, clock 12h, today-12h |
| fake-weekday-02.jpg | fake | no_problems | logic.weekday_mismatch | logic.old_payment | whatsapp, 720x1600, clock 24h, wd-long-12h |
| fake-ref-length-01.jpg | fake | no_problems | logic.upi_ref_length | — | whatsapp, 720x1600, clock 24h, today-12h |
| fake-amount-mismatch-02.jpg | fake | no_problems | logic.amount_mismatch | — | whatsapp, 720x1600, clock 12h, wd-dmy-24h |
| fake-amount-mismatch-11.png | fake | no_problems | logic.amount_mismatch | — | png, 1170x2532, clock 24h, wd-dmy-24h |
| fake-chat-order-13.jpg | fake | no_problems | logic.chat_time_backwards | — | jpeg85, 720x1600, clock 24h, chat-12h-ampm |
