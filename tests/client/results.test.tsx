// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckPlaceholder } from '../../src/client/components/check-placeholder.js';
import { Results } from '../../src/client/components/results.js';
import { replayExample } from '../../src/server/features/replay.js';

afterEach(cleanup);

function clipboard(writeText: () => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

describe('Results', () => {
  it('shows the supported advisory with its official source and the archive notice', () => {
    render(<Results result={replayExample()} selected={0} select={() => undefined} />);
    expect(screen.getByText('1 of 2 claims matched an official advisory.')).toBeTruthy();
    expect(screen.getByText(/For demonstration only/u)).toBeTruthy();
    const link = screen.getByRole('link', { name: /View official record/u });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/sachet\.ndma\.gov\.in\//u);
    expect(link.textContent).toContain('opens in a new tab');
  });

  it('selects a claim, and explains why an unconfirmed claim stays unconfirmed', () => {
    const select = vi.fn();
    render(<Results result={replayExample()} selected={1} select={select} />);
    expect(screen.getByRole('heading', { name: 'Check with the relevant authority' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Advisory found/u }));
    expect(select).toHaveBeenCalledWith(0);
  });

  it('copies the briefing and confirms it', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    clipboard(writeText);
    render(<Results result={replayExample()} selected={0} select={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /Copy briefing/u }));
    expect(await screen.findByText('Briefing copied.')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Archived example'));
  });

  it('offers a selectable briefing when the clipboard is blocked', async () => {
    clipboard(() => Promise.reject(new Error('denied')));
    render(<Results result={replayExample()} selected={0} select={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /Copy briefing/u }));
    expect(await screen.findByLabelText(/Copy this briefing manually/u)).toBeTruthy();
  });

  it('warns when the official source could only be partly read', () => {
    const partial = { ...replayExample(), mode: 'live' as const, sourceStatus: 'partial' as const };
    render(<Results result={partial} selected={0} select={() => undefined} />);
    expect(screen.getByText(/could only be partly read/u)).toBeTruthy();
  });

  it('says so when no claims were found and offers no briefing', () => {
    const empty = { ...replayExample(), claims: [] };
    render(<Results result={empty} selected={0} select={() => undefined} />);
    expect(screen.getByText(/No checkable claims found/u)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Copy briefing/u })).toBeNull();
  });
});

describe('CheckPlaceholder', () => {
  it('announces progress while checking and invites input otherwise', () => {
    const { rerender } = render(<CheckPlaceholder checking />);
    expect(screen.getByText('Checking the message')).toBeTruthy();
    rerender(<CheckPlaceholder checking={false} />);
    expect(screen.getByText('Your evidence will appear here')).toBeTruthy();
  });
});
