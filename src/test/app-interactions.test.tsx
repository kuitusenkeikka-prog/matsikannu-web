import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App.jsx';

class SocketMock {
  static OPEN = 1;
  static CLOSED = 3;
  static instances: SocketMock[] = [];

  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  sent: string[] = [];

  constructor(public url: string) {
    SocketMock.instances.push(this);
  }

  send(value: string) {
    this.sent.push(value);
  }

  close() {
    this.readyState = SocketMock.CLOSED;
    this.onclose?.();
  }

  open() {
    this.readyState = SocketMock.OPEN;
    this.onopen?.();
  }

  receive(message: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

let originalScrollIntoView: PropertyDescriptor | undefined;

describe('App live interactions', () => {
  beforeEach(() => {
    SocketMock.instances = [];
    vi.stubGlobal('WebSocket', SocketMock);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ authenticated: false, user: null }),
      }),
    );
    originalScrollIntoView = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'scrollIntoView',
    );
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    if (originalScrollIntoView) {
      Object.defineProperty(
        HTMLElement.prototype,
        'scrollIntoView',
        originalScrollIntoView,
      );
    } else {
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    }
    vi.unstubAllGlobals();
  });

  it('posts a lobby summary using the existing chat message', () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() =>
      socket.receive({
        type: 'pool',
        matches: [
          {
            id: '1',
            game: 'Valorant',
            title: 'Ranked team',
            note: 'Gold+',
            owner: 'jere',
            players: 2,
            maxPlayers: 5,
            members: ['jere', 'samu'],
            discordUrl: 'https://discord.gg/abc123',
            voiceLabel: 'Lobby 2',
          },
        ],
      }),
    );

    fireEvent.click(screen.getByRole('group', { name: 'Avaa aulan tiedot: Ranked team' }));
    fireEvent.click(screen.getByRole('button', { name: 'Postaa kutsu kanavalle' }));

    const chatEvent = socket.sent
      .map((message) => JSON.parse(message))
      .find((message) => message.type === 'chat');
    expect(chatEvent).toEqual({
      type: 'chat',
      text: expect.stringContaining('Valorant: Ranked team'),
    });
    expect(chatEvent.text).toContain('2/5 pelaajaa');
    expect(chatEvent.text).toContain('Mukana: jere, samu');
    expect(chatEvent.text).toContain('Puhekanava: Lobby 2');
    expect(chatEvent.text).toContain('Discord: https://discord.gg/abc123');
  });

  it('deduplicates consecutive identical room-join lines in the visible log', () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() =>
      socket.receive({
        type: 'room_joined',
        room: '#matsi',
        history: [
          {
            id: 'join-1',
            type: 'system',
            room: '#matsi',
            text: 'jere liittyi kanavalle.',
            ts: 1,
          },
          {
            id: 'join-2',
            type: 'system',
            room: '#matsi',
            text: 'jere liittyi kanavalle.',
            ts: 2,
          },
          {
            id: 'join-3',
            type: 'system',
            room: '#matsi',
            text: 'allu liittyi kanavalle.',
            ts: 3,
          },
        ],
      }),
    );

    expect(screen.getAllByText('jere liittyi kanavalle.')).toHaveLength(1);
    expect(screen.getByText('allu liittyi kanavalle.')).toBeInTheDocument();
  });

  it('keeps invite posting disabled in a direct message', () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() =>
      socket.receive({
        type: 'pool',
        matches: [
          {
            id: '1',
            game: 'CS2',
            title: 'DM safety check',
            owner: 'jere',
            players: 1,
            maxPlayers: 5,
            members: ['jere'],
          },
        ],
      }),
    );
    act(() => socket.receive({ type: 'dm', from: 'jere', to: 'samu', text: 'Moi' }));

    fireEvent.click(screen.getAllByText('jere', { exact: true })[0]!);
    fireEvent.click(screen.getByRole('group', { name: 'Avaa aulan tiedot: DM safety check' }));
    const inviteButton = screen.getByRole('button', { name: 'Postaa kutsu kanavalle' });
    expect(inviteButton).toBeDisabled();
    fireEvent.click(inviteButton);

    expect(socket.sent.map((message) => JSON.parse(message)).some((message) => message.type === 'chat'))
      .toBe(false);
  });

  it('shows unread DM and mention indicators and reconnects manually', () => {
    render(<App />);
    const firstSocket = SocketMock.instances[0]!;
    act(() => firstSocket.open());
    act(() => firstSocket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() =>
      firstSocket.receive({
        type: 'dm',
        from: 'jere',
        to: 'samu',
        text: 'Moi',
      }),
    );
    expect(screen.getAllByText('1')).toHaveLength(2);

    fireEvent.click(screen.getByText('jere', { exact: true }));
    act(() =>
      firstSocket.receive({
        type: 'chat',
        nick: 'allu',
        room: '#matsi',
        text: 'Hei @samu!',
      }),
    );
    expect(screen.getByText('@1')).toBeInTheDocument();

    act(() => firstSocket.close());
    const reconnectButton = screen.getByRole('button', { name: 'Yhdistä uudelleen' });
    fireEvent.click(reconnectButton);
    const replacement = SocketMock.instances[1]!;
    act(() => replacement.open());
    expect(screen.getByText('Yhdistetty')).toBeInTheDocument();
  });

  it('opens unread DMs and exposes profile and settings from the rail', async () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() => socket.receive({ type: 'dm', from: 'jere', to: 'samu', text: 'Moi' }));

    fireEvent.click(screen.getByRole('button', { name: 'Yksityisviestit, 1 lukematonta' }));
    expect(screen.getByRole('dialog', { name: 'Yksityisviestit' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Avaa keskustelu käyttäjän jere kanssa' }));
    expect(screen.getByRole('heading', { name: 'jere' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Asetukset' }));
    expect(screen.getByRole('heading', { name: 'Vaihda nimimerkki' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sulje' }));

    fireEvent.click(screen.getByRole('button', { name: 'Profiili: samu' }));
    expect(await screen.findByRole('dialog', { name: 'Profiili' })).toHaveTextContent('Vieras');
    expect(screen.getByRole('link', { name: 'Kirjaudu tai luo tili' })).toHaveAttribute(
      'href',
      '/kirjaudu',
    );
    expect(screen.getByRole('button', { name: 'Mykistä ilmoitusäänet' })).toBeInTheDocument();
  });

  it('shows incoming lobby notifications and marks them read when opened', () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() => socket.receive({ type: 'pool', matches: [] }));
    act(() =>
      socket.receive({
        type: 'pool',
        matches: [
          {
            id: 'new-lobby',
            game: 'Valorant',
            title: 'Ranked team',
            owner: 'jere',
          },
        ],
      }),
    );

    const notificationsButton = screen.getByRole('button', {
      name: 'Ilmoitukset, 1 lukematonta',
    });
    fireEvent.click(notificationsButton);
    expect(screen.getByRole('dialog', { name: 'Ilmoitukset' })).toHaveTextContent(
      'Uusi aula: Valorant – Ranked team (jere)',
    );
    expect(screen.getByRole('button', { name: 'Ilmoitukset' })).toBeInTheDocument();
  });

  it('logs out an authenticated account from the profile popover', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/api/auth/me')
          ? {
              ok: true,
              json: async () => ({
                authenticated: true,
                user: { username: 'samu', steamPersona: 'SamuSteam', steamId: '123' },
              }),
            }
          : { ok: true, json: async () => ({ ok: true }) },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));

    fireEvent.click(screen.getByRole('button', { name: 'Profiili: samu' }));
    expect(await screen.findByText('Tili · samu')).toBeInTheDocument();
    expect(screen.getByText('SamuSteam')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Kirjaudu ulos' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/auth/logout'),
        expect.objectContaining({ method: 'POST', credentials: 'include' }),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Profiili: samu' }));
    expect(await screen.findByText('Vieras')).toBeInTheDocument();
  });
});
