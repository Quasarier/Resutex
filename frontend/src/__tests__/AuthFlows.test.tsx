import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('Authentication Flows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: true });
    window.history.pushState({}, '', '/');
  });

  it('validates login form and signs user into the dashboard', async () => {
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: true });
    window.history.pushState({}, '', '/login');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/login')) {
        return Promise.resolve(
          jsonResponse({
            access_token: 'jwt-token',
            token_type: 'bearer',
            expires_in: 900,
            user: TEST_USER,
          }),
        );
      }
      if (url.includes('/resumes')) {
        return Promise.resolve(
          jsonResponse({
            items: [],
            total: 0,
            stats: {
              total_resumes: 0,
              draft_count: 0,
              active_count: 0,
              archived_count: 0,
              last_modified_at: null,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'SecurePass1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Welcome back, Alex')).toBeInTheDocument();
    await waitFor(() => {
      expect(useAuthStore.getState().user?.email).toBe('alex@example.com');
    });
  });

  it('validates registration password match and registers account', async () => {
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: true });
    window.history.pushState({}, '', '/register');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/register')) {
        return Promise.resolve(
          jsonResponse(
            {
              access_token: 'jwt-reg',
              token_type: 'bearer',
              expires_in: 900,
              user: TEST_USER,
            },
            201,
          ),
        );
      }
      if (url.includes('/resumes')) {
        return Promise.resolve(
          jsonResponse({
            items: [],
            total: 0,
            stats: {
              total_resumes: 0,
              draft_count: 0,
              active_count: 0,
              archived_count: 0,
              last_modified_at: null,
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });

    render(<App />);

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Alex Morgan' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'SecurePass1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'DifferentPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'SecurePass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Welcome back, Alex')).toBeInTheDocument();
  });

  it('shows non-enumerating success message on forgot password', async () => {
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: true });
    window.history.pushState({}, '', '/forgot-password');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        message: 'If an account matches that email, password reset instructions have been prepared.',
      }),
    );

    render(<App />);

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset instructions' }));

    expect(
      await screen.findByText(
        'If an account matches that email, password reset instructions have been prepared.',
      ),
    ).toBeInTheDocument();
  });
});
