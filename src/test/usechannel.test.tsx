import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useChannel from '@/hooks/usechannel.js';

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

describe('useChannel unread activity and reconnect', () => {
  beforeEach(() => {
    SocketMock.instances = [];
    vi.stubGlobal('WebSocket', SocketMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('tracks unread DMs and channel mentions without counting messages already open', () => {
    const { result } = renderHook(() => useChannel('#matsi'));
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));

    act(() =>
      socket.receive({ type: 'dm', from: 'jere', to: 'samu', text: 'Moi' }),
    );
    expect(result.current.unreadDms['jere']).toBe(1);

    act(() => result.current.openDm('jere'));
    expect(result.current.unreadDms['jere']).toBe(0);
    act(() =>
      socket.receive({ type: 'dm', from: 'jere', to: 'samu', text: 'Oletko linjoilla?' }),
    );
    expect(result.current.unreadDms['jere']).toBe(0);

    act(() => socket.receive({ type: 'chat', nick: 'allu', room: '#cs2', text: 'Hei @samu!' }));
    expect(result.current.unreadMentions).toBe(0);
    act(() => socket.receive({ type: 'chat', nick: 'allu', room: '#matsi', text: 'Hei @samu!' }));
    expect(result.current.unreadMentions).toBe(1);
    act(() => result.current.setActiveDm(null));
    expect(result.current.unreadMentions).toBe(0);
  });

  it('manually reconnects and ignores callbacks from the replaced socket', () => {
    const { result } = renderHook(() => useChannel('#matsi'));
    const previous = SocketMock.instances[0]!;
    act(() => previous.open());
    expect(result.current.status).toBe('connected');

    act(() => result.current.reconnect());
    const replacement = SocketMock.instances[1]!;
    expect(previous.readyState).toBe(SocketMock.CLOSED);
    expect(result.current.status).toBe('connecting');

    act(() => previous.onclose?.());
    expect(result.current.status).toBe('connecting');
    act(() => replacement.open());
    expect(result.current.status).toBe('connected');
  });

  it('tracks lobby invitations and full-lobby events without duplicate pool notices', () => {
    const { result } = renderHook(() => useChannel('#matsi'));
    const socket = SocketMock.instances[0]!;
    act(() => socket.open());
    act(() => socket.receive({ type: 'nick_assigned', nick: 'samu' }));
    act(() => socket.receive({ type: 'pool', matches: [] }));
    const lobby = {
      id: 'room-1',
      game: 'Valorant',
      title: 'Ranked',
      owner: 'jere',
    };
    act(() => socket.receive({ type: 'pool', matches: [lobby] }));
    act(() => socket.receive({ type: 'pool', matches: [lobby] }));
    act(() =>
      socket.receive({
        id: 'full-1',
        type: 'system',
        room: '#matsi',
        text: 'Matsi #1 on jo täynnä (5/5).',
      }),
    );
    act(() =>
      socket.receive({
        id: 'join-1',
        type: 'system',
        room: '#matsi',
        text: 'jere liittyi huoneeseen #matsi.',
      }),
    );
    act(() => result.current.openDm('jere'));
    act(() =>
      socket.receive({
        id: 'mention-1',
        type: 'chat',
        nick: 'allu',
        room: '#matsi',
        text: 'Hei @samu!',
      }),
    );

    expect(result.current.notifications.map((notification) => notification.kind)).toEqual([
      'invite',
      'full',
      'join',
      'mention',
    ]);
    expect(result.current.unreadNotificationCount).toBe(4);
    expect(result.current.unreadMentions).toBe(1);
    act(() => result.current.markNotificationsRead());
    expect(result.current.unreadNotificationCount).toBe(0);
  });
});
