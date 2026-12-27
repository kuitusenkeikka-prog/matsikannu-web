import { fireEvent, render, screen } from '@testing-library/react';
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
      screen.getByPlaceholderText('Puhekanava / aula (valinnainen, esim. Lobby 2)'),
      { target: { value: '  Lobby 2  ' } },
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
    fireEvent.change(
      screen.getByPlaceholderText('Puhekanava / aula (valinnainen, esim. Lobby 2)'),
      { target: { value: 'x'.repeat(41) } },
    );
    fireEvent.submit(screen.getByRole('button', { name: 'Luo' }).closest('form')!);

    expect(onCreateMatch).not.toHaveBeenCalled();
    expect(screen.getByText(/enintään 40 merkkiä/)).toBeInTheDocument();
  });
});
