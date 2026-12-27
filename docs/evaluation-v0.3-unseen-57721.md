# ScreenProof — accuracy on the synthetic unseen set, seed 57721 (run once, rules unchanged since) (v0.1)

> **In short.** 142 made-up screenshots (70 genuine, 72 with a planted mistake) were checked by the real app in Chrome.
> It caught **91.7%** of the fakes, wrongly raised a warning on **0.0%** of genuine screenshots,
> and called a genuine screenshot "likely fake" **0** times. When it gave an answer (not "can't tell"), it was right **95.8%** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by `npm run evaluate` · seed 57721 · 2026-12-13 · median 5.4 s per image, slowest 7.9 s (3 at a time).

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
| genuine | 70 | 0 | 0 | 0 |
| fake | 6 | 30 | 36 | 0 |

- **Catch rate** (fake → suspicious or likely fake): 66/72 = **91.7%** (with the right reason: 91.7%)
- **False-alarm rate** (genuine → suspicious or likely fake): 0/70 = **0.0%**
- **False accusations** (genuine → likely fake): **0**
- **"Can't tell" rate:** 0.0%

## Detection per planted mistake
| Rule | Cases | Found | Rate | Can't tell |
|---|---|---|---|---|
| logic.time_after_clock | 15 | 15 | 100.0% | 0 |
| logic.weekday_mismatch | 12 | 10 | 83.3% | 0 |
| logic.upi_ref_length | 12 | 12 | 100.0% | 0 |
| logic.amount_mismatch | 12 | 11 | 91.7% | 0 |
| logic.chat_time_backwards | 15 | 12 | 80.0% | 0 |
| phone.coloured_text_edges | 6 | 6 | 100.0% | 0 |

## Breakdown by condition
### By save
| save | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| whatsapp | 29 | 80.0% | 0.0% | 0.0% |
| png | 88 | 95.6% | 0.0% | 0.0% |
| jpeg85 | 25 | 91.7% | 0.0% | 0.0% |

### By device
| device | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 1080x2400 | 39 | 92.3% | 0.0% | 0.0% |
| 1170x2532 | 53 | 90.3% | 0.0% | 0.0% |
| 720x1600 | 50 | 92.9% | 0.0% | 0.0% |

### By clock
| clock | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| 24h | 76 | 94.7% | 0.0% | 0.0% |
| 12h | 66 | 88.2% | 0.0% | 0.0% |

### By format
| format | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| time-on-date | 16 | 100.0% | 0.0% | 0.0% |
| yearless-12h | 14 | 100.0% | 0.0% | 0.0% |
| wd-long-12h | 18 | 83.3% | 0.0% | 0.0% |
| mdy-12h | 12 | 85.7% | 0.0% | 0.0% |
| numeric-24h | 10 | 100.0% | 0.0% | 0.0% |
| dmy-12h | 12 | 100.0% | 0.0% | 0.0% |
| wd-dmy-24h | 14 | 100.0% | 0.0% | 0.0% |
| today-12h | 11 | 100.0% | 0.0% | 0.0% |
| chat-24h | 17 | 87.5% | 0.0% | 0.0% |
| chat-12h-ampm | 18 | 71.4% | 0.0% | 0.0% |

### By layout
| layout | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Pretend app 1 | 37 | 92.6% | 0.0% | 0.0% |
| QuickWallet | 36 | 93.8% | 0.0% | 0.0% |
| PayLite | 34 | 100.0% | 0.0% | 0.0% |
| undefined | 35 | 80.0% | 0.0% | 0.0% |

### By dark
| dark | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| false | 84 | 90.0% | 0.0% | 0.0% |
| true | 58 | 93.8% | 0.0% | 0.0% |

### By font
| font | Images | Fakes caught | Genuine flagged | Can't tell |
|---|---|---|---|---|
| Verdana | 36 | 86.7% | 0.0% | 0.0% |
| Tahoma | 28 | 93.3% | 0.0% | 0.0% |
| Segoe UI | 33 | 85.7% | 0.0% | 0.0% |
| Roboto | 17 | 100.0% | 0.0% | 0.0% |
| Arial | 28 | 100.0% | 0.0% | 0.0% |

## Every miss and false alarm
| File | Truth | Verdict | Expected rule | Found | Conditions |
|---|---|---|---|---|---|
| fake-weekday-02.jpg | fake | no_problems | logic.weekday_mismatch | — | whatsapp, 1170x2532, clock 12h, wd-long-12h |
| fake-weekday-12.png | fake | no_problems | logic.weekday_mismatch | logic.old_payment | png, 720x1600, clock 24h, wd-long-12h |
| fake-amount-mismatch-05.jpg | fake | no_problems | logic.amount_mismatch | — | whatsapp, 1170x2532, clock 12h, mdy-12h |
| fake-chat-order-02.png | fake | no_problems | logic.chat_time_backwards | — | png, 720x1600, clock 12h, chat-12h-ampm |
| fake-chat-order-09.jpg | fake | no_problems | logic.chat_time_backwards | — | jpeg85, 1080x2400, clock 12h, chat-12h-ampm |
| fake-chat-order-11.jpg | fake | no_problems | logic.chat_time_backwards | — | whatsapp, 1170x2532, clock 24h, chat-24h |
