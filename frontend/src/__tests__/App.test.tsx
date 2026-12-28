import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '@/App';
import { useAuthStore } from '@/stores/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const TEST_USER = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'alex@example.com',
  full_name: 'Alex Morgan',
  is_active: true,
  created_at: '2026-12-24T12:00:00Z',
  updated_at: '2026-12-24T12:00:00Z',
};

describe('Application Routing & Foundation Shell', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: false });
    window.history.pushState({}, '', '/');
  });

  it('renders the editorial landing page at / with a top-left Log in link and chapter navigation', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(
      await screen.findByRole(
        'heading',
        { name: /your career, beautifully set on paper/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();

    const header = screen.getByRole('banner');
    const loginLink = within(header).getByRole('link', { name: 'Log in' });
    expect(loginLink).toHaveAttribute('href', '/login');
    expect(within(header).getByRole('link', { name: /get started/i })).toHaveAttribute(
      'href',
      '/register',
    );

    const chapterNav = within(header).getByRole('navigation', { name: /chapter navigation/i });
    expect(within(chapterNav).getByRole('link', { name: /write/i })).toHaveAttribute(
      'href',
      '#write',
    );
    expect(within(chapterNav).getByRole('link', { name: /style/i })).toHaveAttribute(
      'href',
      '#style',
    );
    expect(within(chapterNav).getByRole('link', { name: /inspect/i })).toHaveAttribute(
      'href',
      '#inspect',
    );
    expect(within(chapterNav).getByRole('link', { name: /refine/i })).toHaveAttribute(
      'href',
      '#refine',
    );
  }, 15000);

  it('allows interactive template preview switching on the landing page', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    const preview = await screen.findByTestId('landing-paper-preview', undefined, {
      timeout: 10000,
    });
    expect(preview).toHaveAttribute('data-template', 'modern');

    const group = screen.getByRole('group', { name: /preview template styles/i });
    fireEvent.click(within(group).getByRole('button', { name: 'Technical' }));
    expect(screen.getByTestId('landing-paper-preview')).toHaveAttribute(
      'data-template',
      'technical',
    );
  });

  it('supports interactive writing suggestion accept and undo in Chapter 04', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    const liveBullet = await screen.findByTestId('refine-live-bullet', undefined, {
      timeout: 4000,
    });
    expect(liveBullet.textContent).toMatch(/Helped improve the new user signup process/i);

    fireEvent.click(screen.getByRole('button', { name: /accept suggestion/i }));
    expect(await screen.findByRole('button', { name: /undo change/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('refine-live-bullet').textContent).toMatch(
        /Redesigned new-member onboarding/i,
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /undo change/i }));
    await waitFor(() => {
      expect(screen.getByTestId('refine-live-bullet').textContent).toMatch(
        /Helped improve the new user signup process/i,
      );
    });
  });

  it('toggles numbered FAQ accordions cleanly', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    const secondQuestion = await screen.findByRole(
      'button',
      { name: /will i lose my writing when i switch layouts/i },
      { timeout: 4000 },
    );
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(secondQuestion);
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByText(/your content lives separately from your chosen design/i),
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /dashboard to /login', async () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    expect(await screen.findByText('Sign in to your workspace')).toBeInTheDocument();
  });

  it('displays connected backend and schema v1 metadata on /system when authenticated', async () => {
    useAuthStore.getState().setSession('test-token', TEST_USER);
    window.history.pushState({}, '', '/system');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/health')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            service: 'Resutex API',
            version: '0.2.0',
            environment: 'development',
            database: 'connected',
            timestamp: '2026-12-24T14:00:00Z',
          }),
        );
      }
      if (url.endsWith('/schema/v1')) {
        return Promise.resolve(
          jsonResponse({
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            title: 'Resutex Canonical Resume Document v1',
            properties: { schemaVersion: { const: '1.0.0' } },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    render(<App />);

    expect(await screen.findByText('Connected')).toBeInTheDocument();
    expect(await screen.findByText('Resutex API')).toBeInTheDocument();
    expect(await screen.findByText('v1.0.0')).toBeInTheDocument();
  });

  it('renders the 404 page for unknown routes', async () => {
    useAuthStore.getState().setSession('test-token', TEST_USER);
    window.history.pushState({}, '', '/non-existent');
    render(<App />);
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });
});
