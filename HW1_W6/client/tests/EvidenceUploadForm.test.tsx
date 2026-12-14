import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EvidenceUploadForm } from '../src/features/upload/EvidenceUploadForm';
import type { PublishState } from '../src/features/upload/usePublishEvidence';
import { authState, withAuth } from './authStub';
import { axeViolations } from './a11y';

const IDLE: PublishState = { phase: 'idle', progress: 0, message: null };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

function setup(state: PublishState = IDLE, auth = authState(), busy = false) {
  const onPublish = vi.fn();
  const onCancel = vi.fn();
  const utils = render(withAuth(<EvidenceUploadForm state={state} busy={busy} onPublish={onPublish} onCancel={onCancel} />, auth));
  return { ...utils, onPublish, onCancel, user: userEvent.setup({ applyAccept: false }) };
}

describe('EvidenceUploadForm', () => {
  it('asks signed-out users to sign in instead of showing the form', async () => {
    const auth = authState({ user: null });
    const { user } = setup(IDLE, auth);
    expect(screen.queryByLabelText('Ảnh bằng chứng')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đăng nhập với Google' }));
    expect(auth.signIn).toHaveBeenCalledOnce();
  });

  it('labels every control and keeps submit disabled until valid', () => {
    setup();
    expect(screen.getByLabelText('Ảnh bằng chứng')).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
    expect(screen.getByLabelText('Mô tả bằng chứng')).toHaveAttribute('maxlength', '500');
    expect(screen.getByRole('button', { name: 'Đăng bằng chứng' })).toBeDisabled();
  });

  it('rejects a fake image before any network call and links the error to the input', async () => {
    const { user, onPublish } = setup();
    const input = screen.getByLabelText('Ảnh bằng chứng');
    await user.upload(input, new File([new Uint8Array([0x4d, 0x5a])], 'virus.jpg', { type: 'image/jpeg' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/không khớp/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(alert.id);
    expect(onPublish).not.toHaveBeenCalled();
  });

  it('submits a valid file + trimmed caption through the native form and resets', async () => {
    const { user, onPublish } = setup();
    const file = new File([PNG], 'proof.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('Ảnh bằng chứng'), file);
    expect(await screen.findByRole('img', { name: 'Xem trước ảnh đã chọn' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Mô tả bằng chứng'), '  Clip vòng 3  ');
    expect(screen.getByText('15/500 ký tự')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đăng bằng chứng' }));

    expect(onPublish).toHaveBeenCalledWith(file, 'image/png', 'Clip vòng 3');
    expect(screen.getByLabelText('Mô tả bằng chứng')).toHaveValue('');
    expect(screen.queryByRole('img', { name: 'Xem trước ảnh đã chọn' })).not.toBeInTheDocument();
  });

  it('shows a labelled progress bar and a cancel button while uploading', async () => {
    const { user, onCancel } = setup({ phase: 'uploading', progress: 42, message: 'Đang tải ảnh lên kho lưu trữ…' }, authState(), true);
    const bar = screen.getByRole('progressbar', { name: 'Tiến độ tải lên: 42%' });
    expect(bar).toHaveAttribute('value', '42');
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải ảnh lên');
    await user.click(screen.getByRole('button', { name: 'Hủy tải lên' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('announces publish errors as an alert', () => {
    setup({ phase: 'error', progress: 0, message: 'Validation failed: File exceeds the 5MB limit' });
    expect(screen.getByRole('alert')).toHaveTextContent('5MB');
  });

  it('has no axe violations', async () => {
    const { container } = setup();
    expect(await axeViolations(container)).toEqual([]);
  });
});