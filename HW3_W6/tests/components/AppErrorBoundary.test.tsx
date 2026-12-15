import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const reportError = vi.hoisted(() => vi.fn());
vi.mock('../../src/lib/observability', () => ({ reportError }));

import { AppErrorBoundary } from '../../src/components/AppErrorBoundary';

function Boom(): never {
  throw new Error('render exploded');
}

describe('<AppErrorBoundary />', () => {
  it('shows a fallback and reports the error once with its component stack', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Đã xảy ra lỗi');
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: 'render exploded' }), expect.stringContaining('Boom'));
  });
});