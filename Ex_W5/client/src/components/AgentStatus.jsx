// [LAB5][Ex 3.1] Hiển thị trạng thái hỗ trợ WebMCP — giao diện hai mặt: người dùng + AI agent
import { getModelContext } from '../lib/modelContext.js';

export function AgentStatus() {
  const supported = getModelContext() !== null;
  return (
    <p role="note">
      {supported
        ? 'WebMCP: đã mở tool cho AI agent của trình duyệt (searchEvidenceClips, sendSupportMessage).'
        : 'WebMCP: trình duyệt chưa hỗ trợ — ứng dụng vẫn hoạt động bình thường cho người dùng.'}
    </p>
  );
}