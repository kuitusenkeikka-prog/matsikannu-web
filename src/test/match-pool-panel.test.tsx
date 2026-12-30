import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MatchPoolPanel from '@/components/MatchPoolPanel';

describe('Matsipoolin luonti', () => {
  it('lähettää validoidut Discord- ja puhekanavatiedot', () => {
    const onCreateMatch = vi.fn();
    render(<MatchPoolPanel onCreateMatch={onCreateMatch} />);

    fireEvent.click(screen.getByRole('button', { name: /Uusi matsi/ }));
    fireEvent.change(screen.getByPlaceholderText('Matsin otsikko'), {
      target: { value: 'Avoin peli-ilta' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Discord-kutsu (https://discord.gg/...)'),
      { target: { value: 'https://discord.gg/abc123' } },
    );
    fireEvent.change(
      screen.getByLabelText('Puhekanava / aula'),
      { target: { value: 'Lobby 2' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Luo' }));

    expect(onCreateMatch).toHaveBeenCalledWith({
      game: 'CS2',
      title: 'Avoin peli-ilta',
      note: '',
      discordUrl: 'https://discord.gg/abc123',
      voiceLabel: 'Lobby 2',
      maxPlayers: 5,
    });
  });

  it('offers the requested dropdown choices and submits custom values', () => {
    const onCreateMatch = vi.fn();
    render(<MatchPoolPanel onCreateMatch={onCreateMatch} />);

    fireEvent.click(screen.getByRole('button', { name: /Uusi matsi/ }));
    const gameSelect = screen.getByLabelText('Peli') as HTMLSelectElement;
    const playersSelect = screen.getByLabelText('Pelaajamäärä') as HTMLSelectElement;
    const voiceSelect = screen.getByLabelText('Puhekanava / aula') as HTMLSelectElement;
    expect(gameSelect.value).toBe('CS2');
    expect(Array.from(gameSelect.options, (option) => option.value)).toEqual([
      'CS2', 'LoL', 'Retro', 'Valorant', 'Rocket League', 'Apex', 'Muu',
    ]);
    expect(playersSelect.value).toBe('5');
    expect(Array.from(playersSelect.options, (option) => option.value)).toEqual([
      '2', '3', '4', '5', '6', '8', '10', '16',
    ]);
    expect(voiceSelect.value).toBe('');

    fireEvent.change(gameSelect, { target: { value: 'Muu' } });
    fireEvent.change(screen.getByLabelText('Oma peli'), {
      target: { value: 'Warframe' },
    });
    fireEvent.change(playersSelect, { target: { value: '16' } });
    fireEvent.change(voiceSelect, { target: { value: 'Muu' } });
    fireEvent.change(screen.getByLabelText('Oma puhekanava / aula'), {
      target: { value: 'Raid voice' },
    });
    fireEvent.change(screen.getByPlaceholderText('Matsin otsikko'), {
      target: { value: 'Avoin peli-ilta' },
    });
    expect(screen.getByLabelText('Oma peli')).toHaveAttribute('maxLength', '16');
    expect(screen.getByLabelText('Oma puhekanava / aula')).toHaveAttribute(
      'maxLength',
      '40',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Luo' }));

    expect(onCreateMatch).toHaveBeenCalledWith({
      game: 'Warframe',
      title: 'Avoin peli-ilta',
      note: '',
      discordUrl: undefined,
      voiceLabel: 'Raid voice',
      maxPlayers: 16,
    });
  });

  it('falls back to CS2 for an empty custom game and rejects names over 16 characters', () => {
    const onCreateMatch = vi.fn();
    const { rerender } = render(<MatchPoolPanel onCreateMatch={onCreateMatch} />);

    fireEvent.click(screen.getByRole('button', { name: /Uusi matsi/ }));
    fireEvent.change(screen.getByLabelText('Peli'), { target: { value: 'Muu' } });
    fireEvent.change(screen.getByPlaceholderText('Matsin otsikko'), {
      target: { value: 'No game name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Luo' }));
    expect(onCreateMatch).toHaveBeenCalledWith(
      expect.objectContaining({ game: 'CS2' }),
    );

    rerender(<MatchPoolPanel onCreateMatch={onCreateMatch} />);
    fireEvent.click(screen.getByRole('button', { name: /Uusi matsi/ }));
    fireEvent.change(screen.getByLabelText('Peli'), { target: { value: 'Muu' } });
    fireEvent.change(screen.getByLabelText('Oma peli'), {
      target: { value: '12345678901234567' },
    });
    fireEvent.change(screen.getByPlaceholderText('Matsin otsikko'), {
      target: { value: 'Too long game name' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Luo' }).closest('form')!);

    expect(onCreateMatch).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/enintään 16 merkkiä/)).toBeInTheDocument();
  });

  it('estää virheelliset Discord-kutsut', () => {
    const onCreateMatch = vi.fn();
    render(<MatchPoolPanel onCreateMatch={onCreateMatch} />);

    fireEvent.click(screen.getByRole('button', { name: /Uusi matsi/ }));
    fireEvent.change(screen.getByPlaceholderText('Matsin otsikko'), {
      target: { value: 'Avoin peli-ilta' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Discord-kutsu (https://discord.gg/...)'),
      { target: { value: 'https://discord.gg.evil.example/invite/abc123' } },
    );
    fireEvent.submit(screen.getByRole('button', { name: 'Luo' }).closest('form')!);

    expect(onCreateMatch).not.toHaveBeenCalled();
    expect(screen.getByText(/kelvollinen discord.gg/)).toBeInTheDocument();
  });

  it('estää liian pitkän puhekanavan nimen', () => {
    const onCreateMatch = vi.fn();
    render(<MatchPoolPanel onCreateMatch={onCreateMatch} />);

    fireEvent.click(screen.getByRole('button', { name: /Uusi matsi/ }));
    fireEvent.change(screen.getByPlaceholderText('Matsin otsikko'), {
      target: { value: 'Avoin peli-ilta' },
    });
    fireEvent.change(screen.getByLabelText('Puhekanava / aula'), {
      target: { value: 'Muu' },
    });
    fireEvent.change(
      screen.getByLabelText('Oma puhekanava / aula'),
      { target: { value: 'x'.repeat(41) } },
    );
    fireEvent.submit(screen.getByRole('button', { name: 'Luo' }).closest('form')!);

    expect(onCreateMatch).not.toHaveBeenCalled();
    expect(screen.getByText(/enintään 40 merkkiä/)).toBeInTheDocument();
  });

  it('does not render the Discord URL as duplicate card text', () => {
    const discordUrl = 'https://discord.gg/abc123';
    render(
      <MatchPoolPanel
        matches={[
          {
            id: '1',
            game: 'CS2',
            title: 'Avoin peli-ilta',
            note: '',
            owner: 'samu',
            players: 1,
            maxPlayers: 5,
            members: ['samu'],
            discordUrl,
            voiceLabel: 'Lobby 1',
          },
        ]}
        currentNick="samu"
      />,
    );

    expect(screen.getByRole('link', { name: 'Discord' })).toHaveAttribute('href', discordUrl);
    expect(screen.getByTitle('Kopioi Discord-linkki')).toBeInTheDocument();
    expect(screen.getByText('Lobby 1')).toBeInTheDocument();
    expect(screen.queryByText(discordUrl)).not.toBeInTheDocument();
  });

  it('uses distinct game colors and clear full-lobby and leave states', () => {
    render(
      <MatchPoolPanel
        currentNick="samu"
        matches={[
          {
            id: 'cs2',
            game: 'CS2',
            title: 'Premier',
            owner: 'jere',
            players: 5,
            maxPlayers: 5,
            members: ['jere', 'allu', 'mika', 'teemu', 'niko'],
          },
          {
            id: 'lol',
            game: 'LoL',
            title: 'ARAM',
            owner: 'vieras_1234',
            players: 2,
            maxPlayers: 5,
            members: ['vieras_1234', 'samu'],
          },
          {
            id: 'retro',
            game: 'Retro',
            title: 'Old game',
            owner: 'jere',
            players: 1,
            maxPlayers: 4,
            members: ['jere'],
          },
        ]}
      />,
    );

    const cs2Card = screen.getByRole('group', { name: 'Avaa aulan tiedot: Premier' });
    const lolCard = screen.getByRole('group', { name: 'Avaa aulan tiedot: ARAM' });
    const retroCard = screen.getByRole('group', { name: 'Avaa aulan tiedot: Old game' });
    expect(cs2Card).toHaveClass('border-l-amber-300/70');
    expect(lolCard).toHaveClass('border-l-sky-300/70');
    expect(retroCard).toHaveClass('border-l-violet-300/70');
    expect(within(cs2Card).getByLabelText('5 / 5 pelaajaa, täynnä')).toBeInTheDocument();
    expect(within(cs2Card).getByText('täynnä')).toBeInTheDocument();
    expect(within(lolCard).getByRole('button', { name: 'Poistu' }))
      .toHaveClass('text-rose-100');
    expect(within(retroCard).getByRole('button', { name: 'Liity' }))
      .toHaveClass('text-teal-100');
    expect(within(lolCard).getAllByText('vieras_1234')[0]).toHaveClass('text-slate-500');
  });

  it('does not expose an invalid lobby Discord URL in the view or invite callback', () => {
    const onPostInvite = vi.fn();
    render(
      <MatchPoolPanel
        matches={[
          {
            id: 'invalid-link',
            game: 'CS2',
            title: 'Private match',
            owner: 'jere',
            players: 1,
            maxPlayers: 5,
            members: ['jere'],
            discordUrl: 'https://discord.gg.attacker.example/invite/fake',
          },
        ]}
        onPostInvite={onPostInvite}
      />,
    );

    fireEvent.click(screen.getByRole('group', { name: 'Avaa aulan tiedot: Private match' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('link', { name: 'Discord' })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Postaa kutsu kanavalle' }));
    expect(onPostInvite).toHaveBeenCalledWith(
      expect.objectContaining({ discordUrl: '' }),
    );
  });

  it('opens a lobby view with member details and posts the selected invite', () => {
    const onPostInvite = vi.fn();
    const match = {
      id: 'lobby-1',
      game: 'Valorant',
      title: 'Ranked team',
      note: 'Gold+',
      owner: 'jere',
      players: 2,
      maxPlayers: 5,
      members: ['jere', 'samu'],
      discordUrl: 'https://discord.gg/abc123',
      voiceLabel: 'Lobby 2',
    };
    render(
      <MatchPoolPanel
        matches={[match]}
        currentNick="samu"
        onPostInvite={onPostInvite}
      />,
    );

    const card = screen.getByRole('group', { name: 'Avaa aulan tiedot: Ranked team' });
    expect(card).toHaveClass('cursor-pointer');
    fireEvent.keyDown(card, { key: 'Enter' });
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Valorant');
    expect(dialog).toHaveTextContent('Ranked team');
    expect(dialog).toHaveTextContent('Gold+');
    expect(dialog).toHaveTextContent('jere');
    expect(dialog).toHaveTextContent('2/5');
    expect(dialog).toHaveTextContent('samu (sinä)');
    expect(dialog).toHaveTextContent('Lobby 2');
    expect(within(dialog).getByRole('link', { name: 'Discord' })).toHaveAttribute(
      'href',
      match.discordUrl,
    );
    expect(within(dialog).getByTitle('Kopioi Discord-linkki')).toBeInTheDocument();
    expect(dialog).toHaveClass(
      'max-h-[min(92dvh,48rem)]',
      'overflow-y-auto',
      'overscroll-contain',
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'Postaa kutsu kanavalle' }));
    expect(onPostInvite).toHaveBeenCalledWith(match);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps card action buttons from opening the lobby view', () => {
    const onJoinMatch = vi.fn();
    const onLeaveMatch = vi.fn();
    const onDeleteMatch = vi.fn();
    render(
      <MatchPoolPanel
        matches={[
          {
            id: 'joinable',
            game: 'CS2',
            title: 'Joinable match',
            owner: 'jere',
            players: 1,
            maxPlayers: 5,
            members: ['jere'],
            discordUrl: 'https://discord.gg/abc123',
          },
          {
            id: 'owned',
            game: 'LoL',
            title: 'My match',
            owner: 'samu',
            players: 1,
            maxPlayers: 5,
            members: ['samu'],
          },
        ]}
        currentNick="samu"
        onJoinMatch={onJoinMatch}
        onLeaveMatch={onLeaveMatch}
        onDeleteMatch={onDeleteMatch}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Liity' }));
    expect(onJoinMatch).toHaveBeenCalledWith('joinable');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Discord' }));
    fireEvent.click(screen.getByTitle('Kopioi Discord-linkki'));
    fireEvent.click(screen.getByRole('button', { name: 'Poistu' }));
    fireEvent.click(screen.getByTitle('Poista matsi'));

    expect(onLeaveMatch).toHaveBeenCalledWith('owned');
    expect(onDeleteMatch).toHaveBeenCalledWith('owned');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
