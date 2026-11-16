import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { PeriodPicker } from './PeriodPicker';

describe('PeriodPicker', () => {
  it('reports the chosen preset', async () => {
    const onChange = vi.fn();
    render(<PeriodPicker value="today" onChange={onChange} />);

    await userEvent.click(screen.getByText('30 днів'));

    expect(onChange).toHaveBeenCalledWith('month');
  });
});
