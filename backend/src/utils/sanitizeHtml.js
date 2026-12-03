const BLOCKED_TAG_BLOCKS = /<(script|style|iframe|object|embed|svg|math|form|textarea|select|option|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi;
const BLOCKED_VOID_TAGS = /<\/?(script|style|iframe|object|embed|svg|math|form|input|button|meta|link|base|frame|frameset|applet)\b[^>]*\/?>/gi;
const EVENT_HANDLER_ATTRS = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const STYLE_ATTRS = /\s+style\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_PROTOCOLS = /(href|src|xlink:href|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*'|[^\s>]*?(?:javascript|vbscript):[^\s>]*)/gi;

function sanitizeHtml(html = '') {
  return String(html)
    .replace(BLOCKED_TAG_BLOCKS, '')
    .replace(BLOCKED_VOID_TAGS, '')
    .replace(EVENT_HANDLER_ATTRS, '')
    .replace(STYLE_ATTRS, '')
    .replace(DANGEROUS_PROTOCOLS, '$1="#"');
}

function stripHtml(html = '') {
  return sanitizeHtml(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = {
  sanitizeHtml,
  stripHtml,
};
