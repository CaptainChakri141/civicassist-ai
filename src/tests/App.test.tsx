import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../App';
import i18n from '../lib/i18n';

describe('CivicAssist AI V2.0 Minimal 3-Service UI & Navigation', () => {
  beforeEach(async () => {
    localStorage.clear();
    window.location.hash = '#/';
    await i18n.changeLanguage('te');
  });

  it('renders Telugu homepage with ONLY 3 primary service cards', async () => {
    render(<App />);
    expect(await screen.findByText('నమస్కారం! మీకు ఏ సహాయం కావాలి?')).toBeInTheDocument();

    const primarySection = screen
      .getByRole('heading', { name: 'ప్రధాన సేవలు' })
      .closest('section')!;
    const cards = within(primarySection).getAllByRole('button');
    expect(cards).toHaveLength(3);

    expect(within(primarySection).getByRole('heading', { name: 'ప్రభుత్వ & సంక్షేమ పథకాలు' })).toBeInTheDocument();
    expect(within(primarySection).getByRole('heading', { name: 'విద్యా సహాయం' })).toBeInTheDocument();
    expect(within(primarySection).getByRole('heading', { name: 'స్థానిక భాషా AI సహాయకుడు' })).toBeInTheDocument();
  });

  it('switches across Telugu, English, and Hindi via the language dropdown', async () => {
    render(<App />);
    const langSelect = screen.getByLabelText('భాష');

    fireEvent.change(langSelect, { target: { value: 'en' } });
    await waitFor(() => {
      expect(screen.getByText('Welcome to CivicAssist AI')).toBeInTheDocument();
    });

    fireEvent.change(langSelect, { target: { value: 'hi' } });
    await waitFor(() => {
      expect(screen.getByText('सिविकअसिस्ट AI में आपका स्वागत है')).toBeInTheDocument();
    });
  });

  it('navigates cleanly to Welfare Schemes, Education, and AI Assistant', async () => {
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    const bottomNav = screen.getByRole('navigation', { name: 'Bottom Navigation' });
    expect(within(bottomNav).getAllByRole('link')).toHaveLength(5);

    fireEvent.click(within(primaryNav).getByRole('link', { name: 'ప్రభుత్వ పథకాలు' }));
    expect(await screen.findByText('పి.ఎం. కిసాన్ సమ్మాన్ నిధి', {}, { timeout: 5000 })).toBeInTheDocument();

    fireEvent.click(within(primaryNav).getByRole('link', { name: 'విద్యా సహాయం' }));
    expect(
      await screen.findByText(
        'ఆంధ్రప్రదేశ్ పోస్ట్-మెట్రిక్ స్కాలర్‌షిప్ – RTF (ట్యూషన్ ఫీజు రీయింబర్స్‌మెంట్)',
        {},
        { timeout: 5000 }
      )
    ).toBeInTheDocument();

    fireEvent.click(within(primaryNav).getByRole('link', { name: 'AI సహాయకుడు' }));
    expect(
      await screen.findByText('ప్రభుత్వ పత్రం అప్‌లోడ్ చేయండి (PDF / JPG / PNG)', {}, { timeout: 5000 })
    ).toBeInTheDocument();
  });
});
