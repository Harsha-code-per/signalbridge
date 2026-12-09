// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../../src/client/components/error-boundary.js';
import { MessageForm } from '../../src/client/components/message-form.js';

afterEach(cleanup);

function setup(overrides: Partial<ComponentProps<typeof MessageForm>> = {}) {
  const props = {
    message: 'Avalanche advisory for Baramulla',
    district: 'Baramulla',
    checking: false,
    error: null,
    quote: undefined,
    onMessage: vi.fn(),
    onDistrict: vi.fn(),
    onSubmit: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
  render(<MessageForm {...props} />);
  return props;
}

describe('MessageForm', () => {
  it('reports edits and submits the form', () => {
    const props = setup();
    fireEvent.change(screen.getByLabelText('Paste the forwarded text'), {
      target: { value: 'Heavy rain alert' },
    });
    expect(props.onMessage).toHaveBeenCalledWith('Heavy rain alert');
    fireEvent.change(screen.getByLabelText(/District to check/u), { target: { value: 'Leh' } });
    expect(props.onDistrict).toHaveBeenCalledWith('Leh');
    fireEvent.submit(screen.getByRole('button', { name: /Check live alerts/u }));
    expect(props.onSubmit).toHaveBeenCalledOnce();
  });

  it('disables input while checking and shows the character count', () => {
    setup({ checking: true });
    expect(screen.getByRole('button', { name: /Checking/u }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/\/1800/u)).toBeTruthy();
  });

  it('announces an error and highlights the selected claim in the message', () => {
    setup({ error: 'Live checking is busy.', quote: 'Avalanche advisory' });
    expect(screen.getByRole('alert').textContent).toContain('Live checking is busy.');
    expect(document.querySelector('mark')?.textContent).toBe('Avalanche advisory');
  });
});

describe('ErrorBoundary', () => {
  it('replaces a crashed page with a recoverable message', () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Broken(): never {
      throw new Error('render failure');
    }
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Something went wrong.');
    expect(screen.getByRole('link', { name: 'Back to SignalBridge' }).getAttribute('href')).toBe(
      '/',
    );
    expect(report).toHaveBeenCalled();
    quiet.mockRestore();
    vi.unstubAllGlobals();
  });

  it('renders its children when nothing fails', () => {
    render(
      <ErrorBoundary>
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('fine')).toBeTruthy();
  });
});
