import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    window.localStorage.clear();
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

  it('uses semantic styles for system events, guests, self, bot, and mentions', () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'steam_player' }));
    act(() =>
      socket.receive({
        type: 'users',
        room: '#matsi',
        users: [
          { nick: 'MatsiBot', role: 'op' },
          { nick: 'steam_player', role: 'normal' },
          { nick: 'vieras_1234', role: 'normal' },
          { nick: 'jere', role: 'normal' },
        ],
      }),
    );
    act(() =>
      socket.receive({
        type: 'room_joined',
        room: '#matsi',
        history: [
          { id: 'join', type: 'system', room: '#matsi', text: 'jere liittyi kanavalle.' },
          { id: 'leave', type: 'system', room: '#matsi', text: 'vieras_1234 poistui.' },
          {
            id: 'info',
            type: 'system',
            room: '#matsi',
            text: 'Yhdistetty WebSocket-palvelimeen. Komennot: /nick, /join.',
          },
        ],
      }),
    );
    act(() =>
      socket.receive({
        type: 'chat',
        nick: 'vieras_1234',
        room: '#matsi',
        text: 'Hei @steam_player!',
      }),
    );
    act(() =>
      socket.receive({
        type: 'chat',
        nick: 'MatsiBot',
        room: '#matsi',
        text: 'Aula luotu.',
      }),
    );

    expect(screen.getByText('jere liittyi kanavalle.').closest('[data-system-kind]'))
      .toHaveAttribute('data-system-kind', 'join');
    expect(screen.getByText('jere liittyi kanavalle.').closest('[data-system-kind]'))
      .toHaveClass('border-emerald-300/35');
    expect(screen.getByText('vieras_1234 poistui.').closest('[data-system-kind]'))
      .toHaveAttribute('data-system-kind', 'leave');
    expect(screen.getByText('vieras_1234 poistui.').closest('[data-system-kind]'))
      .toHaveClass('border-rose-300/40');
    expect(screen.getByText(/Yhdistetty WebSocket-palvelimeen/).closest('[data-system-kind]'))
      .toHaveAttribute('data-system-kind', 'info');

    expect(screen.getByRole('button', { name: /steam_player.*sinä/i }))
      .toHaveClass('border-teal-300/35');
    expect(screen.getAllByRole('button', { name: /vieras_1234/ })[0])
      .toHaveClass('text-slate-400');
    expect(screen.getByRole('button', { name: /@MatsiBot/ }))
      .toHaveClass('border-indigo-300/25');
    expect(screen.getByText('@steam_player')).toHaveClass('text-amber-200');
    expect(screen.getByText('Aula luotu.').parentElement)
      .toHaveTextContent('BOT');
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
    expect(screen.getByText('Live-yhteys aktiivinen')).toBeInTheDocument();
  });

  it('separates local presentation mode from live WebSocket and limits address editing', () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    expect(screen.getByText('Live-yhteys aktiivinen')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Paikallinen esittely' }));
    expect(screen.getByText('Paikallinen esittelytila')).toBeInTheDocument();
    expect(socket.readyState).toBe(SocketMock.CLOSED);

    fireEvent.click(screen.getByRole('button', { name: 'Asetukset' }));
    const address = screen.getByRole('textbox', {
      name: 'WebSocket-palvelimen osoite',
    });
    fireEvent.change(address, { target: { value: 'wss://preview.example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna live-osoite' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sulje' }));
    fireEvent.click(screen.getByRole('button', { name: 'Poistu esittelystä' }));

    expect(SocketMock.instances[1]?.url).toBe('wss://preview.example.test');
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
    expect(screen.getByRole('button', { name: 'Mykistä mainintaäänet' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'DM-äänimerkki' })).toBeInTheDocument();
  });

  it('opens a themed DM picker, filters contacts, and opens a selected conversation without prompt', async () => {
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue(null);
    render(<App />);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() =>
      socket.receive({
        type: 'users',
        room: '#matsi',
        users: [
          { nick: 'MatsiBot', role: 'op' },
          { nick: 'samu', role: 'normal' },
          { nick: 'jere', role: 'normal' },
          { nick: 'vieras_1234', role: 'normal' },
          { nick: 'steam_player', role: 'normal' },
        ],
      }),
    );
    act(() =>
      socket.receive({ type: 'dm', from: 'allu', to: 'samu', text: 'Vanha keskustelu' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Aloita uusi DM' }));
    const dialog = screen.getByRole('dialog', { name: 'Aloita uusi DM' });
    expect(dialog).toHaveTextContent('Paikalla');
    expect(dialog).toHaveTextContent('Aiempi DM');
    expect(within(dialog).getByText('Botti')).toBeInTheDocument();
    expect(within(dialog).getAllByText('Tili')).toHaveLength(3);
    expect(within(dialog).getByText('Vieras')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'DM-käyttäjän nimimerkki' }), {
      target: { value: 'jer' },
    });
    expect(within(dialog).getByRole('button', { name: 'Valitse DM-kontakti jere' }))
      .toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Valitse DM-kontakti steam_player' }))
      .not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Valitse DM-kontakti jere' }));

    expect(screen.queryByRole('dialog', { name: 'Aloita uusi DM' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'jere' })).toBeInTheDocument();
    expect(promptSpy).not.toHaveBeenCalled();
    promptSpy.mockRestore();
  });

  it('cancels the DM picker with Escape and keeps empty submission disabled', () => {
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue(null);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Aloita uusi DM' }));
    expect(screen.getByRole('button', { name: 'Avaa DM' })).toBeDisabled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Aloita uusi DM' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '#matsi' })).toBeInTheDocument();
    expect(promptSpy).not.toHaveBeenCalled();
    promptSpy.mockRestore();
  });

  it('filters and selects IRC command suggestions with the keyboard', () => {
    render(<App />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: '/' } });
    expect(screen.getByRole('listbox', { name: 'IRC-komennot' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(4);

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(input).toHaveValue('/join ');
    expect(screen.queryByRole('listbox', { name: 'IRC-komennot' })).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: '/m' } });
    expect(screen.getByRole('option', { name: /\/msg.*Avaa yksityisviesti/ }))
      .toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /\/msg.*Avaa yksityisviesti/ }));
    expect(input).toHaveValue('/msg ');

    fireEvent.change(input, { target: { value: '/' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox', { name: 'IRC-komennot' })).not.toBeInTheDocument();
  });

  it('shows an unread-message pill while scrolled up and resets it at the bottom', async () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    const chat = screen.getByRole('main');
    Object.defineProperty(chat, 'scrollHeight', { configurable: true, value: 500 });
    Object.defineProperty(chat, 'clientHeight', { configurable: true, value: 300 });
    Object.defineProperty(chat, 'scrollTop', { configurable: true, writable: true, value: 0 });
    fireEvent.scroll(chat);

    act(() =>
      socket.receive({
        type: 'chat',
        id: 'new-message-1',
        room: '#matsi',
        nick: 'jere',
        text: 'Uusi viesti',
        ts: Date.now(),
      }),
    );
    const unreadPill = await screen.findByRole('button', { name: 'Uusia viestejä (1)' });
    expect(unreadPill.closest('main')).toBe(chat);
    act(() =>
      socket.receive({
        type: 'chat',
        id: 'new-message-2',
        room: '#matsi',
        nick: 'allu',
        text: 'Toinen viesti',
        ts: Date.now(),
      }),
    );
    expect(await screen.findByRole('button', { name: 'Uusia viestejä (2)' }))
      .toBeInTheDocument();

    Object.defineProperty(chat, 'scrollTop', { configurable: true, writable: true, value: 200 });
    fireEvent.scroll(chat);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Uusia viestejä/ })).not.toBeInTheDocument(),
    );
  });

  it('persists the DM sound preference and only sounds incoming direct messages', async () => {
    const oscillator = {
      type: 'sine',
      frequency: { value: 0 },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    };
    const gain = {
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    };
    const audioContext = {
      currentTime: 0,
      destination: {},
      createOscillator: vi.fn(() => oscillator),
      createGain: vi.fn(() => gain),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const audioConstructor = vi.fn(function AudioContextMock() {
      return audioContext;
    });
    vi.stubGlobal('AudioContext', audioConstructor);
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Profiili:/ }));
    const soundSwitch = screen.getByRole('switch', { name: 'DM-äänimerkki' });
    expect(soundSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(soundSwitch);
    await waitFor(() => expect(window.localStorage.getItem('matsikannu-dm-sound-v1')).toBe('false'));
    fireEvent.click(screen.getByRole('button', { name: 'Sulje profiili' }));

    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() => socket.receive({
      type: 'system',
      room: '#matsi',
      text: 'jere liittyi kanavalle.',
      ts: Date.now(),
    }));
    expect(audioConstructor).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Profiili:/ }));
    fireEvent.click(screen.getByRole('switch', { name: 'DM-äänimerkki' }));
    await waitFor(() => expect(window.localStorage.getItem('matsikannu-dm-sound-v1')).toBe('true'));
    fireEvent.click(screen.getByRole('button', { name: 'Sulje profiili' }));
    act(() => socket.receive({
      type: 'dm',
      id: 'incoming-dm-1',
      from: 'jere',
      to: 'samu',
      text: 'Hei!',
      ts: Date.now(),
    }));
    await waitFor(() => expect(audioConstructor).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: /^Yksityisviestit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Avaa keskustelu käyttäjän jere kanssa' }));
    const headerToggle = screen.getByRole('button', { name: 'Mykistä DM-äänimerkki' });
    fireEvent.click(headerToggle);
    await waitFor(() =>
      expect(window.localStorage.getItem('matsikannu-dm-sound-v1')).toBe('false'),
    );
  });

  it('shows truthful live and local-demo copy in an empty DM thread', async () => {
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() => socket.receive({
      type: 'users',
      room: '#matsi',
      users: [{ nick: 'MatsiBot' }, { nick: 'samu' }, { nick: 'jere' }],
    }));
    act(() => socket.receive({
      type: 'pool',
      matches: [{ id: 'pool-1', game: 'CS2', title: 'Testi', players: 1, maxPlayers: 5 }],
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Aloita uusi DM' }));
    fireEvent.click(screen.getByRole('button', { name: 'Valitse DM-kontakti jere' }));

    expect(await screen.findByRole('heading', { name: 'Moikka, jere.' })).toBeInTheDocument();
    expect(screen.getByText('VAIN TEIDÄN KAHDEN KESKEN')).toBeInTheDocument();
    expect(screen.getByText('Tästä alkaa yksityinen keskustelunne.')).toBeInTheDocument();
    expect(screen.getByText('Viestit näkyvät vain teille kahdelle tämän keskustelun osallistujille.'))
      .toBeInTheDocument();
    expect(screen.getByText('1 avointa matsia')).toBeInTheDocument();
    expect(screen.getByText(/TÄNÄÄN,/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Paikallinen esittely' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aloita uusi DM' }));
    fireEvent.click(screen.getByRole('button', { name: 'Valitse DM-kontakti jere' }));
    expect(await screen.findByText('Esittelytilan viestit tallentuvat vain tähän selaimeen.'))
      .toBeInTheDocument();
    expect(screen.getByText('Esittelytila — viestit ja matsit näkyvät vain tässä selaimessa.'))
      .toBeInTheDocument();
    const composer = screen.getByRole('combobox', { name: 'Viesti käyttäjälle jere' });
    fireEvent.change(composer, { target: { value: 'Esittelyviesti' } });
    fireEvent.submit(composer.closest('form')!);
    expect(await screen.findByText('Esittelyviesti')).toBeInTheDocument();
    await waitFor(() => {
      const savedDms = JSON.parse(window.localStorage.getItem('matsikannu-demo-dms-v1') || '{}');
      expect(savedDms.jere).toHaveLength(1);
    });
  });

  it('reconnects to the configured live WebSocket after leaving local demo mode', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Paikallinen esittely' }));
    fireEvent.click(screen.getByRole('button', { name: 'Poistu esittelystä' }));
    const reconnectedSocket = SocketMock.instances[SocketMock.instances.length - 1]!;
    expect(new URL(reconnectedSocket.url).protocol).toBe('wss:');
    expect(reconnectedSocket.url).not.toContain('localhost');
  });

  it('traps keyboard focus in the DM picker and restores it when closed', async () => {
    render(<App />);
    const opener = screen.getByRole('button', { name: 'Aloita uusi DM' });
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Aloita uusi DM' });
    const input = screen.getByRole('textbox', { name: 'DM-käyttäjän nimimerkki' });
    expect(input).toHaveFocus();

    const focusable = dialog.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    const first = focusable[0] as HTMLElement;
    const last = focusable[focusable.length - 1] as HTMLElement;
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Sulje DM-valinta' }));
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('shows leaderboard profiles and lets authenticated users add and remove rep', async () => {
    const players = [
      {
        id: 'user-jere',
        username: 'jere',
        rep_count: 4,
        viewer_has_repped: false,
        faceitLevel: 10,
        faceitElo: 2400,
      },
      {
        id: 'user-samu',
        username: 'samu',
        rep_count: 2,
        viewer_has_repped: false,
      },
    ];
    let hasRepped = false;
    const fetchMock = vi.fn().mockImplementation(
      (url: string, options?: RequestInit) =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => {
            if (url.endsWith('/api/auth/me')) {
              return {
                authenticated: true,
                user: { id: 'user-samu', username: 'samu', rep_count: 2 },
              };
            }
            if (url.includes('/api/leaderboard')) return { players };
            hasRepped = options?.method === 'POST';
            return {
              ok: true,
              rep_count: hasRepped ? 5 : 4,
              viewer_has_repped: hasRepped,
            };
          },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Leaderboard' }));
    expect(await screen.findByRole('dialog', { name: 'Leaderboard' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Avaa profiili: jere' }));
    expect(screen.getByText('FACEIT 10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+1 rep' }));
    expect(await screen.findByRole('button', { name: 'Poista rep' })).toBeInTheDocument();
    expect(screen.getByText('5 +rep')).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Annoit +repin käyttäjälle jere.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Poista rep' }));
    expect(await screen.findByRole('button', { name: '+1 rep' })).toBeInTheDocument();
    expect(screen.getByText('4 +rep')).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Poistit repin käyttäjältä jere.',
    );

    const repCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes('/api/users/user-jere/rep'),
    );
    expect(repCalls).toHaveLength(2);
    expect(repCalls[0]?.[1]).toMatchObject({
      method: 'POST',
      credentials: 'include',
      body: '{}',
    });
    expect(repCalls[1]?.[1]).toMatchObject({
      method: 'DELETE',
      credentials: 'include',
    });

    fireEvent.click(screen.getByRole('button', { name: /Takaisin leaderboardiin/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Avaa profiili: samu' }));
    expect(screen.getByText('Et voi antaa +repiä itsellesi.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+1 rep' })).not.toBeInTheDocument();
  });

  it('asks guest users to sign in before giving rep', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve({
        ok: true,
        json: async () =>
          url.endsWith('/api/auth/me')
            ? { authenticated: false, user: null }
            : {
                players: [
                  {
                    id: 'user-jere',
                    username: 'jere',
                    rep_count: 0,
                    viewer_has_repped: false,
                  },
                ],
              },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Leaderboard' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Avaa profiili: jere' }));
    expect(
      screen.getByRole('link', { name: 'Kirjaudu antaaksesi +repin' }),
    ).toHaveAttribute('href', '/kirjaudu');
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/api/users/'))).toBe(false);
  });

  it('shows a clear duplicate-rep toast and keeps the leaderboard error visible', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve({
        ok: url.endsWith('/api/auth/me') || url.includes('/api/leaderboard'),
        status: url.includes('/api/users/') ? 409 : 200,
        json: async () =>
          url.endsWith('/api/auth/me')
            ? {
                authenticated: true,
                user: { id: 'user-samu', username: 'samu' },
              }
            : url.includes('/api/leaderboard')
              ? {
                  players: [
                    {
                      id: 'user-jere',
                      username: 'jere',
                      rep_count: 2,
                      viewer_has_repped: false,
                    },
                  ],
                }
              : { error: 'Olet jo antanut tälle käyttäjälle +repin.' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Leaderboard' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Avaa profiili: jere' }));
    fireEvent.click(screen.getByRole('button', { name: '+1 rep' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Olet jo antanut tälle käyttäjälle +repin.',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Olet jo antanut tälle käyttäjälle +repin.',
    );
  });

  it('shows the empty leaderboard state when the server has no players', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve({
        ok: true,
        json: async () =>
          url.endsWith('/api/auth/me')
            ? { authenticated: false, user: null }
            : { players: [] },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Leaderboard' }));

    expect(await screen.findByText(/\+rep-merkintöjä ei ole vielä/)).toBeInTheDocument();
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
    expect(screen.getByText('Liitetty', { exact: true })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Leaderboard' })).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'CS2-tasot' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hallitse tiliä' })).toHaveAttribute(
      'href',
      '/kirjaudu',
    );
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

  it('saves profile CS2 ranks and renders the returned badges', async () => {
    const savedUser = {
      username: 'samu',
      email: 'samu@example.test',
      faceitLevel: null,
      faceitElo: null,
      premierRating: null,
      rankUpdatedAt: null,
    };
    const fetchMock = vi.fn().mockImplementation(
      (url: string, options?: RequestInit) => {
        const user =
          url.endsWith('/api/auth/profile/ranks') && options?.body
            ? {
                ...savedUser,
                ...JSON.parse(String(options.body)),
                rankUpdatedAt: 123,
              }
            : savedUser;
        return Promise.resolve({
          ok: true,
          json: async () =>
            url.endsWith('/api/auth/me')
              ? { authenticated: true, user }
              : { user },
        });
      },
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));

    fireEvent.click(screen.getByRole('button', { name: 'Profiili: samu' }));
    await screen.findByText('Tili · samu');
    fireEvent.change(screen.getByLabelText('FACEIT-taso'), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByLabelText('FACEIT Elo'), {
      target: { value: '5000' },
    });
    fireEvent.change(screen.getByLabelText('Premier-rating'), {
      target: { value: '45000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna tasot' }));

    expect(await screen.findByRole('status')).toHaveTextContent('CS2-tasot tallennettu.');
    expect(screen.getByLabelText('Tallennetut CS2-tasot')).toHaveTextContent('FACEIT 10');
    expect(screen.getByLabelText('Tallennetut CS2-tasot')).toHaveTextContent('5000 Elo');
    expect(screen.getByLabelText('Tallennetut CS2-tasot')).toHaveTextContent(
      'Premier 45000',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/auth/profile/ranks'),
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'include',
        body: JSON.stringify({
          faceitLevel: 10,
          faceitElo: 5000,
          premierRating: 45000,
        }),
      }),
    );
  });

  it('syncs FACEIT ranks and displays verified status when enabled', async () => {
    const user = {
      username: 'samu',
      steamId: null,
      faceitLevel: null,
      faceitElo: null,
      premierRating: null,
      faceit_nickname: null,
      faceit_player_id: null,
      rank_source: null,
      faceit_synced_at: null,
    };
    const syncedUser = {
      ...user,
      faceitLevel: 9,
      faceitElo: 2520,
      faceit_nickname: 'VerifiedPlayer',
      faceit_player_id: 'player-1',
      rank_source: 'faceit_api',
      faceit_synced_at: 1700000000000,
      rankUpdatedAt: 1700000000000,
    };
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve({
        ok: true,
        json: async () =>
          url.endsWith('/api/auth/me')
            ? { authenticated: true, user, faceit_sync_enabled: true }
            : { user: syncedUser },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Profiili: samu' }));
    await screen.findByText('Tili · samu');

    fireEvent.change(screen.getByLabelText('FACEIT-nimimerkki'), {
      target: { value: 'manual-nickname' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hae FACEIT API:sta' }));

    expect(await screen.findByText('FACEIT-tiedot synkronoitu.')).toBeInTheDocument();
    expect(screen.getByText('Varmennettu')).toBeInTheDocument();
    expect(screen.getByText(/^Synkronoitu\s/)).toBeInTheDocument();
    expect(screen.getByLabelText('Tallennetut CS2-tasot')).toHaveTextContent('FACEIT 9');
    expect(screen.getByLabelText('Tallennetut CS2-tasot')).toHaveTextContent('2520 Elo');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/profile/faceit-sync'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ nickname: 'manual-nickname' }),
      }),
    );
  });

  it('shows FACEIT not-found and rate-limit errors while retaining manual editing', async () => {
    let responseStatus = 404;
    let responseMessage = 'FACEIT-pelaajaa ei löytynyt.';
    const user = {
      username: 'samu',
      faceitLevel: null,
      faceitElo: null,
      premierRating: null,
      rank_source: null,
      faceit_synced_at: null,
    };
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/api/auth/me')
          ? {
              ok: true,
              json: async () => ({
                authenticated: true,
                user,
                faceit_sync_enabled: true,
              }),
            }
          : {
              ok: false,
              status: responseStatus,
              json: async () => ({ error: responseMessage }),
            },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<App />);
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Profiili: samu' }));
    await screen.findByText('Tili · samu');
    fireEvent.change(screen.getByLabelText('FACEIT-nimimerkki'), {
      target: { value: 'missing-player' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hae FACEIT API:sta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'FACEIT-pelaajaa ei löytynyt.',
    );
    expect(screen.getByRole('button', { name: 'Tallenna tasot' })).toBeEnabled();

    responseStatus = 429;
    responseMessage = 'FACEIT API rajoitti pyyntöjä. Yritä myöhemmin uudelleen.';
    fireEvent.click(screen.getByRole('button', { name: 'Hae FACEIT API:sta' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'FACEIT API rajoitti pyyntöjä.',
      ),
    );
    expect(screen.getByRole('button', { name: 'Tallenna tasot' })).toBeEnabled();
  });
});
