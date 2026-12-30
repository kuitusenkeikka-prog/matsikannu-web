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
    expect(screen.getByRole('link', { name: 'Jatka vieraana →' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Jatka vieraana', exact: true })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.queryByRole('link', { name: 'Takaisin chattiin →' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Esittely' })).toHaveAttribute(
      'href',
      '/esittely',
    );
    expect(screen.getByRole('region', { name: 'Pikakatsaus Matsikannuun' }))
      .toHaveTextContent('#matsi');
    expect(screen.getByRole('link', { name: 'Avaa chat vieraana' })).toHaveAttribute('href', '/');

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

    const steamLink = await screen.findByRole('link', { name: 'Kirjaudu Steamilla' });
    expect(steamLink.getAttribute('href')).toMatch(/\/api\/auth\/steam$/);
    expect(
      screen.getByText('Steamilla voi kirjautua olemassa olevalle tilille tai luoda uuden.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Luo tili' }));
    expect(screen.getByRole('link', { name: 'Kirjaudu Steamilla' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\/api\/auth\/steam$/),
    );
  });

  it('shows Steam linking status and an attach action for an authenticated account', async () => {
    fetchMock.mockImplementationOnce(() =>
      jsonResponse({
        authenticated: true,
        steamEnabled: true,
        user: {
          id: 'user-1',
          username: 'samu',
          steamId: null,
          steamPersona: null,
        },
      }),
    );
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'samu' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Takaisin chattiin →' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'Jatka vieraana', exact: true }))
      .not.toBeInTheDocument();
    expect(screen.getByText('Ei liitetty')).toBeInTheDocument();
    const linkSteam = screen.getByRole('link', { name: 'Liitä Steam-tili' });
    expect(linkSteam).toHaveAttribute('href', expect.stringMatching(/\/api\/auth\/steam$/));
  });

  it('shows the linked Steam persona and ID in the account view', async () => {
    fetchMock.mockImplementationOnce(() =>
      jsonResponse({
        authenticated: true,
        steamEnabled: true,
        user: {
          id: 'user-1',
          username: 'samu',
          steamId: '76561198000000001',
          steamPersona: 'Steam Samu',
        },
      }),
    );
    render(<App />);

    expect(await screen.findByText('Steam Samu')).toBeInTheDocument();
    expect(screen.getByText('Liitetty')).toBeInTheDocument();
    expect(screen.getByText('SteamID64 · 76561198000000001')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Päivitä Steam-profiili' })).toBeInTheDocument();
  });

  it('announces a Steam-created account after returning from OpenID', async () => {
    window.history.replaceState({}, '', '/kirjaudu?steam=created');
    fetchMock.mockImplementationOnce(() =>
      jsonResponse({
        authenticated: true,
        steamEnabled: true,
        user: {
          id: 'user-1',
          username: 'steam_00000001',
          steamId: '76561198000000001',
          steamPersona: 'Steam Samu',
        },
      }),
    );
    render(<App />);

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent('Steamilla luotiin uusi Matsikannu-tili');
    expect(await screen.findByRole('heading', { name: 'steam_00000001' }))
      .toBeInTheDocument();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
  });
});
