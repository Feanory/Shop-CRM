import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { averageReceipt, SalesSummary } from './SalesSummary';

const summary = { from: '', to: '', revenue: '1500.5', returns: '0.00', receipts: 12, topProducts: [] };

describe('SalesSummary', () => {
  it('shows revenue, receipt count, average receipt and markup as cards', () => {
    render(<SalesSummary summary={summary} averageMarkup="68.4%" />);

    expect(screen.getByLabelText('Revenue')).toHaveTextContent(/1,500\.50 UAH/);
    expect(screen.getByLabelText('Receipts')).toHaveTextContent('12');
    expect(screen.getByLabelText('Average receipt')).toHaveTextContent(/125\.04 UAH/);
    expect(screen.getByLabelText('Average markup')).toHaveTextContent('68.4%');
  });
});

describe('SalesSummary returns (T-14)', () => {
  it('AC-23: shows a Returns card with the returned sum', () => {
    render(
      <SalesSummary summary={{ ...summary, revenue: '150.00', returns: '150.00', receipts: 1 }} averageMarkup="—" />,
    );

    expect(screen.getByLabelText('Returns')).toHaveTextContent(/150\.00 UAH/);
  });

  it('AC-23: shows zero in the Returns card when nothing was returned', () => {
    render(<SalesSummary summary={summary} averageMarkup="—" />);

    expect(screen.getByLabelText('Returns')).toHaveTextContent(/0\.00 UAH/);
  });

  it('AC-23: average receipt is (revenue + returns) / receipts', () => {
    render(
      <SalesSummary summary={{ ...summary, revenue: '150.00', returns: '150.00', receipts: 1 }} averageMarkup="—" />,
    );

    expect(screen.getByLabelText('Average receipt')).toHaveTextContent(/300\.00 UAH/);
  });
});

describe('SalesSummary showCost (AC-15)', () => {
  it('AC-15: showCost={false} hides the average markup card and keeps the others', () => {
    render(<SalesSummary summary={summary} averageMarkup="68.4%" showCost={false} />);

    expect(screen.queryByLabelText('Average markup')).not.toBeInTheDocument();
    expect(screen.queryByText('68.4%')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Revenue')).toBeInTheDocument();
    expect(screen.getByLabelText('Returns')).toBeInTheDocument();
    expect(screen.getByLabelText('Receipts')).toBeInTheDocument();
    expect(screen.getByLabelText('Average receipt')).toBeInTheDocument();
  });

  it('AC-15: showCost={true} shows the average markup card', () => {
    render(<SalesSummary summary={summary} averageMarkup="68.4%" showCost />);

    expect(screen.getByLabelText('Average markup')).toHaveTextContent('68.4%');
  });
});

describe('SalesSummary in Ukrainian', () => {
  it('renders the cards in Ukrainian', () => {
    render(<SalesSummary summary={summary} averageMarkup="68,4 %" />, { language: 'uk' });

    expect(screen.getByLabelText('Виручка')).toHaveTextContent(/1\s500,50 грн/);
    expect(screen.getByLabelText('Повернення')).toHaveTextContent(/0,00 грн/);
    expect(screen.getByLabelText('Чеків')).toHaveTextContent('12');
    expect(screen.getByLabelText('Середній чек')).toHaveTextContent(/125,04 грн/);
    expect(screen.getByLabelText('Середня накрутка')).toHaveTextContent('68,4 %');
  });

  it('keeps the markup card hidden for sellers in Ukrainian too', () => {
    render(<SalesSummary summary={summary} averageMarkup="68,4 %" showCost={false} />, { language: 'uk' });

    expect(screen.queryByLabelText('Середня накрутка')).not.toBeInTheDocument();
    expect(screen.queryByText('68,4 %')).not.toBeInTheDocument();
  });
});

describe('averageReceipt', () => {
  it('adds returns back to revenue before dividing', () => {
    expect(averageReceipt({ ...summary, revenue: '150.00', returns: '150.00', receipts: 1 })).toBe(300);
  });

  it('is 0 without receipts', () => {
    expect(averageReceipt({ ...summary, revenue: '0', receipts: 0 })).toBe(0);
  });
});
