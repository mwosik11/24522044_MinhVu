/** "AKIAIOSFODNN7EXAMPLE" → "AKIA…(20 chars)". Short values are fully hidden. */
export function mask(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 8) return `••••(${trimmed.length} chars)`;
  return `${trimmed.slice(0, 4)}…(${trimmed.length} chars)`;
}

const PLACEHOLDER = /^(?:|<.*>|\$\{.*\}|x+|\*+|\.\.\.|your[-_ ].*|.*changeme.*|.*placeholder.*|todo|tbd|null|undefined|none|false|true)$/i;

/** Values that are obviously not real credentials (templates, empty, env indirection). */
export function isPlaceholder(value: string): boolean {
  const v = value.trim().replace(/^['"`]|['"`]$/g, '');
  return v.length < 8 || PLACEHOLDER.test(v) || /process\.env|import\.meta\.env/.test(v);
}

/** Identifier names that suggest the value is a credential. */
export const SECRET_NAME = /(?:secret|passw(?:or)?d|pwd|api[-_]?key|access[-_]?key|private[-_]?key|client[-_]?secret|auth[-_]?token|access[-_]?token|refresh[-_]?token|bearer|credential)/i;