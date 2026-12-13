import { useId, useState, type FormEvent } from 'react'
import type { User } from 'firebase/auth'
import { createPost } from '../lib/api'
import { NewPostSchema, type Post } from '../schemas/post'

type PostComposerProps = {
  user: User
  onCreated: (post: Post) => void
}

export function PostComposer({ user, onCreated }: PostComposerProps) {
  const captionId = useId()
  const imageId = useId()
  const errorId = useId()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Capture the form BEFORE any await: event.currentTarget becomes null afterwards
    const form = event.currentTarget
    const formData = new FormData(form) // native FormData — NEVER import the 'form-data' package

    const result = NewPostSchema.safeParse({
      caption: formData.get('caption'),
      image: formData.get('image'),
    })
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Invalid input')
      return
    }
    formData.set('caption', result.data.caption) // use the trimmed caption

    setError(null)
    setSubmitting(true)
    try {
      const idToken = await user.getIdToken()
      const created = await createPost(formData, idToken)
      onCreated(created)
      form.reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create post')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="composer" onSubmit={handleSubmit} noValidate
      aria-label="Post new evidence" aria-describedby={error ? errorId : undefined}>
      <label htmlFor={captionId}>Evidence caption</label>
      <textarea id={captionId} name="caption" rows={3} maxLength={500} />

      <label htmlFor={imageId}>Image (JPEG, PNG, WebP — max 5MB)</label>
      <input id={imageId} name="image" type="file" accept="image/jpeg,image/png,image/webp" />

      {error && <p id={errorId} role="alert" className="form-error">{error}</p>}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Posting…' : 'Post'}
      </button>
    </form>
  )
}