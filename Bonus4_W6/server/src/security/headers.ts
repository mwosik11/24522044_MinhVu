import helmet from 'helmet';
import type { RequestHandler } from 'express';

export const HSTS_MAX_AGE_SECONDS = 63_072_000; // 2 years: the minimum the HSTS preload list accepts is 1 year

/**
 * Enterprise security headers for every response (API JSON, uploaded files and, in production,
 * the built client). One strict policy: no inline scripts or styles, no plugins, no framing.
 */
export function securityHeaders(options: { production: boolean; connectOrigins: string[] }): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'", ...options.connectOrigins],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        // Only meaningful (and safe) behind HTTPS
        ...(options.production ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    strictTransportSecurity: { maxAge: HSTS_MAX_AGE_SECONDS, includeSubDomains: true, preload: true },
    xContentTypeOptions: true,
    xFrameOptions: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    crossOriginEmbedderPolicy: false,
  });
}

/** Extra lock-down for user-uploaded bytes: even if one slipped through, it cannot run script. */
export const UPLOADED_FILE_CSP = "default-src 'none'; img-src 'self'; style-src 'none'; sandbox";

export const permissionsPolicy: RequestHandler = (_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  next();
};