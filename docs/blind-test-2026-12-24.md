# Blind test on real screenshots (24 December 2026)

> **In short.** 20 pictures made from 5 real payment screenshots (Google Pay, PhonePe, BHIM) were checked by the
> unchanged app. The 15 with unchanged content got **no warning (0 false alarms)**. The 5 edited ones were
> **all missed (0 of 5)**: 4 got "No problems found" and 1 got "can't tell".

## What was in the set
- **5 edited:** a different amount pasted in a box over the real amount, plus "synthetic test" markings.
- **15 unchanged content:** the same 5 screenshots re-saved (JPEG), resized, or colour-shifted, some with a banner.

## Results (app as it was before this test; nothing tuned on these pictures)
| | No problems | Can't tell | Suspicious / likely fake |
|---|---|---|---|
| Unchanged content (15) | 15 | 0 | 0 |
| Edited (5) | 4 | 1 | **0** |

## Why the edits were missed
- The pasted box and the "test data" stamp made the amount area unreadable, so there was no amount to compare.
- The app then said "No problems found", which is misleading when the most important number wasn't read.
- On 13 of 16 earlier real screenshots the big headline amount also wasn't read (the ₹ sign confuses the reader),
  so **a cleanly changed amount on a real screenshot would probably not be caught by the amount checks**.
  The app relies on clock, date, reference-number and layout checks for real apps.

## Honest notes
- Only 5 edited pictures, all made the same way, and with visible test markings; real fakes won't have boxes or banners.
- Personal details in the pictures are not reproduced here. Private working copies were deleted.

## What was changed afterwards (same night)
- **Shape count:** the big amount's drawn shapes are counted. "₹60" is three shapes and "₹260" four, so the rupee sign
  can be told from a 2 or 3. Used only to choose between values the reader already produced, never to invent one.
- **Google Pay's two amounts:** the big amount is compared with the sentence "Payment of ₹… completed".
- **Honest answer:** when the amount still can't be read: "No problems found, but the amount couldn't be read".
- The extra first digit that is excused as the rupee sign is now only 2, 3 or 7 (so "₹860" vs "₹60" counts as different).

| After the fix | Result |
|---|---|
| Amount read on the 16 earlier real screenshots | 8 (was 3) |
| Amount read on the 15 honest blind-test copies | 15 (was 0) |
| False alarms on real pictures (16 + 15) | 0 |
| 5 edited blind-test pictures | still 0 caught; 4 now say "the amount couldn't be read" (boxes and stamps hide the numbers) |
| Three final-test sets (426 made-up screenshots) | identical answers: 0 false alarms, 212 of 216 caught |

Tests: 116 unit, 22 browser, privacy test passes. A fair score of the fix needs a new blind set with clean edits.

## Later the same evening: painted-patch check and "Can't tell"

Not tuned on these blind pictures; they were only re-checked for false alarms.

- **New check, painted over and retyped:** looks around the amount, date and time for a painted patch (four straight edges just around that one detail, in a colour slightly off from the background). Medium strength.
- **An unreadable amount on a payment screen now gives "Can't tell: the amount couldn't be read"** instead of a green answer.

| After these changes | Result |
|---|---|
| New unseen made-up set (seed 80513) with 24 cover-and-retype fakes | 18 of 24 caught (all 11 near-colour patches); 0 of 70 genuine flagged |
| Three final-test sets (426 made-up screenshots) | identical answers |
| 41 real pictures (16 genuine, 5 WhatsApp copies, these 20) | 0 false alarms, no patch found; 3 genuine now "Can't tell" (was 1) |
| 5 edited blind-test pictures | still not caught, but none gets a green answer now: all 5 say "Can't tell" |

Tests: 118 unit, 22 browser, privacy test passes. The real measure is the next blind set, with clean photo-editor edits.
