// Tests for what the demo page shows. decoder.js runs in Node against a very small stand-in for the
// browser page, built from the guide cards in index.html. Run from the repository folder: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const unescape = s => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

class Node {
  constructor(tag) {
    this.tag = tag; this.className = ''; this.childNodes = []; this.attrs = {}; this.dataset = {};
    this.hidden = false; this.value = ''; this.listeners = {};
  }
  get textContent() { return this.childNodes.map(c => (typeof c === 'string' ? c : c.textContent)).join(''); }
  set textContent(v) { this.childNodes = [String(v)]; }
  set href(v) { this.attrs.href = String(v); }
  getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; }
  setAttribute(n, v) { this.attrs[n] = String(v); }
  append(...nodes) { this.childNodes.push(...nodes); }
  replaceChildren(...nodes) { this.childNodes = [...nodes]; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  click() { this.listeners.click(); }
  focus() {}
  scrollIntoView() {}
  querySelector(tag) {
    for (const c of this.childNodes) {
      if (typeof c === 'string') continue;
      if (c.tag === tag) return c;
      const found = c.querySelector(tag);
      if (found) return found;
    }
    return null;
  }
  querySelectorAll(tag) {
    return this.childNodes.flatMap(c => (typeof c === 'string' ? [] : [...(c.tag === tag ? [c] : []), ...c.querySelectorAll(tag)]));
  }
  cloneNode() {
    const copy = Object.assign(new Node(this.tag), { className: this.className, attrs: { ...this.attrs }, dataset: { ...this.dataset } });
    copy.childNodes = this.childNodes.map(c => (typeof c === 'string' ? c : c.cloneNode()));
    return copy;
  }
}

function el(tag, children = [], attrs = {}) {
  const n = new Node(tag);
  n.childNodes = children;
  n.attrs = attrs;
  return n;
}

// Builds the page from index.html, runs decoder.js in it and returns the parts the tests use.
function openDemo() {
  const page = read('index.html');
  const cardRe = /<li class="dec-item" data-keys="([^"]+)">\s*<a href="([^"]+)"><b>(.*?)<\/b><span>(.*?)<\/span><\/a>\s*<p class="dec-first"><b>What to do first:<\/b> (.*?)<\/p>\s*<\/li>/g;
  const items = [...page.matchAll(cardRe)].map(([, keys, href, title, summary, first]) => {
    const li = el('li', [
      el('a', [el('b', [unescape(title)]), el('span', [unescape(summary)])], { href: unescape(href) }),
      el('p', [el('b', ['What to do first:']), ` ${unescape(first)}`]),
    ]);
    li.className = 'dec-item';
    li.dataset.keys = unescape(keys);
    return li;
  });
  assert.equal(items.length, (page.match(/class="dec-item"/g) || []).length, 'every card was read');
  const byId = { decoderInput: el('textarea'), decoderGo: el('button'), decoderClear: el('button'), decoderResult: el('div') };
  const replyHref = page.match(/id="decoderResult" data-reply-href="([^"]+)"/);
  if (replyHref) byId.decoderResult.dataset.replyHref = unescape(replyHref[1]);
  byId.decoderResult.hidden = true;
  const document = {
    getElementById: id => byId[id] || null,
    querySelectorAll: sel => (sel === '#decoderList .dec-item' ? items : []),
    createElement: tag => el(tag),
  };
  vm.runInNewContext(read('decoder.js'), { document });
  const decode = text => {
    byId.decoderInput.value = text;
    byId.decoderGo.click();
    return byId.decoderResult;
  };
  return { decode, byId };
}

const guidelines = JSON.parse(read('guidelines.json'));
const guideFor = key => guidelines.find(g => g.keys.includes(key));
const rows = result => result.querySelectorAll('li');
const notes = row => row.childNodes.filter(c => typeof c !== 'string' && c.className === 'dec-note').map(c => c.textContent);

test('"Guideline 2.1 - Information Needed" opens the 2.1 guide at what to reply', () => {
  const result = openDemo().decode('Guideline 2.1 - Information Needed\nWe need more information about your app.');
  const [row] = rows(result);
  assert.equal(row.querySelector('a').getAttribute('href'), `${guideFor('2.1').guide_url}#information-needed`);
  assert.ok(notes(row).some(n => n.includes('Information Needed')));
});

test('"Information Needed" is found with a letter, any dash, a colon, a line break or nothing between', () => {
  const opensAtReply = text => rows(openDemo().decode(text))[0].querySelector('a').getAttribute('href') === `${guideFor('2.1').guide_url}#information-needed`;
  for (const text of ['Guideline 2.1(a) - Information Needed', 'guideline 2.1 (a) - information needed', 'Guideline 2.1 – Information Needed',
    'Guideline 2.1 — Information Needed', 'Guideline 2.1: Information Needed', 'Guideline 2.1\n\nInformation Needed', 'Guideline 2.1 Information Needed']) {
    assert.ok(opensAtReply(text), text);
  }
  for (const text of ['Guideline 2.1 -- Information Needed', 'Guideline 2.1 - Performance - Information Needed later']) {
    assert.ok(!opensAtReply(text), text);
  }
});

test('a long run of spaces after "Guideline 2.1" stays fast', () => {
  const start = Date.now();
  openDemo().decode('Guideline 2.1' + ' '.repeat(5000) + 'Information');
  assert.ok(Date.now() - start < 1000, `${Date.now() - start} ms`);
});

test('a plain 2.1 rejection links to the top of the guide, with no note', () => {
  const [row] = rows(openDemo().decode('Guideline 2.1 - Performance - App Completeness'));
  assert.equal(row.querySelector('a').getAttribute('href'), guideFor('2.1').guide_url);
  assert.deepEqual(notes(row), []);
});

test('every result ends with a link to the reply and appeal guide on futuristasoft.com', () => {
  const result = openDemo().decode('Guidelines 2.1, 4.3(a) and 5.1.1 (v)');
  const links = result.querySelectorAll('a');
  assert.equal(links.at(-1).getAttribute('href'), 'https://futuristasoft.com/app-store-rejection-reply-and-appeal?utm_source=github&utm_campaign=decoder');
  assert.equal(rows(result).length, 3);
});

test('the closest guide is marked as such, and an unknown guideline says there is no guide yet', () => {
  const [closest, unknown] = rows(openDemo().decode('Guideline 5.1.3 and Guideline 9.9'));
  assert.equal(closest.querySelector('a').getAttribute('href'), guideFor('5.1.1').guide_url);
  assert.ok(notes(closest).some(n => n.includes('closest one')));
  assert.equal(unknown.querySelector('a'), null);
  assert.ok(notes(unknown).some(n => n.includes('don’t have a guide for this one yet')));
});

test('empty text, text with no guideline, and Clear', () => {
  const { decode, byId } = openDemo();
  assert.equal(decode('  ').textContent, 'Paste Apple’s message first.');
  assert.match(decode('Your build 1.2.3 crashed.').textContent, /couldn’t find a guideline number/);
  byId.decoderClear.click();
  assert.equal(byId.decoderResult.hidden, true);
  assert.equal(byId.decoderInput.value, '');
});
