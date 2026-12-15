import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { PeriodPicker } from './PeriodPicker';

describe('PeriodPicker', () => {
  it('reports the chosen preset', async () => {
    const onChange = vi.fn();
    render(<PeriodPicker value="today" onChange={onChange} />);

    await userEvent.click(screen.getByText('30 days'));

    expect(onChange).toHaveBeenCalledWith('month');
  });

  it('has the English labels and group name', () => {
    render(<PeriodPicker value="week" onChange={vi.fn()} />);

    expect(screen.getByRole('radiogroup', { name: 'Period' })).toBeInTheDocument();
    for (const label of ['Today', '7 days', '30 days', 'This month', '90 days']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('renders in Ukrainian', () => {
    render(<PeriodPicker value="week" onChange={vi.fn()} />, { language: 'uk' });

    expect(screen.getByRole('radiogroup', { name: 'Період' })).toBeInTheDocument();
    for (const label of ['Сьогодні', '7 днів', '30 днів', 'Цей місяць', '90 днів']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });
});
