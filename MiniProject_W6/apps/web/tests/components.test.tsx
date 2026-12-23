import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { Layout } from '../src/app/Layout';
import { AuthProvider } from '../src/auth/AuthProvider';
import { LeagueTable } from '../src/features/tracker/LeagueTable';
import { StreakSummary } from '../src/features/tracker/StreakSummary';
import { PulseProvider } from '../src/state/PulseStore';
import { tracker } from './fixtures';

describe('crisis tracker components', () => {
  it('renders a captioned table that announces the relegation zone in text, not colour only', () => {
    render(<LeagueTable tracker={tracker} />);
    const table = screen.getByRole('table', { name: /bottom 3 are relegated/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    expect(within(rows[2] as HTMLElement).getByText(/Relegation zone/)).toBeInTheDocument();
    expect(within(rows[3] as HTMLElement).getByText(/Second from bottom/)).toBeInTheDocument();
    expect(rows[3]).toHaveAttribute('aria-current', 'true');
    expect(within(rows[0] as HTMLElement).queryByText(/Relegation zone/)).toBeNull();
  });
  it('summarises the streak, the movement and the gap in words', () => {
    render(<StreakSummary tracker={tracker} />);
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('consecutive defeats')).toBeInTheDocument();
    expect(screen.getByText('4 of 5 (down 1 place)')).toBeInTheDocument();
    expect(screen.getByText('Level on points')).toBeInTheDocument();
    expect(screen.getByText('Man Dan FC 0–2 Alpha')).toBeInTheDocument();
  });
});

describe('application shell', () => {
  function renderShell() {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
    const router = createMemoryRouter([{ path: '/', element: <Layout />, children: [{ index: true, element: <h1>Home</h1> }] }]);
    render(
      <AuthProvider>
        <PulseProvider>
          <RouterProvider router={router} />
        </PulseProvider>
      </AuthProvider>
    );
  }
  it('has a skip link, landmarks and a labelled primary navigation', () => {
    renderShell();
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent('WebMCP not available in this browser');
  });
  it('the activity drawer is inert while closed and toggles with aria-expanded; Esc closes it', async () => {
    renderShell();
    const toggle = screen.getByRole('button', { name: 'Activity' });
    const drawer = document.getElementById(toggle.getAttribute('aria-controls') ?? '') as HTMLElement;
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(drawer).toHaveAttribute('inert');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(drawer).not.toHaveAttribute('inert');
    await userEvent.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});
