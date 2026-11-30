import { redactSensitiveText } from '../../shared/storage';
import {
  PUBLISHED_URL_PATTERNS,
  validatePublicHttpsUrl,
  validatePublishedUrl,
} from '../../shared/url-validation';
import type {
  DraftInjectReport,
  ExtensionPendingTaskDto,
  FailedImageDetail,
  ImageUploadResult,
  LocalImageUploader,
  PlatformDraftAdapter,
} from '../types';

export const XIAOHONGSHU_EDITOR_ENTRY_URL =
  'https://creator.xiaohongshu.com/publish/publish' as const;

export const XIAOHONGSHU_PUBLISHED_URL_PATTERNS: readonly RegExp[] =
  PUBLISHED_URL_PATTERNS.XIAOHONGSHU_EXT;

export const XIAOHONGSHU_MAX_TITLE_LENGTH = 20;

export const XIAOHONGSHU_OPERATOR_REMINDERS: readonly string[] = [
  '请在小红书创作平台人工核对封面图与配图顺序，并补充合适的话题标签（#话题）。',
  '请核对笔记内容符合小红书社区规范与广告法要求，确认无误后再手动点击「发布」。',
] as const;

const CAPTURE_BAR_HOST_ID = 'geomix-extension-capture-host';

const XHS_CREATOR_HOST = 'creator.xiaohongshu.com';
const XHS_PUBLIC_HOST = 'www.xiaohongshu.com';

const XHS_EDITOR_PATH_PATTERN = /^\/publish\/(?:publish|update)(?:\/[a-zA-Z0-9_-]+)?\/?$/i;
const XHS_LOGIN_PATH_PATTERN =
  /(?:^|\/)(?:login|auth|signin|sign-in|passport|sso|oauth)(?:\/|$)/i;
const XHS_PUBLIC_NOTE_ID_PATTERN =
  /^https:\/\/www\.xiaohongshu\.com\/(?:explore|discovery\/item)\/([a-zA-Z0-9]{16,32})$/;
const XHS_PATH_NOTE_ID_PATTERN = /^\/(?:explore|discovery\/item)\/([a-zA-Z0-9]{16,32})\/?$/;

const ENCODED_PATH_SEPARATOR_PATTERN = /%2f|%5c/i;
const DOUBLE_ENCODED_DOT_PATTERN = /%252e/i;

const LOGIN_CONTAINER_SELECTORS = [
  '.login-container',
  '.login-box',
  '.login-modal',
  '.xhs-login-modal',
  '.reds-login-modal',
  '[data-xhs-login]:not([data-xhs-login="false"])',
  '[data-auth-state="logged-out"]',
  '[data-testid="login-modal"]',
  '#login-modal',
  '.qrcode-login',
  '[class*="qrcode-login" i]',
  '[class*="login-qrcode" i]',
] as const;

const LOGIN_FORM_SELECTORS = [
  'form[action*="login" i]',
  'form[action*="auth" i]',
  'form[action*="passport" i]',
  'form[action*="sso" i]',
  'input[type="password"]',
] as const;

const DIALOG_OR_LOGIN_SCAN_SELECTORS = [
  '[role="dialog"]',
  '.d-modal',
  '.reds-modal',
  '.modal',
  '.dialog',
  '[class*="login" i]',
  '[id*="login" i]',
] as const;

const AUTH_DIALOG_TEXT_PATTERN =
  /(?:登录小红书|小红书创作服务平台登录|短信登录|手机号登录|验证码登录|扫码登录|密码登录|账号登录|请先登录|登录后继续|立即登录)/;

const FULL_PAGE_LOGIN_TITLE_PATTERN =
  /(?:小红书创作服务平台.*登录|登录\s*[-_|]?\s*小红书|账号登录)/i;

const FULL_PAGE_LOGIN_BODY_PATTERN =
  /(?:登录小红书|短信登录|手机号登录|验证码登录|扫码登录|请先登录|登录后继续)/;

const TITLE_INPUT_SELECTORS = [
  'input[data-xhs-title]',
  'textarea[data-xhs-title]',
  '.titleInput input.d-text',
  '.titleInput input',
  '.title-container input.d-text',
  '.title-container input',
  '.title-input input',
  'input.d-text[placeholder*="填写标题"]',
  'input.d-text[placeholder*="标题"]',
  'input[placeholder*="填写标题"]',
  'input[placeholder*="标题"]',
  'textarea[placeholder*="填写标题"]',
  'textarea[placeholder*="标题"]',
  'input[aria-label*="标题"]',
  'textarea[aria-label*="标题"]',
  '[data-xhs-title][contenteditable="true"]',
  '[data-xhs-title][contenteditable=""]',
] as const;

