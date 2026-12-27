# ScreenProof

A website that checks a payment or chat screenshot for signs that it was edited or made up. It works on the phone itself: the screenshot is never uploaded.

![ScreenProof result page](docs/screenshots/desktop-result.png)

## Try it

```
cd web
npm install
npm run dev
```

Then open http://localhost:5173 and press one of the examples.

## How well it works

| Test (pictures the app had not seen before) | Fakes caught | Genuine wrongly warned |
|---|---|---|
| Our own made-up screenshots | 854 of 912 | 0 of 840 |
| Made-up UPI screenshots from another team (FIH26) | 31 of 113 | 0 of 114 |
| Edited copies of real screenshots | 0 of 5 (before later fixes) | 0 of 15 |

"No problems found" does not prove a payment. Always check that the money reached your own account.

## What is where

- `web/`: the app, its tests and a detailed [README](web/README.md)
- `training/`: the AI edit finder that was tried and left out
- `docs/`: test reports and app pictures

Not included on purpose: real screenshots (they show other people's details), downloaded datasets (licences), and the scripts that make edited test pictures (they could be misused). A few test and training commands therefore don't run from this copy.
