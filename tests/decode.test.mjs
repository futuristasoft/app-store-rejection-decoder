// Tests for decoder.js and the files generated with it. Run from the repository folder: node --test
// Expected results were taken by running decoder.js, the same file the website uses, and checked by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { decode } = require('../decoder.js');
const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const guidelines = JSON.parse(read('guidelines.json'));
const groups = guidelines.map(g => g.keys);

// Each guideline found, in order: [code, keys of the guide it points to (or null), exact match?]
const run = text => [...decode(text, groups)].map(([code, r]) => [code, r.index === -1 ? null : r.keys.join(' '), r.exact]);

test('a single guideline with a letter: 4.3(a) points to the 4.3 guide', () => {
  assert.deepEqual(run('Guideline 4.3(a) - Design - Spam'), [['4.3(a)', '4.3', true]]);
});

test('5.1.1(v) points to the account deletion guide, not 5.1.1', () => {
  assert.deepEqual(run('Guideline 5.1.1(v) - Legal - Privacy - Data Collection and Storage'), [['5.1.1(v)', '5.1.1(v)', true]]);
});

test('a space before the letter is allowed: 5.1.1 (v)', () => {
  assert.deepEqual(run('Guideline 5.1.1 (v)'), [['5.1.1(v)', '5.1.1(v)', true]]);
  assert.deepEqual(run('Guideline 5.1.1 ( v ) - Legal'), [['5.1.1(v)', '5.1.1(v)', true]]);
});

test('a list of guidelines is split into each one, in order', () => {
  assert.deepEqual(run('Guidelines 2.1, 4.3(a) and 5.1.1 (v)'), [
    ['2.1', '2.1', true],
    ['4.3(a)', '4.3', true],
    ['5.1.1(v)', '5.1.1(v)', true],
  ]);
  assert.deepEqual(run('Guidelines 1.2 & 1.5 or 4.8'), [['1.2', '1.2', true], ['1.5', '1.5', true], ['4.8', '4.8', true]]);
});

test('three-part numbers with a guide of their own: 2.5.2', () => {
  assert.deepEqual(run('Guideline 2.5.2 - Performance - Software Requirements'), [['2.5.2', '2.5.2', true]]);
});

test('Developer Code of Conduct: 5.6', () => {
  assert.deepEqual(run('Guideline 5.6 - Developer Code of Conduct'), [['5.6', '5.6', true]]);
});

test('a sub-number without its own guide gets the closest guide, marked not exact', () => {
  // 4.3.1 starts with "4.3.", so the 4.3 guide
  assert.deepEqual(run('Guideline 4.3.1'), [['4.3.1', '4.3', false]]);
  assert.deepEqual(run('Guideline 2.3.7 - Performance - Accurate Metadata'), [['2.3.7', '2.3', false]]);
  // no guide starts 3.1.3, so the first guide in the same two-part group (3.1): 3.1.1
  assert.deepEqual(run('Guideline 3.1.3(b) - Business - Payments - Multiplatform Services'), [['3.1.3(b)', '3.1.1', false]]);
  assert.deepEqual(run('Guideline 5.1.3'), [['5.1.3', '5.1.1', false]]);
  // a guide whose number starts the code wins over the first guide in the same two-part group
  assert.deepEqual(run('Guideline 3.1.2.1'), [['3.1.2.1', '3.1.2', false]]);
  assert.deepEqual(run('Guideline 5.1.2.3'), [['5.1.2.3', '5.1.2', false]]);
});

test('an unknown guideline is reported with no guide', () => {
  assert.deepEqual(run('Guideline 9.9'), [['9.9', null, false]]);
  assert.deepEqual(run('Guideline 1.1.6'), [['1.1.6', null, false]]);
});

test('numbers without the word "guideline" are ignored, so version numbers do not match', () => {
  assert.deepEqual(run('Your build 1.2.3 crashed on iOS 18.1 and version 2.1 was rejected.'), []);
  assert.deepEqual(run('Guideline 123'), []);
});