const FORBIDDEN_TITLE_INPUT_TYPES: ReadonlySet<string> = new Set([
  'hidden',
  'file',
  'checkbox',
  'radio',
  'password',
  'submit',
  'button',
]);

const BODY_EDITOR_SELECTORS = [
  '#quillEditor .ql-editor[contenteditable="true"]',
  '#quillEditor .ql-editor[contenteditable=""]',
  '.tiptap.ProseMirror[contenteditable="true"]',
  '.tiptap.ProseMirror[contenteditable=""]',
  '[data-xhs-editor-body][contenteditable="true"]',
  '[data-xhs-editor-body][contenteditable=""]',
  '.ql-editor[contenteditable="true"]',
  '.ql-editor[contenteditable=""]',
  '.ProseMirror[contenteditable="true"]',
  '.ProseMirror[contenteditable=""]',
  '[data-placeholder*="填写正文"][contenteditable="true"]',
  '[data-placeholder*="正文"][contenteditable="true"]',
  '[data-placeholder*="描述"][contenteditable="true"]',
  '[role="textbox"][contenteditable="true"]',
  '[role="textbox"][contenteditable=""]',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  'textarea[data-xhs-editor-body]',
  'textarea[placeholder*="填写正文"]',
  'textarea[placeholder*="正文"]',
  'textarea[placeholder*="描述"]',
] as const;

const IMAGE_FILE_INPUT_SELECTORS = [
  'input[type="file"][data-xhs-image-upload]',
  '.upload-wrapper input[type="file"]',
  'input.upload-input[type="file"]',
  'input[type="file"][accept*="image" i]',
  'input[type="file"][accept*=".png" i]',
  'input[type="file"][accept*=".jpg" i]',
  'input[type="file"][accept*=".jpeg" i]',
  'input[type="file"][accept*=".webp" i]',
  'input[type="file"]',
] as const;

const VIDEO_ONLY_ACCEPT_PATTERN = /(?:video\/|\.mp4|\.mov|\.avi|\.mkv|\.flv)/i;
const IMAGE_ACCEPT_PATTERN = /(?:image\/|\.png|\.jpg|\.jpeg|\.webp|\.gif|\.bmp|\.avif)/i;

const DISABLED_BUTTON_CLASSES = new Set([
  'disabled',
  'is-disabled',
  'd-button-disabled',
  'reds-button-disabled',
]);

const ALLOWED_ROLE_BUTTON_TAGS: ReadonlySet<string> = new Set([
  'DIV',
  'SPAN',
  'LI',
  'P',
  'I',
  'EM',
  'STRONG',
  'B',
]);

const FORM_SUBMIT_OVERRIDE_ATTRS = [
  'formaction',
  'formmethod',
  'formtarget',
  'formenctype',
  'formnovalidate',
] as const;

const INLINE_POINTER_HANDLER_ATTRS: ReadonlySet<string> = new Set([
  'onclick',
  'onmousedown',
  'onmouseup',
  'onpointerdown',
  'onpointerup',
  'ondblclick',
  'onauxclick',
]);

const INTERACTIVE_ANCESTOR_ROLES: ReadonlySet<string> = new Set(['button', 'link', 'menuitem']);

const INVISIBLE_AND_WHITESPACE_PATTERN = /[\s\p{Cf}]+/gu;

const SAFE_DRAFT_BUTTON_LABELS: ReadonlySet<string> = new Set([
  '存草稿',
  '保存草稿',
  '存为草稿',
  '保存为草稿',
  '暂存离开',
  '暂存草稿',
]);

// Fail-closed guard pattern used strictly to reject any non-draft action button.
const FORBIDDEN_PUBLISH_GUARD_PATTERN =
  /(?:发布|发表|提交|审核|预览|定时|群发|推送|上线|删除|清空|作废|publish|submit|audit|review|release|preview|schedule|approve|delete|remove|discard)/i;

const BLOCKED_SUBTREE_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'svg',
  'math',
  'noscript',
  'template',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'audio',
  'video',
  'source',
  'canvas',
  'img',
  'picture',
]);

const ALLOWED_HTML_TAGS = new Set([
  'p',
  'br',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'pre',
  'code',
  'div',
  'section',
  'article',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'ins',
  'mark',
  'ul',
  'ol',
  'li',
]);

const BLOCK_TEXT_TAGS = new Set([
  'p',
  'div',
  'section',
  'article',
  'blockquote',
  'pre',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'tr',
]);

const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

function isCaptureBarNode(element: Element): boolean {
  return element.id === CAPTURE_BAR_HOST_ID || element.closest(`#${CAPTURE_BAR_HOST_ID}`) !== null;
}

