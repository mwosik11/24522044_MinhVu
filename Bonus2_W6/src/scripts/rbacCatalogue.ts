/** Single source of truth for the permission catalogue and the built-in roles. */
export const PERMISSIONS = {
  'content:create': 'Create social posts and reels',
  'streaks:write': 'Publish match streak snapshots',
  'moderation:write': 'Append moderation audit events',
  'moderation:audit:read': 'Read moderation audit events',
  'media:sign': 'Request a short-lived signed media upload URL',
  '*': 'All permissions; assign only to trusted administrators'
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const ROLES: Record<string, { description: string; permissions: PermissionKey[] }> = {
  member: { description: 'Regular community member', permissions: ['content:create', 'media:sign'] },
  moderator: {
    description: 'Community moderator',
    permissions: ['content:create', 'media:sign', 'moderation:write', 'moderation:audit:read']
  },
  analyst: { description: 'Publishes match streak snapshots', permissions: ['streaks:write'] },
  admin: { description: 'Trusted administrator', permissions: ['*'] }
};

export const PRIVILEGED_ROLES = new Set(['moderator', 'admin']);
