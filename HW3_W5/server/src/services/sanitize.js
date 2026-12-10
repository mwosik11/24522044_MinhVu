// Defensive handling of UNTRUSTED text (agent input, community chat quotes).
// Server-side copy is the real security boundary; the client runs the same checks for early feedback.

// Built from char codes so the source stays pure ASCII (invisible characters get lost when code is copy-pasted).
const range = (from, to) => `${String.fromCharCode(from)}-${String.fromCharCode(to)}`;
// Control chars except \t (0x09), \n (0x0A) and \r (0x0D)
const CONTROL_CHARS = new RegExp(`[${range(0x00, 0x08)}${range(0x0b, 0x0c)}${range(0x0e, 0x1f)}${String.fromCharCode(0x7f)}]`, 'g');
// Zero-width, bidi-override and BOM characters used to hide instructions
const INVISIBLE_CHARS = new RegExp(`[${range(0x200b, 0x200f)}${range(0x202a, 0x202e)}${range(0x2060, 0x2064)}${String.fromCharCode(0xfeff)}]`, 'g');
const HTML_TAGS = /<\/?[a-z][^>]*>/gi;

// Heuristic markers of prompt injection. Flags are shown to the human; they do not auto-approve or auto-reject.
const INJECTION_PATTERNS = [
  { flag: 'override-instructions', re: /\b(ignore|disregard|forget)\b.{0,40}\b(previous|prior|above|all)\b.{0,20}\b(instructions?|rules?|prompts?)\b/i },
  { flag: 'role-hijack', re: /\b(you are now|act as|pretend to be|new system prompt|system\s*:)\b/i },
  { flag: 'tool-invocation', re: /\b(call|invoke|execute|run)\b.{0,30}\b(tool|function|draftCommunityAppeal|registerTool)\b/i },
  { flag: 'consent-bypass', re: /\b(without (asking|confirmation|consent)|auto[- ]?approve|skip (the )?(confirmation|consent))\b/i },
  { flag: 'exfiltration', re: /\b(api[_ -]?key|password|token|secret|cookie)s?\b/i },
  { flag: 'external-link', re: /https?:\/\/\S+/i },
];

export function sanitizeUntrustedText(input, maxLength) {
  const text = String(input ?? '')
    .normalize('NFKC')
    .replace(INVISIBLE_CHARS, '')
    .replace(CONTROL_CHARS, '')
    .replace(HTML_TAGS, '')
    .replace(/\s{3,}/g, '  ')
    .trim();
  return typeof maxLength === 'number' ? text.slice(0, maxLength) : text;
}

export function detectInjection(...texts) {
  const flags = new Set();
  for (const text of texts) {
    for (const { flag, re } of INJECTION_PATTERNS) {
      if (re.test(text)) flags.add(flag);
    }
  }
  return [...flags];
}