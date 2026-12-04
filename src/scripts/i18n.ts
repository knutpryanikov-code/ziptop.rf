// Переключение языка RU ↔ 中文.
// Перевод применяется на клиенте по точному совпадению строк из словаря ZH,
// выбор хранится в localStorage ('ziptop-lang'). Возврат к RU — через reload,
// исходная разметка всегда русская.
import { ZH } from '../i18n/zh';

export type SiteLang = 'ru' | 'zh';
const STORAGE_KEY = 'ziptop-lang';

export const currentLang = (): SiteLang => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'zh' ? 'zh' : 'ru';
  } catch {
    return 'ru';
  }
};

export const setLang = (lang: SiteLang): void => {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* private mode */
  }
  window.location.reload();
};

const norm = (s: string): string => s.replace(/\s+/g, ' ').trim();

let dict: Map<string, string> | null = null;
const getDict = (): Map<string, string> => {
  if (!dict) {
    dict = new Map(Object.entries(ZH).map(([ru, zh]) => [norm(ru), zh]));
  }
  return dict;
};

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE']);
const ATTRS = ['title', 'placeholder', 'aria-label'] as const;

// Фразовые замены внутри текстовых узлов — для строк, собираемых динамически
// (канбан ремонтов, счётчики «N позиций» и т.п.). Порядок важен.
const PHRASES: [RegExp, string][] = [
  [/Не греет воду/g, '不加热'],
  [/Не греет/g, '不加热'],
  // Демо-имена (латиницей, чтобы читались в китайской версии)
  [/Сергей Н\./g, 'Sergey N.'],
  [/Алексей М\./g, 'Alexey M.'],
  [/Павел С\./g, 'Pavel S.'],
  [/Андрей Л\./g, 'Andrey L.'],
  [/Дмитрий В\./g, 'Dmitry V.'],
  [/Ольга Д\./g, 'Olga D.'],
  [/Игорь С\./g, 'Igor S.'],
  [/Марина К\./g, 'Marina K.'],
  [/Наталья П\./g, 'Natalia P.'],
  [/ООО «СибРемонт»/g, 'SibRemont公司'],
  [/СЦ «РемБытТех»/g, 'RemBytTech服务中心'],
  [/Сильная вибрация/g, '强烈振动'],
  [/Не сливает/g, '不排水'],
  [/Не морозит/g, '不制冷'],
  [/Течь снизу/g, '底部漏水'],
  [/Амортизаторы 100N/g, '减震器100N'],
  [/Сливная помпа/g, '排水泵'],
  [/ТЭН 1900W/g, '加热管1900W'],
  [/Компрессор GMCC/g, 'GMCC压缩机'],
  [/Манжета люка/g, '门封圈'],
  [/Магнетрон/g, '磁控管'],
  [/запчасть:/g, '配件：'],
  [/[Мм]астер:? /g, '师傅：'],
  [/([\d\s][\d\s]*)\s*позици[яий](?![а-яё])/gi, '$1 个商品'],
  [/(\d+)\s*бренда/gi, '$1 个品牌'],
];

function translateTextNode(node: Text): void {
  const raw = node.nodeValue ?? '';
  const key = norm(raw);
  if (key.length < 2 || !/[А-Яа-яЁё]/.test(key)) return;
  const zh = getDict().get(key);
  if (zh) {
    node.nodeValue = zh;
    return;
  }
  let out = raw;
  for (const [re, to] of PHRASES) out = out.replace(re, to);
  if (out !== raw) node.nodeValue = out;
}

function translateAttrs(el: Element): void {
  for (const attr of ATTRS) {
    const v = el.getAttribute(attr);
    if (!v) continue;
    const zh = getDict().get(norm(v));
    if (zh) el.setAttribute(attr, zh);
  }
}

export function translateSubtree(root: ParentNode): void {
  const walker = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = (node as Text).parentElement;
      if (!parent || SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: Text[] = [];
  let n = walker.nextNode();
  while (n) {
    nodes.push(n as Text);
    n = walker.nextNode();
  }
  nodes.forEach(translateTextNode);

  const scope = root instanceof Document || root instanceof DocumentFragment ? root : (root as Element);
  if ('querySelectorAll' in scope) {
    (scope as ParentNode).querySelectorAll('[title],[placeholder],[aria-label]').forEach(translateAttrs);
  }
  if (root instanceof Document) {
    const titleZh = getDict().get(norm(document.title));
    if (titleZh) document.title = titleZh;
    document.documentElement.lang = 'zh-CN';
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (meta) {
      const zh = getDict().get(norm(meta.content));
      if (zh) meta.content = zh;
    }
  }
}

let observer: MutationObserver | null = null;
let scheduled = false;
const pending = new Set<Node>();

function flushPending(): void {
  scheduled = false;
  if (currentLang() !== 'zh') {
    pending.clear();
    return;
  }
  const roots = Array.from(pending);
  pending.clear();
  for (const node of roots) {
    if (!(node instanceof Element) && !(node instanceof Text)) continue;
    if (!node.isConnected) continue;
    if (node instanceof Text) {
      translateTextNode(node);
    } else {
      translateSubtree(node);
    }
  }
}

function startObserver(): void {
  if (observer) return;
  observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      m.addedNodes.forEach((node) => {
        if (node instanceof Element && SKIP_TAGS.has(node.tagName)) return;
        pending.add(node);
      });
      if (m.type === 'characterData') pending.add(m.target);
    }
    if (pending.size && !scheduled) {
      scheduled = true;
      requestAnimationFrame(flushPending);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function paintSwitcher(): void {
  const lang = currentLang();
  document.querySelectorAll<HTMLElement>('[data-lang-set]').forEach((btn) => {
    const active = btn.dataset.langSet === lang;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('bg-slate-900', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('shadow-sm', active);
    btn.classList.toggle('text-slate-500', !active);
  });
}

let clickBound = false;
function bindClicks(): void {
  if (clickBound) return;
  clickBound = true;
  document.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLElement>('[data-lang-set]');
    if (!btn) return;
    event.preventDefault();
    const lang = btn.dataset.langSet === 'zh' ? 'zh' : 'ru';
    if (lang !== currentLang()) setLang(lang);
  });
}

export function initI18n(): void {
  bindClicks();
  paintSwitcher();
  if (currentLang() === 'zh') {
    translateSubtree(document);
    startObserver();
  }
}

initI18n();
document.addEventListener('astro:page-load', initI18n);
