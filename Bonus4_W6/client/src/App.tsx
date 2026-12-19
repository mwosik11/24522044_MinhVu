import { AiSummary } from './components/AiSummary';
import { SecurityDialog } from './components/SecurityDialog';
import { UploadForm } from './components/UploadForm';

export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Bỏ qua đến nội dung chính
      </a>
      <header className="site-header">
        <div>
          <h1>Kho bằng chứng an toàn</h1>
          <p className="muted">#JusticeForHimassTanVuu · Bonus 4: Security, Magic-Byte Sniffing &amp; INP Hardening</p>
        </div>
        <SecurityDialog />
      </header>
      <main id="main" tabIndex={-1} className="grid">
        <UploadForm />
        <AiSummary />
      </main>
      <footer className="site-footer muted">Lab 6 · UIT S3T. Dữ liệu chỉ lưu trong bộ nhớ máy chủ để minh hoạ.</footer>
    </>
  );
}