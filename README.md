# ScreenProof

**Is this screenshot real?** ScreenProof is a website that checks a payment or chat screenshot for signs that it was edited or made up. It shows where the problem is and explains why, in plain words.

The check happens on your own phone or laptop. **The screenshot is never uploaded.**

![The result page: a fake payment screenshot with the two amounts that don't match marked in red](docs/screenshots/desktop-result.png)

## Contents

- [The problem](#the-problem)
- [What it checks](#what-it-checks)
- [What the answers mean](#what-the-answers-mean)
- [Run it on your laptop](#run-it-on-your-laptop)
- [How to use it](#how-to-use-it)
- [If something goes wrong](#if-something-goes-wrong)
- [How it works](#how-it-works)
- [Privacy and offline use](#privacy-and-offline-use)
- [How well it works](#how-well-it-works)
- [Limits](#limits)
- [Tests](#tests)
- [What is in each folder](#what-is-in-each-folder)

## The problem

A customer buys goods for Rs 4,500 and shows the shopkeeper a "Payment Successful" screenshot. The shop is busy, so the shopkeeper trusts it and hands over the goods. Later, no money has arrived: the customer had paid Rs 45 on another day and changed the amount in a photo editor.

Editing often leaves small mistakes behind. In this example the big amount says Rs 4,500, but the details below still say Rs 45. A busy person misses that. ScreenProof looks for it in a few seconds.

The name joins **screen** (the screenshot) and **proof**, which means evidence, and also protection, as in "waterproof".

## What it checks

| Check | Example of what it finds |
|---|---|
| **Numbers** | Two different amounts on one receipt, an amount in words that doesn't match the digits, a UPI reference that isn't 12 digits |
| **Times and dates** | A payment later than the phone's own clock, a wrong weekday, a date in the future |
| **Chat order** | Message times that go backwards |
| **Painted over and retyped** | A painted patch around the amount, date or time |
| **Layout** | An amount that is off-centre, or a missing date |
| **Phone or computer** | Text that was drawn by a computer, not a phone |
| **Image condition** | A file saved by an editing app or marked as made by AI |
| **Seen before** | The same screenshot shown to you again as a new payment |

You can also type your bill amount and your name, or paste your bank SMS, and ScreenProof compares them with the screenshot.

## What the answers mean

Each sign counts for points: a strong sign 3, a warning sign 2, a small sign 1.

| Answer | Meaning |
|---|---|
| **Likely fake** | 3 points or more. Don't trust the screenshot |
| **Suspicious** | 2 points. Check before you trust it |
| **No problems found** | No check found a clear problem. This does **not** prove the payment |
| **Can't tell / Inconclusive** | The picture is too unclear to check properly |
| **Not a completed payment** | The screen says pending, processing or failed |

**Always check that the money reached your own account before handing anything over.**

## Run it on your laptop

It works on Windows, macOS and Linux. You don't need an account, a password or a database.

### 1. Install Node.js (once)

Node.js is the free program that runs the project's tools. Download the **LTS** version from [nodejs.org](https://nodejs.org) and install it with the normal settings. You need version **22.12 or newer**.

To check it, open a terminal (on Windows: press Start, type `cmd`, press Enter) and type:

```
node -v
```

It should print a version such as `v24.22.3`.

### 2. Download the project

**Without Git:** press the green **Code** button at the top of this page, choose **Download ZIP**, and extract the ZIP file. Then open a terminal in the extracted folder.

**With Git:**

```
git clone https://github.com/K-EswarBalaji/screenproof.git
cd screenproof
```

### 3. Start it

```
cd web
npm install
npm run dev
```

- `cd web` goes into the folder that holds the app.
- `npm install` downloads the parts the app needs (about 155 MB). You need internet for this, and only the first time.
- `npm run dev` starts the website on your laptop.

### 4. Open it

Open **http://localhost:5173** in your browser. Only your own laptop can open this address.

To stop the website, press **Ctrl + C** in the terminal. Next time, you only need `cd web` and `npm run dev`.

### Other ways to run it

| What you want | Commands (inside `web`) | Then open |
|---|---|---|
| The finished version, which also works offline | `npm run build`, then `npm run preview` | http://localhost:4173 |
| Open it on your phone (same Wi-Fi as the laptop) | `npm run phone` | The "Network" address shown in the terminal |

`npm run phone` lets any device on your Wi-Fi open the page while it is running, so use it only on a network you trust. Installing it on the phone, offline use there and sharing from WhatsApp need a secure (https) address, so they don't work this way.

## How to use it

![The home page with the box for choosing a screenshot and four examples](docs/screenshots/desktop-home.png)

1. Press one of the four examples under **Try an example**. "Two amounts" is a good first one. They come from pretend apps made for this project.
2. To check your own, press **Choose a screenshot**, drop the picture on the box, or paste it with Ctrl + V.
3. Wait a few seconds. The first check takes longer because the text reader has to load.
4. Read the answer. Press a reason to see its place on the screenshot.
5. Compare the bill amount and your bank SMS if you have them.
6. Press **Save report** to keep a copy.

Use the original screenshot when you can. WhatsApp and photos of a screen lose detail.

## If something goes wrong

| Problem | What to do |
|---|---|
| `npm` or `node` is "not recognized" or "not found" | Install Node.js, then close the terminal and open a new one |
| PowerShell says that running scripts is disabled | Use Command Prompt (`cmd`) instead |
| `npm` can't find `package.json` | You are in the wrong folder. Type `cd web` first |
| An error about the Node.js version | Install the current LTS version from nodejs.org |
| Port 5173 is already in use | The terminal shows another address, such as http://localhost:5174. Open that one |
| The page is blank or can't read text | Stop it with Ctrl + C, run `npm install` again, then `npm run dev` |
| The phone can't open the page | Use the same Wi-Fi, and allow Node.js if the laptop's firewall asks |

## How it works

```
Screenshot
   |
   1. Check the file        type, size, compression, editing-app marks
   2. Read the text         on your device, with Tesseract.js
   3. Recognise the screen  payment, chat or unknown
   4. Run the checks        numbers, times, layout, painted patches
   5. Add up the points     strong 3, warning 2, small 1
   |
Answer + red boxes + reasons + advice
```

**The most important rule:** if the text isn't read clearly, the app stays silent about it. A wrong accusation hurts an honest customer, so it prefers to miss a fake.

| Tool | Why it is used |
|---|---|
| React and TypeScript | The screens, and code that catches mistakes early |
| Vite | Starts the site while developing and builds the finished version |
| Tesseract.js | Reads the text in the picture, inside the browser |
| Canvas | Looks at the picture's pixels |
| Web Worker and WebAssembly | Let the text reader run fast without freezing the page |
| Service worker, Cache Storage and IndexedDB | Keep the app and text reader on the device for offline use |
| Vitest and Playwright | Automatic tests |

An AI edit finder was also trained, but it missed too many edits, so the app doesn't use it. The answers come from rules that can be explained.

## Privacy and offline use

- There is no server that receives pictures. All the work happens in your browser.
- The finished version has a security rule (Content Security Policy) that makes the browser block contact with other websites. In a test, planted code tried to send data out in 6 ways: all 6 worked without the rule, and none with it.
- To recognise a screenshot it has seen before, the app saves a small fingerprint, the reference number, the amount and the time of the check in your browser. It doesn't save the picture. **Clear memory** at the bottom of the page deletes this. If you type your name or UPI ID, that is saved in your browser too; empty the box to remove it.
- The finished version works without internet after the first screenshot has been checked online. `npm run dev` doesn't include the offline part or the security rule.

## How well it works

| Test | Fakes caught | Genuine wrongly warned |
|---|---|---|
| Our own made-up screenshots | 854 of 912 (94%) | 0 of 840 |
| Made-up UPI screenshots from another team (FIH26) | 31 of 113 (27%) | 0 of 114 |
| Edited copies of real screenshots | 0 of 5 (before later fixes) | 0 of 15 |

The first row looks best because we made those pictures ourselves. The other two are harder and more honest. Almost half of the FIH26 fakes are unedited pictures that were used again or paid to someone else, which only your own account can show. The full reports are in [docs](docs/).

## Limits

- It misses fakes, above all careful edits that leave no mistake behind.
- It can't see whether money arrived. Only your bank or UPI app can.
- It hasn't been tested on many real edited screenshots, so its real-world catch rate isn't known.
- The layout check knows only Google Pay, PhonePe and BHIM.
- It is a student project, not a bank or police tool.

## Tests

Run these inside `web`. `npm test` works on any system. The other three need Windows with Google Chrome installed in its usual place.

```
npm test             # 107 unit tests, a few seconds
npm run samples      # makes the test pictures; run it once before the next two
npm run e2e          # 22 checks in a real browser, about a minute
npm run privacy      # checks that nothing is sent out, and that it works offline
```

Run `e2e` and `privacy` one after the other, not at the same time.

## What is in each folder

- `web/`: the app and its tests. The [technical README](web/README.md) has more detail
- `web/src/engine/`: the checks themselves. Start with `analyze.ts`, which runs them in order
- `web/src/App.tsx`: the screens
- `training/`: the AI edit finder that was tried and left out
- `docs/`: test reports and app pictures

Not included on purpose: real screenshots (they show other people's details), downloaded datasets (licences), and the scripts that make edited test pictures (they could be misused). A few test and training commands therefore don't run from this copy.
