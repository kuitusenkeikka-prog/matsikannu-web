import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '@/App.jsx';

describe('Matsikannun esittely', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('renders the separate slide presentation without mounting the IRC workspace', () => {
    window.history.replaceState({}, '', '/esittely');
    render(<App />);

    expect(screen.getByText('Landing page / 08 diaa')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Hyppää\s*suoraan\s*peliin\./ })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Viesti kanavalle/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Avaa Matsikannu/ })).toHaveAttribute('href', '/');
  });

  it('navigates through feature and lobby slides with controls and keyboard', () => {
    window.history.replaceState({}, '', '/esittely');
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Siirry diaan 3: Ominaisuudet' }));
    expect(screen.getByRole('heading', { name: /Valitse peli/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Peli')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Näe, ketkä/ })).toBeInTheDocument();
    expect(screen.getByText('Jäsenet · 3/5')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Matsikannu / Esitys' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
