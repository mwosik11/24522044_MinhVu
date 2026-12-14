import { deriveStories } from './features/feed/stories';
import { useSocialFeed } from './features/feed/useSocialFeed';
import { StoriesStrip } from './features/feed/StoriesStrip';
import { PostStream } from './features/feed/PostStream';
import { EvidenceUploadForm } from './features/upload/EvidenceUploadForm';
import { usePublishEvidence } from './features/upload/usePublishEvidence';
import { AuthBar } from './features/auth/AuthBar';
import { useAuth } from './features/auth/authContext';
import styles from './App.module.css';

const LIVE_LABEL = {
  disabled: 'Cập nhật trực tiếp: tắt',
  connecting: 'Đang kết nối trực tiếp…',
  connected: 'Đang cập nhật trực tiếp',
  unavailable: 'Mất kết nối trực tiếp',
} as const;

export function App() {
  const { user, getIdToken } = useAuth();
  const { state, dispatch, live, reload } = useSocialFeed();
  const publisher = usePublishEvidence({ dispatch, getIdToken, user });

  // Derived during render: no extra state, no effect
  const stories = deriveStories(state.items);

  return (
    <>
      <a className={styles.skipLink} href="#main-content">
        Bỏ qua tới nội dung chính
      </a>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <p className={styles.tag}>#JusticeForHimassTanVuu</p>
          <h1 className={styles.title}>Bảng tin bằng chứng cộng đồng</h1>
        </div>
        <AuthBar />
      </header>

      <main id="main-content" className={styles.main} tabIndex={-1}>
        <p className={styles.live} data-state={live} role="status">
          <span className={styles.dot} aria-hidden="true" />
          {LIVE_LABEL[live]}
        </p>
        <StoriesStrip stories={stories} />
        <div className={styles.columns}>
          <EvidenceUploadForm
            state={publisher.state}
            busy={publisher.busy}
            onPublish={publisher.publish}
            onCancel={publisher.cancel}
          />
          <PostStream state={state} onReload={reload} onRetry={publisher.retry} onDismiss={publisher.dismiss} />
        </div>
      </main>

      <footer className={styles.footer}>
        <p>Ảnh được tải trực tiếp lên Cloudflare R2/Cloudinary qua URL ký ngắn hạn. Lab 6 · HW1 · UIT S3T.</p>
      </footer>
    </>
  );
}