test('empty input finds nothing', () => {
  assert.deepEqual(run(''), []);
  assert.deepEqual(run('   '), []);
});

test('upper case and repeats; a 2.1 "Information Needed" heading still finds 2.1', () => {
  assert.deepEqual(run('GUIDELINE 4.3(A) - DESIGN - SPAM'), [['4.3(a)', '4.3', true]]);
  assert.deepEqual(run('Guideline 4.3(a)\nGuideline 4.3\nGuideline 4.3(a)'), [['4.3(a)', '4.3', true], ['4.3', '4.3', true]]);
  assert.deepEqual(run('Guideline 2.1 - Information Needed'), [['2.1', '2.1', true]]);
});

test('a comma before "and" or "or" still splits the list', () => {
  assert.deepEqual(run('Guidelines 2.1, 4.3, and 5.1.1'), [['2.1', '2.1', true], ['4.3', '4.3', true], ['5.1.1', '5.1.1', true]]);
  assert.deepEqual(run('Guidelines 2.3, or 4.2'), [['2.3', '2.3', true], ['4.2', '4.2', true]]);
  assert.deepEqual(run('Guidelines 2.1, andromeda 4.3'), [['2.1', '2.1', true]]);
  assert.deepEqual(run('Guidelines 2.1, AND 4.3'), [['2.1', '2.1', true], ['4.3', '4.3', true]]);
  // "and" must be a word of its own, and the number must come straight after it
  assert.deepEqual(run('Guidelines 2.1, and4.3'), [['2.1', '2.1', true]]);
  assert.deepEqual(run('Guidelines 2.1, and also 4.3'), [['2.1', '2.1', true]]);
});

test('later items in a list must look like a guideline, so counts and versions are not read as one', () => {
  assert.deepEqual(run('Guideline 2.1, or 17.0 users'), [['2.1', '2.1', true]]);
  assert.deepEqual(run('Guideline 2.1 and 3 screenshots'), [['2.1', '2.1', true]]);
  assert.deepEqual(run('Guideline 5.1.1, and 2 of your apps'), [['5.1.1', '5.1.1', true]]);
  assert.deepEqual(run('Guideline 2.3.3, and 6.5-inch screenshots'), [['2.3.3', '2.3', false]]);
  assert.deepEqual(run('Guideline 2.1 and 17.0 users'), [['2.1', '2.1', true]]);
  assert.deepEqual(run('Guideline 2.1 and 0.5 seconds'), [['2.1', '2.1', true]]);
  // real guidelines later in a list still count: two-digit parts, four parts, Roman numerals
  assert.deepEqual(run('Guidelines 2.1, 2.3.10, 4.10 and 5.1.1 (ix)'), [['2.1', '2.1', true], ['2.3.10', '2.3', false], ['4.10', null, false], ['5.1.1(ix)', '5.1.1', true]]);
  assert.deepEqual(run('Guidelines 2.1 and 3.1.2.1'), [['2.1', '2.1', true], ['3.1.2.1', '3.1.2', false]]);
  // the first number after the word (one or two digits before the dot) is reported even if it is not a real guideline
  assert.deepEqual(run('Guidelines 9.9 and 4.3'), [['9.9', null, false], ['4.3', '4.3', true]]);
});

test('known limits: a colon after the word, digits in brackets, a comma before "&", and numbers shaped like a guideline', () => {
  assert.deepEqual(run('Guideline: 2.1'), []);
  assert.deepEqual(run('Guideline 4.3(1)'), [['4.3', '4.3', true]]);
  assert.deepEqual(run('Guidelines 2.1, & 4.3'), [['2.1', '2.1', true]]);
  // 1.2.3 here is a version, but it looks like a guideline, so it is read as one
  assert.deepEqual(run('Guideline 4.3, and 1.2.3 is affected'), [['4.3', '4.3', true], ['1.2.3', '1.2', false]]);
  // a number that is not shaped like a guideline ends the list, so anything after it is missed
  assert.deepEqual(run('Guidelines 2.1, 17.0 and 4.3'), [['2.1', '2.1', true]]);
});

