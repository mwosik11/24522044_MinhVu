import type { Severity } from './types.js';

export interface SecretRule {
  id: string;
  severity: Severity;
  description: string;
  pattern: RegExp;
}

/**
 * Provider-format detectors. Order matters: more specific prefixes first so the same
 * match is reported once with the most precise rule (e.g. Anthropic before generic sk-).
 */
export const SECRET_RULES: SecretRule[] = [
  {
    id: 'private-key-block',
    severity: 'critical',
    description: 'PEM private key',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g,
  },
  {
    id: 'aws-access-key-id',
    severity: 'high',
    description: 'AWS / R2-compatible access key id',
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  },
  {
    id: 'mongodb-uri-with-password',
    severity: 'high',
    description: 'MongoDB connection string with embedded credentials',
    pattern: /mongodb(?:\+srv)?:\/\/[^\s:@/'"`]+:[^\s@/'"`]+@[^\s'"`]+/g,
  },
  {
    id: 'github-token',
    severity: 'high',
    description: 'GitHub token',
    pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g,
  },
  {
    id: 'slack-token',
    severity: 'high',
    description: 'Slack token',
    pattern: /\bxox[abposr]-[A-Za-z0-9-]{10,}\b/g,
  },
  {
    id: 'stripe-live-secret',
    severity: 'high',
    description: 'Stripe live secret/restricted key',
    pattern: /\b[sr]k_live_[A-Za-z0-9]{16,}\b/g,
  },
  {
    id: 'anthropic-api-key',
    severity: 'high',
    description: 'Anthropic API key',
    pattern: /\bsk-ant-[A-Za-z0-9_-]{20,}/g,
  },
  {
    id: 'openai-api-key',
    severity: 'high',
    description: 'OpenAI API key',
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/g,
  },
  {
    id: 'google-api-key',
    severity: 'medium',
    description: 'Google API key (Firebase Web keys are public by design: confirm it is restricted)',
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    id: 'jwt',
    severity: 'medium',
    description: 'JSON Web Token',
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  },
  {
    id: 'heroku-endpoint',
    severity: 'low',
    description: 'Dead *.herokuapp.com endpoint (Heroku free dynos are retired)',
    pattern: /\b[a-z0-9-]+\.herokuapp\.com\b/gi,
  },
];