import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import App from '@/App.jsx';

describe('Matsikannun esittely', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('renders the separate landing page without mounting the IRC workspace', () => {
    window.history.replaceState({}, '', '/esittely');
    render(<App />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName(
      'Sovitaan peli. Löydetään porukka.',
    );
    expect(screen.getByText('Avoimet matsit')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Viesti kanavalle/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Avaa Matsikannu' })).toHaveAttribute('href', '/');
    expect(screen.getAllByRole('link', { name: 'Takaisin sovellukseen' })).toHaveLength(2);
  });

  it('shows responsive feature cards and in-page navigation', () => {
    window.history.replaceState({}, '', '/esittely');
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Vähemmän etsimistä, enemmän pelaamista.' }))
      .toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Juttele kanavilla' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Löydä peliseura' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Siirry ääneen' })).toBeInTheDocument();

    const navigation = screen.getByRole('navigation');
    expect(within(navigation).getByRole('link', { name: 'Ominaisuudet' })).toHaveAttribute(
      'href',
      '#ominaisuudet',
    );
    expect(within(navigation).getByRole('link', { name: 'Näin aloitat' })).toHaveAttribute(
      'href',
      '#aloita',
    );
  });
});