function isElementVisible(element: Element): boolean {
  if (!element.isConnected) {
    return false;
  }
  let current: Element | null = element;
  while (current) {
    if (current.hasAttribute('hidden')) {
      return false;
    }
    if (current.getAttribute('aria-hidden') === 'true') {
      return false;
    }
    const style = current.getAttribute('style') ?? '';
    if (
      /(?:^|;)\s*display\s*:\s*none\b/i.test(style) ||
      /(?:^|;)\s*visibility\s*:\s*hidden\b/i.test(style)
    ) {
      return false;
    }
    const view = current.ownerDocument?.defaultView;
    if (view && typeof view.getComputedStyle === 'function') {
      try {
        const computed = view.getComputedStyle(current);
        if (computed.display === 'none' || computed.visibility === 'hidden') {
          return false;
        }
      } catch {
        // Ignore computed style failures in detached/jsdom edge cases.
      }
    }
    current = current.parentElement;
  }
  return true;
}

function decodeSafePathVariants(rawPath: string): string | null {
  if (
    ENCODED_PATH_SEPARATOR_PATTERN.test(rawPath) ||
    DOUBLE_ENCODED_DOT_PATTERN.test(rawPath) ||
    rawPath.includes('\\')
  ) {
    return null;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  if (decoded.includes('\\') || decoded.split('/').some((seg) => seg === '.' || seg === '..')) {
    return null;
  }
  return decoded;
}

function isXiaohongshuEditorUrl(url: URL): boolean {
  if (
    url.protocol !== 'https:' ||
    url.hostname.toLowerCase() !== XHS_CREATOR_HOST ||
    url.port !== '' ||
    url.username !== '' ||
    url.password !== ''
  ) {
    return false;
  }
  const decodedPath = decodeSafePathVariants(url.pathname);
  if (decodedPath === null) {
    return false;
  }
  if (XHS_LOGIN_PATH_PATTERN.test(decodedPath)) {
    return false;
  }
  return XHS_EDITOR_PATH_PATTERN.test(decodedPath);
}

function hasNonEditorXiaohongshuDocUrl(doc: Document): boolean {
  const rawHref = doc.location?.href ?? doc.URL;
  if (!rawHref || rawHref === 'about:blank') {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(rawHref);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') {
    return false;
  }
  if (XHS_LOGIN_PATH_PATTERN.test(parsed.pathname)) {
    return true;
  }
  if (parsed.hostname.toLowerCase() === XHS_CREATOR_HOST) {
    return !isXiaohongshuEditorUrl(parsed);
  }
  return false;
}

function hasVisibleLoginGate(doc: Document): boolean {
  for (const selector of LOGIN_CONTAINER_SELECTORS) {
    const nodes = doc.querySelectorAll(selector);
    for (const node of nodes) {
      if (!isCaptureBarNode(node) && isElementVisible(node)) {
        return true;
      }
    }
  }

  for (const selector of LOGIN_FORM_SELECTORS) {
    const nodes = doc.querySelectorAll(selector);
    for (const node of nodes) {
      if (!isCaptureBarNode(node) && isElementVisible(node)) {
        return true;
      }
    }
  }

  for (const selector of DIALOG_OR_LOGIN_SCAN_SELECTORS) {
    const nodes = doc.querySelectorAll(selector);
    for (const node of nodes) {
      if (isCaptureBarNode(node) || !isElementVisible(node)) {
        continue;
      }
      const text = (node.textContent ?? '').trim();
      if (text.length > 0 && AUTH_DIALOG_TEXT_PATTERN.test(text)) {
        return true;
      }
    }
  }

  const titleText = (doc.title ?? '').trim();
  if (titleText.length > 0 && FULL_PAGE_LOGIN_TITLE_PATTERN.test(titleText)) {
    return true;
  }

  const bodyText = (doc.body?.textContent ?? '').trim();
  if (bodyText.length > 0 && bodyText.length < 300 && FULL_PAGE_LOGIN_BODY_PATTERN.test(bodyText)) {
    const hasEditor = findTitleElement(doc) !== null && findBodyEditorElement(doc, null) !== null;
    if (!hasEditor) {
      return true;
    }
  }

  return false;
}

function isUsableTitleElement(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  if (isCaptureBarNode(element) || !isElementVisible(element)) {
    return false;
  }
  if (element instanceof HTMLInputElement) {
    const type = (element.getAttribute('type') ?? 'text').trim().toLowerCase();
    if (FORBIDDEN_TITLE_INPUT_TYPES.has(type)) {
      return false;
    }
    return !element.disabled && !element.readOnly;
  }
  if (element instanceof HTMLTextAreaElement) {
    return !element.disabled && !element.readOnly;
  }
  return element.isContentEditable || element.getAttribute('contenteditable') === 'true';
}

function findTitleElement(doc: Document): HTMLElement | null {
  for (const selector of TITLE_INPUT_SELECTORS) {
    const candidates = doc.querySelectorAll(selector);
    for (const candidate of candidates) {
      if (isUsableTitleElement(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

function isUsableBodyEditor(element: Element, titleElement: HTMLElement | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  if (isCaptureBarNode(element) || !isElementVisible(element)) {
    return false;
  }
  if (titleElement && (element === titleElement || titleElement.contains(element))) {
    return false;
  }
  if (element instanceof HTMLTextAreaElement) {
    return !element.disabled && !element.readOnly;
  }
  const attr = element.getAttribute('contenteditable');
  return element.isContentEditable || attr === 'true' || attr === '';
}

function findBodyEditorElement(
  doc: Document,
  titleElement: HTMLElement | null,
): HTMLElement | null {
  for (const selector of BODY_EDITOR_SELECTORS) {
    const candidates = doc.querySelectorAll(selector);
    for (const candidate of candidates) {
      if (isUsableBodyEditor(candidate, titleElement)) {
        return candidate;
      }
    }
  }
  return null;
}

function isImageAcceptingFileInput(input: HTMLInputElement): boolean {
  if (input.disabled || isCaptureBarNode(input)) {
    return false;
  }
  const accept = (input.getAttribute('accept') ?? '').trim();
  if (accept.length === 0) {
    const hint = `${input.className} ${input.name} ${input.id} ${input.getAttribute('aria-label') ?? ''}`;
    if (/video/i.test(hint) && !/image|img|pic|photo/i.test(hint)) {
      return false;
    }
    return true;
  }
  if (IMAGE_ACCEPT_PATTERN.test(accept)) {
    return true;
  }
  if (VIDEO_ONLY_ACCEPT_PATTERN.test(accept)) {
    return false;
  }
  return false;
}

function findImageFileInput(doc: Document): HTMLInputElement | null {
  for (const selector of IMAGE_FILE_INPUT_SELECTORS) {
    const candidates = doc.querySelectorAll(selector);
    for (const candidate of candidates) {
      if (candidate instanceof HTMLInputElement && isImageAcceptingFileInput(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

function setNativeControlValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const view = element.ownerDocument?.defaultView;
  const proto =
    element instanceof HTMLTextAreaElement
      ? (view?.HTMLTextAreaElement?.prototype ?? HTMLTextAreaElement.prototype)
      : (view?.HTMLInputElement?.prototype ?? HTMLInputElement.prototype);
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor && typeof descriptor.set === 'function') {
    descriptor.set.call(element, value);
  } else {
    element.value = value;
  }
}

function injectTitle(doc: Document, titleElement: HTMLElement, title: string): void {
  const view = doc.defaultView;
  if (titleElement instanceof HTMLInputElement || titleElement instanceof HTMLTextAreaElement) {
    titleElement.focus();
    setNativeControlValue(titleElement, title);
    const InputEventCtor = view?.InputEvent ?? InputEvent;
    titleElement.dispatchEvent(
      new InputEventCtor('input', {
        bubbles: true,
        cancelable: true,
        data: title,
        inputType: 'insertText',
      }),
    );
    titleElement.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }

  titleElement.focus();
  titleElement.textContent = title;
  const InputEventCtor = view?.InputEvent ?? InputEvent;
  titleElement.dispatchEvent(
    new InputEventCtor('input', {
      bubbles: true,
      cancelable: true,
      data: title,
      inputType: 'insertText',
    }),
  );
  titleElement.dispatchEvent(new Event('change', { bubbles: true }));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function markdownToSafeHtml(markdown: string): string {
  const normalized = markdown.replace(/\r\n?/g, '\n').trim();
  if (normalized.length === 0) {
    return '';
  }
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  return paragraphs
    .map((block) => {
      const lines = block.split('\n').map((line) => escapeHtml(line.trimEnd()));
      return `<p>${lines.join('<br>')}</p>`;
    })
    .join('');
}

function sanitizeNodeInto(doc: Document, source: Node, targetParent: Node): void {
  if (source.nodeType === Node.TEXT_NODE) {
    const text = source.textContent ?? '';
    if (text.length > 0) {
      targetParent.appendChild(doc.createTextNode(text));
    }
    return;
  }

  if (source.nodeType !== Node.ELEMENT_NODE) {
    return;
  }

  const element = source as Element;
  const tag = element.tagName.toLowerCase();
  if (BLOCKED_SUBTREE_TAGS.has(tag)) {
    return;
  }

  if (!ALLOWED_HTML_TAGS.has(tag)) {
    for (const child of Array.from(element.childNodes)) {
      sanitizeNodeInto(doc, child, targetParent);
    }
    return;
  }

  const cleanElement = doc.createElementNS(HTML_NAMESPACE, tag);
  for (const child of Array.from(element.childNodes)) {
    sanitizeNodeInto(doc, child, cleanElement);
  }
  targetParent.appendChild(cleanElement);
}

function extractPlainTextFromFragment(root: Node): string {
  const parts: string[] = [];

  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') {
      parts.push('\n');
      return;
    }
    const isBlock = BLOCK_TEXT_TAGS.has(tag);
    if (isBlock && parts.length > 0 && !parts[parts.length - 1]?.endsWith('\n')) {
      parts.push('\n');
    }
    for (const child of Array.from(el.childNodes)) {
      walk(child);
    }
    if (isBlock && !parts[parts.length - 1]?.endsWith('\n')) {
      parts.push('\n');
    }
  };

  walk(root);
  return parts
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

type SanitizedBody = {
  html: string;
  plainText: string;
  fragment: DocumentFragment;
};

function sanitizeRichHtml(doc: Document, rawHtml: string): SanitizedBody {
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(rawHtml, 'text/html');
  const fragment = doc.createDocumentFragment();

  for (const child of Array.from(parsedDoc.body.childNodes)) {
    sanitizeNodeInto(doc, child, fragment);
  }

  const container = doc.createElement('div');
  container.appendChild(fragment.cloneNode(true));
  const plainText = extractPlainTextFromFragment(container);

  return {
    html: container.innerHTML,
    plainText,
    fragment,
  };
}

function createPasteEvent(doc: Document, html: string, plainText: string): Event {
  const view = doc.defaultView;
  const DataTransferCtor =
    view?.DataTransfer ?? (typeof DataTransfer !== 'undefined' ? DataTransfer : undefined);

  let clipboardData: DataTransfer | null = null;
  if (typeof DataTransferCtor === 'function') {
    try {
      clipboardData = new DataTransferCtor();
      clipboardData.setData('text/plain', plainText);
      clipboardData.setData('text/html', html);
    } catch {
      clipboardData = null;
    }
  }

  if (!clipboardData) {
    const store = new Map<string, string>([
      ['text/plain', plainText],
      ['text/html', html],
    ]);
    clipboardData = {
      getData: (type: string) => store.get(type) ?? '',
      setData: (type: string, data: string) => {
        store.set(type, data);
      },
      types: ['text/plain', 'text/html'],
      files: [] as unknown as FileList,
      items: [] as unknown as DataTransferItemList,
    } as unknown as DataTransfer;
  }

  const ClipboardEventCtor = view?.ClipboardEvent ?? globalThis.ClipboardEvent;
  if (typeof ClipboardEventCtor === 'function') {
    try {
      const event = new ClipboardEventCtor('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData,
      });
      if (!event.clipboardData) {
        Object.defineProperty(event, 'clipboardData', {
          value: clipboardData,
          configurable: true,
        });
      }
      return event;
    } catch {
      // Fallback to generic Event with clipboardData property.
    }
  }

  const fallbackEvent = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(fallbackEvent, 'clipboardData', {
    value: clipboardData,
    configurable: true,
  });
  return fallbackEvent;
}

function injectBodyContent(
  doc: Document,
  editorElement: HTMLElement,
  sanitized: SanitizedBody,
): void {
  const view = doc.defaultView;
  const InputEventCtor = view?.InputEvent ?? InputEvent;

  if (editorElement instanceof HTMLTextAreaElement) {
    editorElement.focus();
    setNativeControlValue(editorElement, sanitized.plainText);
    editorElement.dispatchEvent(
      new InputEventCtor('input', {
        bubbles: true,
        cancelable: true,
        data: sanitized.plainText,
        inputType: 'insertFromPaste',
      }),
    );
    editorElement.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }

  editorElement.focus();
  const beforeText = (editorElement.textContent ?? '').trim();

  const pasteEvent = createPasteEvent(doc, sanitized.html, sanitized.plainText);
  editorElement.dispatchEvent(pasteEvent);

  const afterPasteText = (editorElement.textContent ?? '').trim();
  const pasteHandledByHost =
    sanitized.plainText.length > 0 &&
    afterPasteText !== beforeText &&
    afterPasteText.includes(sanitized.plainText.slice(0, Math.min(12, sanitized.plainText.length)));

  if (!pasteHandledByHost) {
    while (editorElement.firstChild) {
      editorElement.removeChild(editorElement.firstChild);
    }
    if (sanitized.fragment.childNodes.length > 0) {
      editorElement.appendChild(sanitized.fragment.cloneNode(true));
    } else if (sanitized.plainText.length > 0) {
      const p = doc.createElement('p');
      p.textContent = sanitized.plainText;
      editorElement.appendChild(p);
    }
    editorElement.dispatchEvent(
      new InputEventCtor('input', {
        bubbles: true,
        cancelable: true,
        data: sanitized.plainText,
        inputType: 'insertFromPaste',
      }),
    );
  }
}

function normalizeActionLabel(raw: string): string {
  return raw.replace(INVISIBLE_AND_WHITESPACE_PATTERN, '').trim();
}

function isButtonDisabled(el: HTMLElement): boolean {
  if (el instanceof HTMLButtonElement && el.disabled) {
    return true;
  }
  if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') {
    return true;
  }
  for (const cls of DISABLED_BUTTON_CLASSES) {
    if (el.classList.contains(cls)) {
      return true;
    }
  }
  return false;
}

function hasUnsafeButtonAttributes(el: HTMLElement): boolean {
  for (const attr of FORM_SUBMIT_OVERRIDE_ATTRS) {
    if (el.hasAttribute(attr)) {
      return true;
    }
  }
  for (const attr of Array.from(el.attributes)) {
    const lowerName = attr.name.toLowerCase();
    if (INLINE_POINTER_HANDLER_ATTRS.has(lowerName)) {
      return true;
    }
    if (FORBIDDEN_PUBLISH_GUARD_PATTERN.test(attr.value)) {
      return true;
    }
  }
  return false;
}

function hasInteractiveForbiddenAncestor(el: HTMLElement): boolean {
  let parent = el.parentElement;
  while (parent) {
    const tag = parent.tagName.toUpperCase();
    const role = (parent.getAttribute('role') ?? '').trim().toLowerCase();
    if (tag === 'A' || tag === 'BUTTON' || INTERACTIVE_ANCESTOR_ROLES.has(role)) {
      return true;
    }
    parent = parent.parentElement;
  }
  return false;
}

function isSafeDraftSaveButton(candidate: Element): candidate is HTMLElement {
  if (!(candidate instanceof HTMLElement)) {
    return false;
  }
  if (isCaptureBarNode(candidate) || !isElementVisible(candidate) || isButtonDisabled(candidate)) {
    return false;
  }
  if (candidate.closest('[contenteditable="true"], [contenteditable=""], .ProseMirror, .ql-editor')) {
    return false;
  }

  const tag = candidate.tagName.toUpperCase();
  if (tag === 'BUTTON') {
    const btnType = (candidate.getAttribute('type') ?? '').trim().toLowerCase();
    if (btnType === 'submit') {
      return false;
    }
    if (btnType === '' && candidate.closest('form') !== null) {
      return false;
    }
  } else {
    const role = (candidate.getAttribute('role') ?? '').trim().toLowerCase();
    if (role !== 'button' || !ALLOWED_ROLE_BUTTON_TAGS.has(tag)) {
      return false;
    }
  }

  if (hasUnsafeButtonAttributes(candidate) || hasInteractiveForbiddenAncestor(candidate)) {
    return false;
  }

  const label = normalizeActionLabel(candidate.textContent ?? '');
  if (!SAFE_DRAFT_BUTTON_LABELS.has(label)) {
    return false;
  }

  const ariaLabel = normalizeActionLabel(candidate.getAttribute('aria-label') ?? '');
  if (ariaLabel.length > 0 && FORBIDDEN_PUBLISH_GUARD_PATTERN.test(ariaLabel)) {
    return false;
  }

  const titleAttr = normalizeActionLabel(candidate.getAttribute('title') ?? '');
  if (titleAttr.length > 0 && FORBIDDEN_PUBLISH_GUARD_PATTERN.test(titleAttr)) {
    return false;
  }

  return true;
}

function findSafeDraftSaveButton(doc: Document): HTMLElement | null {
  const candidates = doc.querySelectorAll('button, [role="button"]');
  for (const candidate of candidates) {
    if (isSafeDraftSaveButton(candidate)) {
      return candidate;
    }
  }
  return null;
}

function resolveCurrentDraftUrl(doc: Document): string | undefined {
  const rawHref = doc.location?.href ?? doc.URL;
  if (!rawHref) {
    return undefined;
  }
  const check = validatePublicHttpsUrl(rawHref);
  if (!check.ok || check.url.port !== '') {
    return undefined;
  }
  if (!isXiaohongshuEditorUrl(check.url)) {
    return undefined;
  }
  return `${check.url.origin}${check.url.pathname}`;
}

function toNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

function normalizeFailedDetails(
  rawFailures: unknown[],
  mediaAssets: ExtensionPendingTaskDto['mediaAssets'],
  effectiveFailedImages: number,
): FailedImageDetail[] {
  const normalized: FailedImageDetail[] = [];

  for (const item of rawFailures) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    const rawUrl = typeof candidate.url === 'string' ? candidate.url : 'unknown-media-url';
    const rawAlt = typeof candidate.alt === 'string' ? candidate.alt : '';
    const rawReason =
      typeof candidate.reason === 'string' && candidate.reason.trim().length > 0
        ? candidate.reason
        : '图片上传至小红书失败';
    normalized.push({
      url: redactSensitiveText(rawUrl).trim() || 'unknown-media-url',
      alt: redactSensitiveText(rawAlt).trim(),
      reason: redactSensitiveText(rawReason).trim() || '图片上传至小红书失败',
    });
  }

  if (normalized.length > 0) {
    return normalized;
  }

  const fallbackAssets = mediaAssets.slice(0, Math.max(1, effectiveFailedImages));
  if (fallbackAssets.length > 0) {
    return fallbackAssets.map((asset) => ({
      url: redactSensitiveText(asset.url).trim() || 'unknown-media-url',
      alt: redactSensitiveText(asset.alt).trim(),
      reason: '图片上传至小红书失败',
    }));
  }

  return [
    {
      url: 'unknown-media-url',
      alt: '',
      reason: '图片上传至小红书失败',
    },
  ];
}

function buildOperatorReminders(title: string, mediaCount: number): string[] {
  const reminders: string[] = [];
  if (title.length > XIAOHONGSHU_MAX_TITLE_LENGTH) {
    reminders.push(
      `当前标题共 ${title.length} 字，超出小红书建议的 ${XIAOHONGSHU_MAX_TITLE_LENGTH} 字上限，请在编辑器中人工精简。`,
    );
  }
  if (mediaCount === 0) {
    reminders.push('小红书图文笔记至少需要 1 张封面图片，请在编辑器中手动上传配图后再发布。');
  }
  reminders.push(...XIAOHONGSHU_OPERATOR_REMINDERS);
  return reminders;
}

export function createXiaohongshuAdapter(): PlatformDraftAdapter {
  return {
    provider: 'XIAOHONGSHU_EXT',
    displayName: '小红书',
    editorEntryUrl: XIAOHONGSHU_EDITOR_ENTRY_URL,
    publishedUrlPatterns: XIAOHONGSHU_PUBLISHED_URL_PATTERNS,

    isLoggedInEditor(doc: Document, url: URL): boolean {
      if (!isXiaohongshuEditorUrl(url)) {
        return false;
      }
      return !hasVisibleLoginGate(doc);
    },

    async injectDraft(
      doc: Document,
      task: ExtensionPendingTaskDto,
      uploader: LocalImageUploader,
    ): Promise<DraftInjectReport> {
      if (task.provider !== 'XIAOHONGSHU_EXT') {
        return {
          ok: false,
          stage: 'EDITOR_NOT_FOUND',
          uploadedImages: 0,
          failedImages: 0,
          message: '任务渠道与小红书草稿适配器不匹配，无法注入草稿。',
        };
      }

      if (hasVisibleLoginGate(doc) || hasNonEditorXiaohongshuDocUrl(doc)) {
        return {
          ok: false,
          stage: 'AUTH_REQUIRED',
          uploadedImages: 0,
          failedImages: 0,
          message: '检测到小红书创作服务平台尚未登录或处于登录拦截页，请先登录后重试。',
        };
      }

      const titleElement = findTitleElement(doc);
      const editorElement = findBodyEditorElement(doc, titleElement);

      if (!titleElement || !editorElement) {
        const missingPart =
          !titleElement && !editorElement
            ? '标题输入框与正文编辑器'
            : !titleElement
              ? '标题输入框'
              : '正文编辑器';
        return {
          ok: false,
          stage: 'EDITOR_NOT_FOUND',
          uploadedImages: 0,
          failedImages: 0,
          message: `未在当前小红书创作页找到${missingPart}，请确认已切换到「上传图文」编辑态并等待页面加载完成后重试。`,
        };
      }

      const trimmedTitle = task.variantTitle.trim();
      injectTitle(doc, titleElement, trimmedTitle);

      const rawBodyHtml =
        task.variantHtml.trim().length > 0
          ? task.variantHtml
          : markdownToSafeHtml(task.variantMarkdown);
      const sanitizedBody = sanitizeRichHtml(doc, rawBodyHtml);
      injectBodyContent(doc, editorElement, sanitizedBody);

      const fileInput = findImageFileInput(doc);
      let uploadResult: ImageUploadResult = {
        uploadedImages: 0,
        failedImages: 0,
        failures: [],
      };
      if (task.mediaAssets.length > 0) {
        try {
          uploadResult = await uploader.uploadAll(task.mediaAssets, {
            editorElement,
            fileInput,
          });
        } catch (error: unknown) {
          const rawReason =
            error instanceof Error && error.message.trim().length > 0
              ? error.message
              : '图片转存过程中发生异常';
          const safeReason = redactSensitiveText(rawReason).trim() || '图片转存过程中发生异常';
          uploadResult = {
            uploadedImages: 0,
            failedImages: task.mediaAssets.length,
            failures: task.mediaAssets.map((asset) => ({
              url: redactSensitiveText(asset.url).trim() || 'unknown-media-url',
              alt: redactSensitiveText(asset.alt).trim(),
              reason: safeReason,
            })),
          };
        }
      }

      const safeDraftButton = findSafeDraftSaveButton(doc);
      let draftButtonClicked = false;
      if (safeDraftButton && !editorElement.contains(safeDraftButton)) {
        safeDraftButton.click();
        draftButtonClicked = true;
      }

      const draftUrl = resolveCurrentDraftUrl(doc);
      const operatorReminders = buildOperatorReminders(trimmedTitle, task.mediaAssets.length);
      const rawResult =
        uploadResult && typeof uploadResult === 'object'
          ? (uploadResult as Partial<ImageUploadResult>)
          : {};
      const rawFailures: unknown[] = Array.isArray(rawResult.failures) ? rawResult.failures : [];
      const uploadedImages = toNonNegativeInt(rawResult.uploadedImages);
      const reportedFailedImages = toNonNegativeInt(rawResult.failedImages);
      const effectiveFailedImages = Math.max(reportedFailedImages, rawFailures.length);

      if (effectiveFailedImages > 0) {
        const normalizedFailures = normalizeFailedDetails(
          rawFailures,
          task.mediaAssets,
          effectiveFailedImages,
        );
        return {
          ok: false,
          stage: 'PARTIAL_MEDIA_FAILED',
          ...(draftUrl ? { draftUrl } : {}),
          uploadedImages,
          failedImages: effectiveFailedImages,
          failedImageDetails: normalizedFailures,
          operatorReminders,
          message: draftButtonClicked
            ? `小红书笔记正文已写入并触发暂存草稿，但有 ${effectiveFailedImages} 张配图转存失败，请在编辑器中人工补传后手动发布。`
            : `小红书笔记正文已写入，但有 ${effectiveFailedImages} 张配图转存失败，请在编辑器中人工补传并确认后手动发布。`,
        };
      }

      return {
        ok: true,
        stage: 'INJECTED',
        ...(draftUrl ? { draftUrl } : {}),
        uploadedImages,
        failedImages: 0,
        operatorReminders,
        message: draftButtonClicked
          ? '已将内容写入小红书草稿并触发暂存，请人工核验封面配图、话题标签与合规项后手动发布。'
          : '已将内容写入小红书图文编辑器，请人工核验封面配图、话题标签与合规项后手动保存或发布。',
      };
    },

    extractPublishedUrl(url: URL, doc: Document): string | null {
      if (
        url.protocol !== 'https:' ||
        url.hostname.toLowerCase() !== XHS_PUBLIC_HOST ||
        url.port !== '' ||
        url.username !== '' ||
        url.password !== ''
      ) {
        return null;
      }

      const direct = validatePublishedUrl('XIAOHONGSHU_EXT', url.href);
      if (direct.ok) {
        return direct.normalizedUrl;
      }

      const hrefPath = url.href.slice(url.origin.length).split(/[?#]/)[0] ?? '';
      if (
        decodeSafePathVariants(url.pathname) === null ||
        decodeSafePathVariants(hrefPath) === null
      ) {
        return null;
      }

      const pathMatch = XHS_PATH_NOTE_ID_PATTERN.exec(url.pathname);
      const expectedNoteId = pathMatch?.[1] ?? null;
      if (!expectedNoteId) {
        return null;
      }

      const candidates = [
        doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        doc.querySelector('meta[property="og:url"]')?.getAttribute('content'),
      ];

      for (const rawCandidate of candidates) {
        const trimmed = rawCandidate?.trim() ?? '';
        if (trimmed.length === 0) {
          continue;
        }
        const resolved =
          trimmed.startsWith('/') && !trimmed.startsWith('//')
            ? `https://${XHS_PUBLIC_HOST}${trimmed}`
            : trimmed;
        const validated = validatePublishedUrl('XIAOHONGSHU_EXT', resolved);
        if (!validated.ok) {
          continue;
        }
        const idMatch = XHS_PUBLIC_NOTE_ID_PATTERN.exec(validated.normalizedUrl);
        if (idMatch?.[1] === expectedNoteId) {
          return validated.normalizedUrl;
        }
      }

      return null;
    },
  };
}

export const xiaohongshuAdapter: PlatformDraftAdapter = createXiaohongshuAdapter();
