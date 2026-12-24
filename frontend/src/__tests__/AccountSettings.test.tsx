import { fireEvent, render, screen } from '@testing-library/react';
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

describe('Account Settings', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: null, accessToken: null, isInitialized: false });
    window.history.pushState({}, '', '/');
  });

  it('updates user profile name via PATCH /api/auth/me', async () => {
    useAuthStore.getState().setSession('test-token', TEST_USER);
    window.history.pushState({}, '', '/settings');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ ...TEST_USER, full_name: 'Alex J. Morgan' }),
    );

    render(<App />);

    const nameInput = await screen.findByLabelText('Full name');
    fireEvent.change(nameInput, { target: { value: 'Alex J. Morgan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByText('Profile updated successfully.')).toBeInTheDocument();
    expect(useAuthStore.getState().user?.full_name).toBe('Alex J. Morgan');
  });

  it('validates password confirmation before calling change-password API', async () => {
    useAuthStore.getState().setSession('test-token', TEST_USER);
    window.history.pushState({}, '', '/settings');

    render(<App />);

    fireEvent.change(await screen.findByLabelText('Current password'), {
      target: { value: 'OldPass1' },
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'NewPass2' },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'Mismatch2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
  });
});