test('only decode() is exported, and calling it twice gives the same answer', () => {
  assert.deepEqual(Object.keys(require('../decoder.js')), ['decode']);
  const text = 'Guideline 4.3(a) - Design - Spam\nGuidelines 2.1, 4.3 and 5.1.1 (v)';
  assert.deepEqual(run(text), run(text));
});

test('keys can also be given as space-separated strings, as in data-keys', () => {
  const text = 'Guideline 9.9\nGuidelines 2.1, 4.3(a) and 5.1.1 (v), 5.1.3';
  const asStrings = [...decode(text, groups.map(k => k.join(' ')))].map(([code, r]) => [code, r.index, r.exact]);
  const asArrays = [...decode(text, groups)].map(([code, r]) => [code, r.index, r.exact]);
  assert.deepEqual(asStrings, asArrays);
});

test('index and keys agree with guidelines.json', () => {
  const found = [...decode('Guideline 9.9\nGuidelines 2.1, 4.3(a), 5.1.1 (v) and 5.1.3', groups).values()];
  assert.ok(found.some(r => r.index === -1), 'the no-guide case is checked too');
  for (const r of found) {
    if (r.index === -1) assert.deepEqual(r.keys, []);
    else assert.deepEqual(r.keys, guidelines[r.index].keys);
  }
});

