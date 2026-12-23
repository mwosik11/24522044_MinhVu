import { describe, expect, it } from 'vitest';
import { parseProvisionArgs } from '../src/scripts/provisionUser.js';
import { PERMISSIONS, ROLES } from '../src/scripts/rbacCatalogue.js';
import { hasPermission } from '../src/services/rbac.js';

describe('RBAC policy semantics', () => {
  it('allows a specifically granted permission', () => expect(hasPermission(new Set(['content:create']), 'content:create')).toBe(true));
  it('denies a missing permission', () => expect(hasPermission(new Set(['content:create']), 'moderation:write')).toBe(false));
  it('allows the explicit wildcard administrator permission', () => expect(hasPermission(new Set(['*']), 'moderation:write')).toBe(true));
  it('does not treat a prefix as inheritance', () => expect(hasPermission(new Set(['moderation:write']), 'moderation:audit:read')).toBe(false));
  it('denies everything for an empty permission set', () => expect(hasPermission(new Set(), 'content:create')).toBe(false));
});

describe('role catalogue', () => {
  it('only references permissions that exist', () => {
    for (const role of Object.values(ROLES)) for (const key of role.permissions) expect(PERMISSIONS).toHaveProperty([key]);
  });
  it('members cannot moderate or publish streaks', () => {
    expect(ROLES['member']!.permissions).not.toContain('moderation:write');
    expect(ROLES['member']!.permissions).not.toContain('streaks:write');
  });
});

describe('user provisioning CLI', () => {
  it('defaults to the member role', () => {
    expect(parseProvisionArgs(['uid1', 'a@b.test', 'Minh'])).toMatchObject({ role: 'member', allowPrivileged: false });
  });
  it('refuses privileged roles without an explicit flag', () => {
    expect(() => parseProvisionArgs(['uid1', 'a@b.test', 'Minh', 'admin'])).toThrow(/privileged/);
    expect(parseProvisionArgs(['uid1', 'a@b.test', 'Minh', 'admin', '--allow-privileged']).role).toBe('admin');
  });
  it('validates the email and role', () => {
    expect(() => parseProvisionArgs(['uid1', 'not-an-email', 'Minh'])).toThrow(/Usage/);
    expect(() => parseProvisionArgs(['uid1', 'a@b.test', 'Minh', 'root'])).toThrow(/Usage/);
  });
});
