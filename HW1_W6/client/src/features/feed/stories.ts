import type { FeedItem, Post } from '../../types/post';

export const MAX_STORIES = 12;

/**
 * Stories are derived, never stored: the newest confirmed post of each author,
 * newest author first. Pure function → computed during render, no useEffect.
 */
export function deriveStories(items: FeedItem[], max = MAX_STORIES): Post[] {
  const seenAuthors = new Set<string>();
  const stories: Post[] = [];
  for (const { post, sync } of items) {
    if (sync !== 'confirmed' || seenAuthors.has(post.authorUid)) continue;
    seenAuthors.add(post.authorUid);
    stories.push(post);
    if (stories.length === max) break;
  }
  return stories;
}