# App Store rejection decoder

Paste the rejection message from Apple’s App Review and see which guidelines it names, what each one usually means and what to fix first.

This is the open-source copy of the free tool at [futuristasoft.com/app-store-rejection-decoder](https://futuristasoft.com/app-store-rejection-decoder?utm_source=github&utm_campaign=decoder). You can read it, run it offline and test it. It is one small JavaScript file with no dependencies, plus the guide data as JSON, a demo page that runs without a server, and tests. It is released under the MIT licence.

## What it does

- Finds guideline numbers that come straight after the word “Guideline” or “Guidelines”, in any letter case, such as 2.1, 2.5.2 or 4.3(a). The part in brackets can be letters or a Roman numeral, such as (a) or (v), with or without a space before it, so 5.1.1(v) and 5.1.1 (v) both work.
- Splits lists joined by commas, “and”, “or” or “&”, including a comma before “and” or “or”, such as “Guidelines 2.1, 4.3(a), and 5.1.1 (v)”, into each guideline.
- Ignores numbers that don’t follow the word, so version numbers such as 1.2.3 elsewhere in the message are not read as guidelines. In a list, each number after the first must look like a guideline (1.x to 5.x), so “Guideline 2.1 and 17.0 users” finds only 2.1. Known limits: a version written like a guideline straight after “and” in a list, such as “Guideline 4.3 and 1.2.3”, is read as one, and a colon after the word or a comma before “&” stops the match.
- For each guideline, shows a short summary, what to do first and a link to the full guide. A lettered part such as 4.3(a) uses the 4.3 guide, unless it has a guide of its own, as 5.1.1(v) does. If there is no guide for that number, it shows the closest one and says so. If none is close, it says there is no guide for it yet.
- On the demo page, if the message has Apple’s heading “Guideline 2.1 - Information Needed”, the link to the 2.1 guide opens at the section on what to reply.

## What’s in this repository

- `decoder.js` finds the guideline numbers and shows the results on the demo page.
- `guidelines.json` holds each guide’s summary, what to do first and link.
- `index.html` is the demo page.
- `tests/` holds the tests, which you run with Node.js.

## Your text stays in your browser

The decoder runs entirely in your browser. It sends nothing anywhere and saves nothing. The demo page, index.html, loads nothing from the internet, and its Content Security Policy stops it from connecting to servers, loading images or media, or sending forms. Links in the results open futuristasoft.com, and only when you click them.

## How to use it

1. On GitHub, press Code, then Download ZIP, and unzip the folder. Developers can clone it instead.
2. Open index.html in your browser, for example by double-clicking it. You don’t need a server.
3. Paste Apple’s message and press “Decode the message”.

Or use the live tool at [futuristasoft.com/app-store-rejection-decoder](https://futuristasoft.com/app-store-rejection-decoder?utm_source=github&utm_campaign=decoder).

## Use it in your own code

decoder.js works in the browser and in Node.js. In Node.js you get the matching function; the page code only runs in a browser. There is no npm package: copy decoder.js and guidelines.json into your project. It is a CommonJS file, so in a project set to `"type": "module"`, rename it decoder.cjs.

```js
const { decode } = require('./decoder.js');
const guides = require('./guidelines.json');

const appleMessage = 'Guidelines 2.1, 4.3(a) and 5.1.3';
const found = decode(appleMessage, guides.map(g => g.keys));
for (const [code, { index, exact }] of found) {
  const guide = index === -1 ? 'no guide yet' : guides[index].title + (exact ? '' : ' (closest guide)');
  console.log(`${code}: ${guide}`);
}
```

`decode(text, groups)` takes the message and one entry per guide: that guide’s keys, as in `guides.map(g => g.keys)`, or the same keys as one string separated by spaces. It returns a Map with one entry per guideline found, in the order each first appears, with repeats removed. Each value is `{ index, keys, exact }`: `index` is the position in `groups` of the guide to show, or -1 if no guide is close; `keys` is that guide’s keys, or an empty array; `exact` is true when the guide is for that number (4.3(a) counts as 4.3) and false when it is only the closest guide.

## Run the tests

You need Node.js 20 or later. In this folder, run:

```sh
node --test
```

## Guidelines covered

In the same order as guidelines.json, so the first row is index 0.

| Guideline | Guide |
| --- | --- |
| 2.1 | [Apple says it’s incomplete (Guideline 2.1)](https://futuristasoft.com/app-store-rejection-guideline-2-1?utm_source=github&utm_campaign=decoder) |
| 4.3 | [Apple says it’s spam (Guideline 4.3)](https://futuristasoft.com/app-store-rejection-guideline-4-3?utm_source=github&utm_campaign=decoder) |
| 4.2 | [Apple says it’s too basic (Guideline 4.2)](https://futuristasoft.com/app-store-rejection-guideline-4-2?utm_source=github&utm_campaign=decoder) |
| 4.1 | [Apple says it’s a copycat (Guideline 4.1)](https://futuristasoft.com/app-store-rejection-guideline-4-1?utm_source=github&utm_campaign=decoder) |
| 3.1.1 | [In-app purchase and subscriptions (Guidelines 3.1.1 and 3.1.2)](https://futuristasoft.com/app-store-rejection-guideline-3-1-1?utm_source=github&utm_campaign=decoder) |
| 3.1.2 | [Subscription paywall and links (Guideline 3.1.2)](https://futuristasoft.com/app-store-rejection-guideline-3-1-2?utm_source=github&utm_campaign=decoder) |
| 5.1.1 | [Privacy and permissions (Guideline 5.1.1)](https://futuristasoft.com/app-store-rejection-guideline-5-1-1?utm_source=github&utm_campaign=decoder) |
| 5.1.1(v) | [Account deletion (Guideline 5.1.1(v))](https://futuristasoft.com/app-store-rejection-guideline-5-1-1-v?utm_source=github&utm_campaign=decoder) |
| 5.1.2 | [Data use, sharing and tracking (Guideline 5.1.2)](https://futuristasoft.com/app-store-rejection-guideline-5-1-2?utm_source=github&utm_campaign=decoder) |
| 4.8 | [Sign in with Apple (Guideline 4.8)](https://futuristasoft.com/app-store-rejection-guideline-4-8?utm_source=github&utm_campaign=decoder) |
| 2.3 | [Your App Store listing (Guideline 2.3)](https://futuristasoft.com/app-store-rejection-guideline-2-3?utm_source=github&utm_campaign=decoder) |
| 2.5.2 | [Downloaded or generated code (Guideline 2.5.2)](https://futuristasoft.com/app-store-rejection-guideline-2-5-2?utm_source=github&utm_campaign=decoder) |
| 1.2 | [Moderation and user content (Guideline 1.2)](https://futuristasoft.com/app-store-rejection-guideline-1-2?utm_source=github&utm_campaign=decoder) |
| 1.5 | [Support URL and contact details (Guideline 1.5)](https://futuristasoft.com/app-store-rejection-guideline-1-5?utm_source=github&utm_campaign=decoder) |
| 5.6 | [Developer Code of Conduct (Guideline 5.6)](https://futuristasoft.com/app-store-rejection-guideline-5-6?utm_source=github&utm_campaign=decoder) |

All our App Store rejection guides: [futuristasoft.com/app-store-rejection](https://futuristasoft.com/app-store-rejection?utm_source=github&utm_campaign=decoder).

## How this repository is kept up to date

Every file here is generated by a script from the futuristasoft.com website’s own source files. Each update rebuilds the repository and runs the tests, and the new copy is published only if they pass. Changes made directly here are replaced or removed at the next update.

## Questions

We don’t take issues or pull requests here, because every file is generated from the website. Please email questions to hello@futuristasoft.com.

## Who maintains it

Futurista Soft maintains this repository. The company is based in Mohali, India, and was founded by Bikram Saini and Amol Chhabra. We are senior engineers who have been building apps since 2014, and we have taken 30+ apps through App Store and Google Play review.

## Not affiliated with Apple

This project is not affiliated with, endorsed by or sponsored by Apple. Apple, App Store and App Store Connect are trademarks of Apple Inc.

## Licence

MIT licence: you can use, change and share the code and the guide text, as long as you keep the copyright and licence notice with it. See [LICENSE](LICENSE).
