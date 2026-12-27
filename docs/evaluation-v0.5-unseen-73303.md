# ScreenProof — accuracy on the synthetic unseen test set (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **84.7%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **92.2%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 73303 · 2026-12-18 · median 5.3 s per image, slowest 7.5 s (3 at a time).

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
| fake | 11 | 30 | 31 | 0 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 61/72 = **84.7%** (with the right reason: 84.7%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.7%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 14 | 93.3% | 0 |
| logic.weekday_mismatch | 12 | 11 | 91.7% | 0 |
| logic.upi_ref_length | 12 | 11 | 91.7% | 0 |
| logic.amount_mismatch | 12 | 6 | 50.0% | 0 |
| logic.chat_time_backwards | 15 | 13 | 86.7% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| png | 81 | 88.6% | 0.0% | 0.0% |
| whatsapp | 26 | 61.5% | 0.0% | 3.8% |
| jpeg85 | 35 | 93.3% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1170x2532 | 48 | 95.8% | 0.0% | 0.0% |
| 720x1600 | 47 | 77.8% | 0.0% | 0.0% |
| 1080x2400 | 47 | 81.0% | 0.0% | 2.1% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 12h | 83 | 83.3% | 0.0% | 1.2% |
| 24h | 59 | 86.7% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| yearless-12h | 10 | 100.0% | 0.0% | 0.0% |
| numeric-24h | 15 | 50.0% | 0.0% | 0.0% |
| wd-long-12h | 22 | 92.9% | 0.0% | 0.0% |
| dmy-12h | 13 | 83.3% | 0.0% | 0.0% |
| mdy-12h | 10 | 66.7% | 0.0% | 0.0% |
| today-12h | 11 | 83.3% | 0.0% | 0.0% |
| time-on-date | 11 | 100.0% | 0.0% | 0.0% |
| wd-dmy-24h | 15 | 75.0% | 0.0% | 0.0% |
| chat-24h | 26 | 80.0% | 0.0% | 3.8% |
| chat-12h-ampm | 9 | 100.0% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| QuickWallet | 31 | 82.4% | 0.0% | 0.0% |
| Pretend app 1 | 44 | 85.7% | 0.0% | 0.0% |
| PayLite | 32 | 84.2% | 0.0% | 0.0% |
| undefined | 35 | 86.7% | 0.0% | 2.9% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| false | 90 | 86.4% | 0.0% | 0.0% |
| true | 52 | 82.1% | 0.0% | 1.9% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Segoe UI | 31 | 68.8% | 0.0% | 0.0% |
| Roboto | 29 | 85.7% | 0.0% | 3.4% |
| Verdana | 24 | 100.0% | 0.0% | 0.0% |
| Tahoma | 24 | 69.2% | 0.0% | 0.0% |
| Arial | 34 | 100.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-time-after-clock-14.jpg | fake | no_problems | logic.time_after_clock | — | whatsapp, 1080x2400, clock 12h, wd-dmy-24h |
| fake-weekday-05.png | fake | no_problems | logic.weekday_mismatch | logic.old_payment | png, 720x1600, clock 12h, wd-long-12h |
| fake-ref-length-01.jpg | fake | no_problems | logic.upi_ref_length | — | whatsapp, 720x1600, clock 24h, mdy-12h |
| fake-amount-mismatch-05.jpg | fake | no_problems | logic.amount_mismatch | — | whatsapp, 720x1600, clock 24h, wd-dmy-24h |
| fake-amount-mismatch-06.png | fake | no_problems | logic.amount_mismatch | — | png, 720x1600, clock 12h, dmy-12h |
| fake-amount-mismatch-07.jpg | fake | no_problems | logic.amount_mismatch | — | whatsapp, 720x1600, clock 24h, mdy-12h |
| fake-amount-mismatch-10.png | fake | no_problems | logic.amount_mismatch | — | png, 720x1600, clock 12h, wd-dmy-24h |
| fake-amount-mismatch-11.png | fake | no_problems | logic.amount_mismatch | — | png, 1170x2532, clock 12h, today-12h |
| fake-amount-mismatch-12.jpg | fake | no_problems | logic.amount_mismatch | — | jpeg85, 1080x2400, clock 24h, numeric-24h |
| fake-chat-order-10.png | fake | no_problems | logic.chat_time_backwards | — | png, 1080x2400, clock 12h, chat-24h |
| fake-chat-order-11.jpg | fake | no_problems | logic.chat_time_backwards | — | whatsapp, 1080x2400, clock 12h, chat-24h |