test('guidelines.json has every field for every guide', () => {
  assert.ok(guidelines.length > 0);
  for (const g of guidelines) {
    assert.ok(Array.isArray(g.keys) && g.keys.length > 0, JSON.stringify(g));
    for (const k of g.keys) assert.match(k, /^\d{1,2}(\.\d+){0,3}(\([a-z]{1,4}\))?$/);
    for (const f of ['title', 'summary', 'what_to_do_first']) {
      assert.equal(typeof g[f], 'string');
      assert.ok(g[f].length > 0, f);
      assert.doesNotMatch(g[f], /<[a-z/]|&[a-z#0-9]+;/i, f);
    }
    assert.match(g.guide_url, /^https:\/\/futuristasoft\.com\/[a-z0-9-]+\?utm_source=github&utm_campaign=decoder$/);
  }
});

test('the demo page lists the same guides as guidelines.json', () => {
  const page = read('index.html');
  const cards = [...page.matchAll(/<li class="dec-item" data-keys="([^"]+)">\s*<a href="([^"]+)">/g)];
  assert.deepEqual(cards.map(m => m[1]), guidelines.map(g => g.keys.join(' ')));
  // A browser decodes &amp; in an attribute, so compare the decoded address
  assert.deepEqual(cards.map(m => m[2].replace(/&amp;/g, '&')), guidelines.map(g => g.guide_url));
  for (const id of ['decoderInput', 'decoderGo', 'decoderClear', 'decoderResult', 'decoderList']) assert.match(page, new RegExp(`id="${id}"`));
});

// Attributes that hold an address the browser may load or open
const URL_ATTR = /^(?:src|href|data|action|formaction|poster|srcset|background|ping|cite|manifest|codebase|archive|longdesc|usemap|xlink:href|[a-z-]+-(?:href|src|url))$/i;
const OURS = /^https:\/\/futuristasoft\.com(?:\/[^\s]*)?$|^mailto:hello@futuristasoft\.com$/;
const RELATIVE = /^(?![a-z][a-z0-9+.-]*:)(?![\/\\])\S*$/i; // no scheme, not site- or protocol-relative

test('the demo page loads nothing from the internet', () => {
  const page = read('index.html');
  const scripts = [...page.matchAll(/<script\b[^>]*>/gi)].map(m => m[0]);
  assert.deepEqual(scripts, ['<script src="decoder.js" defer>']);
  assert.doesNotMatch(page, /<(?:link|iframe|frame|img|image|object|embed|applet|audio|video|source|track|picture|svg|math|base|form|input|portal)\b/i);
  assert.doesNotMatch(page, /@import|url\(|javascript:|\son[a-z]+\s*=/i);
  for (const m of page.matchAll(/http-equiv\s*=\s*["']?([^"'\s>]+)/gi)) assert.equal(m[1], 'Content-Security-Policy');
  for (const m of page.matchAll(/\scontent\s*=\s*"([^"]*)"/gi)) assert.doesNotMatch(m[1], /url\s*=|\/\//i, m[1]);
  for (const [tag] of page.matchAll(/<[a-z][^>]*>/gi)) {
    for (const m of tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      if (!URL_ATTR.test(m[1])) continue;
      const value = m[2] ?? m[3] ?? m[4];
      assert.ok(OURS.test(value) || RELATIVE.test(value), `${m[1]}="${value}" in ${tag}`);
    }
  }
});

test('the demo page sets a Content Security Policy that blocks connections, images, media and forms', () => {
  const page = read('index.html');
  const metas = [...page.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g)];
  assert.equal(metas.length, 1);
  assert.ok(page.indexOf(metas[0][0]) < page.indexOf('<style>'), 'the policy comes before anything it applies to');
  const policy = Object.fromEntries(metas[0][1].split(';').map(d => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v.join(' ')]));
  for (const d of ['connect-src', 'img-src', 'media-src', 'object-src', 'frame-src', 'child-src', 'worker-src', 'font-src', 'manifest-src', 'form-action', 'base-uri']) {
    assert.equal(policy[d], "'none'", d);
  }
});

test('the demo page sends the reply link to futuristasoft.com, not to a local file', () => {
  const page = read('index.html');
  const m = page.match(/<div class="checker-result" id="decoderResult" data-reply-href="([^"]+)"/);
  assert.ok(m, 'decoderResult has data-reply-href');
  assert.equal(m[1], 'https://futuristasoft.com/app-store-rejection-reply-and-appeal?utm_source=github&amp;utm_campaign=decoder');
});

test('the text box opts out of spell check and autofill', () => {
  assert.match(read('index.html'), /<textarea id="decoderInput"[^>]*\sspellcheck="false"[^>]*\sautocomplete="off"/);
});

test('decoder.js uses no network, storage or messaging API', () => {
  const src = read('decoder.js');
  assert.doesNotMatch(src, /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|RTCPeerConnection|importScripts|Worker|SharedWorker|serviceWorker|localStorage|sessionStorage|indexedDB|caches|cookieStore|postMessage|BroadcastChannel)\b|import\s*\(|\bimport\s|new\s+(?:Image|Audio)\b|document\.cookie|window\.open|location\s*=|\.(?:src|action|data|srcset|poster)\s*=|createElement\(\s*['"`](?:script|img|iframe|link|object|embed|audio|video|source|form|base|meta)/);
});

test('the only email address is hello@futuristasoft.com and every web address is on futuristasoft.com', () => {
  for (const name of ['README.md', 'index.html', 'guidelines.json', 'decoder.js', 'LICENSE']) {
    const text = read(name);
    for (const [email] of text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g)) assert.equal(email, 'hello@futuristasoft.com', name);
    for (const [url] of text.matchAll(/[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)\]`]*/gi)) assert.match(url, /^https:\/\/futuristasoft\.com(?:\/|$)/, `${name}: ${url}`);
  }
});

test('no en or em dashes in the published text', () => {
  for (const name of ['README.md', 'index.html', 'guidelines.json', 'decoder.js', 'LICENSE']) {
    assert.doesNotMatch(read(name), /[\u2013\u2014]/, name);
  }
});

test('decoder.js stays safe under a strict Content Security Policy', () => {
  const src = read('decoder.js');
  assert.doesNotMatch(src, /\beval\s*\(|new Function|innerHTML|setTimeout\s*\(\s*['"`]/);
});
