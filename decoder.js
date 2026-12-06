// App Store rejection decoder: finds guideline numbers in the pasted text and shows our guide for
// each. Everything happens in this page: the text is never sent or stored.
(() => {
  const twoSegs = code => code.split('.').slice(0, 2).join('.');

  // Apple writes "Guideline 4.3(a) - Design - Spam"; people also paste "guideline 2.1", "5.1.1 (v)"
  // or a list such as "Guidelines 2.1, 4.3(a) and 5.1.1"
  const ONE = String.raw`\d{1,2}(?:\.\d+){0,3}(?!\d)\s*(?:\(\s*[a-z]{1,4}\s*\))?`;
  // Later items in a list must look like a guideline (1.x to 5.x), so "2.1 and 17.0 users" is only 2.1
  const NEXT = String.raw`[1-5](?:\.\d+){1,3}\s*(?:\(\s*[a-z]{1,4}\s*\))?`;
  // A comma may be followed by "and" or "or" ("Guidelines 2.1, 4.3, and 5.1.1")
  const LIST = new RegExp(String.raw`guidelines?\s+(${ONE}(?:\s*(?:,(?:\s*(?:and|or)\b)?|&|\band\b|\bor\b)\s*${NEXT})*)`, 'gi');
  const PATTERN = /(\d{1,2}(?:\.\d+){0,3})(?!\d)\s*(?:\(\s*([a-z]{1,4})\s*\))?/gi;
  const codes = text => [...text.matchAll(LIST)].flatMap(l => [...l[1].matchAll(PATTERN)]);

  // The matching on its own, with no page, so it can be tested in Node. groups: one entry per guide
  // card in page order, each its keys (an array, or a space-separated string as in data-keys).
  // Returns a Map in the order found: code -> {index, keys, exact}. index is the card's position
  // (-1 if no guide is close); exact is false when it's the closest guide, not this guideline's own.
  function decode(text, groups) {
    const lists = groups.map(g => (typeof g === 'string' ? g.split(' ') : g));
    // key -> the guide card for it, e.g. "5.1.1(v)" or "4.3"
    const byKey = new Map();
    lists.forEach((keys, i) => keys.forEach(k => byKey.set(k, i)));
    const found = new Map();
    for (const m of codes(text)) {
      const num = m[1];
      const suffix = m[2] ? `(${m[2].toLowerCase()})` : '';
      const code = num + suffix;
      if (found.has(code)) continue;
      let index = byKey.has(code) ? byKey.get(code) : byKey.has(num) ? byKey.get(num) : -1;
      const exact = index !== -1;
      if (!exact) {
        // 2.3.7 -> the 2.3 guide; 5.1.3 -> the 5.1.1 privacy guide (closest we have)
        index = lists.findIndex(keys => keys.some(k => num.startsWith(k + '.')));
        if (index === -1) index = lists.findIndex(keys => keys.some(k => twoSegs(k.replace(/\(.*\)/, '')) === twoSegs(num)));
      }
      found.set(code, { index, keys: index === -1 ? [] : lists[index], exact });
    }
    return found;
  }

  // Exported here, before the page code: in Node there is no document, so the page code is skipped.
  // Only decode(): LIST and PATTERN are /g regexes whose lastIndex a caller could move.
  if (typeof module !== 'undefined' && module.exports) module.exports = { decode };
  if (typeof document === 'undefined') return;

  const input = document.getElementById('decoderInput');
  const go = document.getElementById('decoderGo');
  const clear = document.getElementById('decoderClear');
  const out = document.getElementById('decoderResult');
  const items = [...document.querySelectorAll('#decoderList .dec-item')];
  if (!input || !go || !out || !items.length) return;
  const groups = items.map(li => li.dataset.keys.split(' '));

  function find(text) {
    const found = new Map(); // code -> {li, exact}
    for (const [code, { index, exact }] of decode(text, groups)) found.set(code, { li: items[index], exact });
    return found;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function render() {
    const text = input.value.trim();
    out.replaceChildren();
    out.hidden = false;
    if (!text) {
      out.append(el('p', '', 'Paste Apple’s message first.'));
      return;
    }
    const found = find(text);
    if (!found.size) {
      out.append(el('p', 'checker-score', 'We couldn’t find a guideline number in that text.'));
      out.append(el('p', '', 'Apple’s message usually starts with a line like “Guideline 2.1 - Performance - App Completeness”. Paste the whole message, or pick from the guides below.'));
      return;
    }
    out.append(el('p', 'checker-score', found.size === 1
      ? 'Apple’s message names 1 guideline:'
      : `Apple’s message names ${found.size} guidelines. Fix them all before you resubmit:`));
    const ul = el('ul', 'guide-list dec-found');
    // "Guideline 2.1 - Information Needed" asks questions rather than reporting a bug. Written so a
    // long run of spaces after 2.1 can't make it slow.
    const infoNeeded = /guideline\s+2\.1(?:\s*\(\s*[a-z]{1,4}\s*\))?\s*(?:[-\u2013\u2014:]\s*)?information needed/i.test(text);
    for (const [code, { li, exact }] of found) {
      const row = el('li', 'dec-item');
      row.append(el('p', 'dec-code mono', `Guideline ${code}`));
      if (li) {
        const card = li.cloneNode(true);
        if (!exact) row.append(el('p', 'dec-note', 'We don’t have a guide for this exact guideline. This is the closest one:'));
        if (infoNeeded && li.dataset.keys.split(' ').includes('2.1')) {
          const link = card.querySelector('a');
          if (link) link.setAttribute('href', `${link.getAttribute('href')}#information-needed`);
          row.append(el('p', 'dec-note', 'Your message says “Information Needed”: the guide below opens at what to reply.'));
        }
        row.append(...card.childNodes);
      } else {
        row.append(el('p', 'dec-note', 'We don’t have a guide for this one yet. Send us Apple’s message and we’ll tell you what it means.'));
      }
      ul.append(row);
    }
    out.append(ul);
    const next = el('p', '');
    next.append('When it’s fixed, see ');
    const a = el('a', '', 'how to reply to Apple, and when to appeal');
    // The live page has no data-reply-href; the offline demo sets a full futuristasoft.com address
    a.href = out.dataset.replyHref || '/app-store-rejection-reply-and-appeal';
    next.append(a, '.');
    out.append(next);
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  go.addEventListener('click', render);
  clear.addEventListener('click', () => { input.value = ''; out.hidden = true; out.replaceChildren(); input.focus(); });
})();
