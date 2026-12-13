import { memo, useState } from 'react'
import type { Post } from '../schemas/post'

type PostCardProps = { post: Post }

export const PostCard = memo(function PostCard({ post }: PostCardProps) {
  const [liked, setLiked] = useState(false)
  const [verified, setVerified] = useState(false)
  const [shareStatus, setShareStatus] = useState('')
  const headingId = `post-${post._id}-author`

  async function handleShare() {
    const url = `${window.location.origin}/posts/${post._id}`
    try {
      await navigator.clipboard.writeText(url)
      setShareStatus('Link copied')
    } catch {
      setShareStatus('Could not copy the link')
    }
  }

  return (
    <article className="post-card" aria-labelledby={headingId}>
      <header className="post-header">
        <h3 id={headingId}>{post.username}</h3>
        <time dateTime={post.createdAt}>
          {new Date(post.createdAt).toLocaleString('en-GB')}
        </time>
      </header>

      <img
        className="post-media"
        src={post.mediaUrl}
        alt={post.caption || `Evidence image posted by ${post.username}`}
        width={600}
        height={400}
        loading="lazy"
        decoding="async"
      />
      <p className="post-caption">{post.caption}</p>

      {/* Legacy: <div className="post__option" onClick=...> → now a real <button> */}
      <footer className="post-actions">
        <button type="button" aria-pressed={liked}
          aria-label={`Like post by ${post.username}`}
          onClick={() => setLiked((v) => !v)}>
          Like
        </button>
        <button type="button" aria-pressed={verified}
          aria-label={`Verify evidence by ${post.username}`}
          onClick={() => setVerified((v) => !v)}>
          {verified ? 'Verified' : 'Verify'}
        </button>
        <button type="button"
          aria-label={`Share post by ${post.username}`}
          onClick={handleShare}>
          Share
        </button>
        <span role="status" className="visually-hidden">{shareStatus}</span>
      </footer>
    </article>
  )
})