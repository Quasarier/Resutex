import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '@/App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Foundation Application Shell', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('displays connected backend and schema v1 metadata on successful API responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/health')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            service: 'Resutex API',
            version: '0.1.0',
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
    expect(screen.getByText('Resutex Canonical Resume Document v1')).toBeInTheDocument();
  });

  it('displays an error alert when the backend health endpoint fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/health')) {
        return Promise.resolve(
          jsonResponse({ status: 'degraded', database: 'disconnected' }, 503),
        );
      }
      return Promise.resolve(
        jsonResponse({ error: { code: 'http_500', message: 'Schema missing' } }, 500),
      );
    });

    render(<App />);

    expect(await screen.findByText('Unavailable', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await screen.findByText('Unable to reach healthy backend service')).toBeInTheDocument();
  });

  it('renders the 404 page for unknown routes', () => {
    window.history.pushState({}, '', '/non-existent');
    render(<App />);
    expect(screen.getByText('Page not found')).toBeInTheDocument();
  });
});
