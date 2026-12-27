import { translateNow } from './runtime';

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const SKIP_TEXT = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'INPUT']);
const SKIP_ATTR = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE']);

let observer: MutationObserver | null = null;
let scheduled = false;
const pending = new Set<Node>();

// The English source and the last translation we wrote, per node and attribute.
// React may reset a node to English at any time; the source lets us translate it again.
const textSource = new WeakMap<Text, string>();
const textApplied = new WeakMap<Text, string>();
const attrSource = new WeakMap<Element, Map<string, string>>();
const attrApplied = new WeakMap<Element, Map<string, string>>();
const i18nHtml = new WeakMap<Element, string>();
let titleSource: string | null = null;
let titleApplied: string | null = null;

function skipped(el: Element | null, forText: boolean): boolean {
  const tags = forText ? SKIP_TEXT : SKIP_ATTR;
  for (let node = el; node; node = node.parentElement) {
    if (tags.has(node.tagName)) return true;
    if (node.getAttribute('translate') === 'no' || node.hasAttribute('data-no-i18n')) return true;
    if (node.getAttribute('contenteditable') === 'true' || node.classList.contains('ProseMirror')) return true;
  }
  return false;
}

function translateText(node: Text) {
  const cur = node.nodeValue ?? '';
  if (!cur.trim() || skipped(node.parentElement, true)) return;
  const src = textSource.get(node);
  const applied = textApplied.get(node);
  if (src === undefined || (cur !== applied && cur !== src)) textSource.set(node, cur);
  const source = textSource.get(node)!;
  const out = translateNow(source);
  if (out !== cur) node.nodeValue = out;
  textApplied.set(node, out);
}

function translateAttrs(el: Element) {
  if (skipped(el, false)) return;
  let src = attrSource.get(el);
  if (!src) { src = new Map(); attrSource.set(el, src); }
  let app = attrApplied.get(el);
  if (!app) { app = new Map(); attrApplied.set(el, app); }
  for (const attr of ATTRS) {
    const cur = el.getAttribute(attr);
    if (cur == null || !cur.trim()) continue;
    const s = src.get(attr);
    const a = app.get(attr);
    if (s === undefined || (cur !== a && cur !== s)) src.set(attr, cur);
    const source = src.get(attr)!;
    const out = translateNow(source);
    if (out !== cur) el.setAttribute(attr, out);
    app.set(attr, out);
  }
}

/** Elements marked data-i18n hold a phrase split across spans; translate it as one piece. */
function translateI18n(el: Element) {
  const key = el.getAttribute('data-i18n');
  if (!key) return;
  if (!i18nHtml.has(el)) i18nHtml.set(el, el.innerHTML);
  const tr = translateNow(key);
  if (tr === key) {
    if (el.hasAttribute('data-i18n-applied')) { el.innerHTML = i18nHtml.get(el)!; el.removeAttribute('data-i18n-applied'); }
  } else if (el.textContent !== tr) {
    el.textContent = tr;
    el.setAttribute('data-i18n-applied', '1');
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { translateText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (skipped(el, false)) return;
    translateAttrs(el);
    if (el.hasAttribute('data-i18n')) { translateI18n(el); return; }
    if (SKIP_TEXT.has(el.tagName)) return;
  }
  for (const child of root.childNodes) walk(child);
}

function translateTitle() {
  const cur = document.title;
  if (!cur) return;
  if (titleSource === null || (cur !== titleApplied && cur !== titleSource)) titleSource = cur;
  const out = translateNow(titleSource);
  if (out !== cur) document.title = out;
  titleApplied = out;
}

function flush() {
  scheduled = false;
  const nodes = [...pending];
  pending.clear();
  for (const node of nodes) {
    if (!node.isConnected) continue;
    if (node.nodeType === Node.TEXT_NODE) translateText(node as Text);
    else if (node.nodeType === Node.ELEMENT_NODE) {
      translateAttrs(node as Element);
      walk(node);
    }
  }
  translateTitle();
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(flush);
}

function onMutations(mutations: MutationRecord[]) {
  for (const m of mutations) {
    if (m.type === 'childList') m.addedNodes.forEach((n) => pending.add(n));
    else pending.add(m.target);
  }
  schedule();
}

/** Starts watching the page and translates what is already there. */
export function startTranslator() {
  if (observer || typeof document === 'undefined') return;
  observer = new MutationObserver(onMutations);
  observer.observe(document.body, {
    childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS,
  });
  const title = document.querySelector('title');
  if (title) observer.observe(title, { childList: true, characterData: true, subtree: true });
  walk(document.body);
  translateTitle();
}

export function stopTranslator() {
  observer?.disconnect();
  observer = null;
  pending.clear();
}

/** Applies a new dictionary to the whole page, or restores English with an empty one. */
export function applyDictionary() {
  if (typeof document === 'undefined' || !document.body) return;
  walk(document.body);
  translateTitle();
}
