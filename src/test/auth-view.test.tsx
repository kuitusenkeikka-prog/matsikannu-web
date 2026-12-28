import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '@/App.jsx';

function jsonResponse(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    json: async () => data,
  });
}

describe('Matsikannun tilinäkymä', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.history.replaceState({}, '', '/kirjaudu');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
    vi.unstubAllGlobals();
  });

  it('renders a dedicated login and registration view with navigation', async () => {
    fetchMock.mockImplementationOnce(() =>
      jsonResponse({ authenticated: false, user: null, steamEnabled: false }),
    );
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Tervetuloa takaisin' }))
      .toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Kirjaudu' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByRole('textbox', { name: /Viesti kanavalle/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Takaisin chattiin' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Esittely' })).toHaveAttribute(
      'href',
      '/esittely',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Luo tili' }));
    expect(screen.getByRole('heading', { name: 'Luo oma tili' })).toBeInTheDocument();
    expect(screen.getByLabelText('Käyttäjänimi')).toHaveAttribute('maxLength', '20');
    expect(screen.getByLabelText(/Sähköposti/)).toBeInTheDocument();
  });

  it('registers, retains the account view, and logs out through credentialed requests', async () => {
    fetchMock
      .mockImplementationOnce(() =>
        jsonResponse({ authenticated: false, user: null, steamEnabled: false }),
      )
      .mockImplementationOnce(() =>
        jsonResponse({
          user: {
            id: 'user-1',
            username: 'samu',
            email: null,
            steamId: null,
            steamPersona: null,
          },
        }, 201),
      )
      .mockImplementationOnce(() => jsonResponse({ ok: true }));
    render(<App />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Luo tili' }));
    fireEvent.change(screen.getByLabelText('Käyttäjänimi'), {
      target: { value: 'samu' },
    });
    fireEvent.change(screen.getByLabelText(/Salasana/), {
      target: { value: 'correct horse battery staple' },
    });
    fireEvent.submit(screen.getByLabelText('Käyttäjänimi').closest('form')!);

    expect(await screen.findByRole('heading', { name: 'samu' })).toBeInTheDocument();
    const registration = fetchMock.mock.calls[1];
    expect(registration[0]).toContain('/api/auth/register');
    expect(registration[1]).toMatchObject({ credentials: 'include', method: 'POST' });
    expect(JSON.parse(registration[1].body)).toEqual({
      username: 'samu',
      password: 'correct horse battery staple',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Kirjaudu ulos' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Tervetuloa takaisin' })).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[2][0]).toContain('/api/auth/logout');
  });

  it('only offers Steam linking when the server enables it', async () => {
    fetchMock.mockImplementationOnce(() =>
      jsonResponse({ authenticated: false, user: null, steamEnabled: true }),
    );
    render(<App />);

    const steamLink = await screen.findByRole('link', { name: 'Continue with Steam' });
    expect(steamLink.getAttribute('href')).toMatch(/\/api\/auth\/steam$/);
  });
});
