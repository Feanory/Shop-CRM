import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { AppNav } from './AppNav';

const items = [
  { id: 'pos', label: 'Каса', icon: null },
  { id: 'reports', label: 'Звіти', icon: null },
];

describe('AppNav', () => {
  it('marks the active page', () => {
    render(<AppNav items={items} activeId="reports" onChange={() => {}} />);

    expect(screen.getByText('Звіти').closest('[data-active]')).not.toBeNull();
    expect(screen.getByText('Каса').closest('[data-active]')).toBeNull();
  });

  it('reports the clicked page', async () => {
    const onChange = vi.fn();
    render(<AppNav items={items} activeId="pos" onChange={onChange} />);

    await userEvent.click(screen.getByText('Звіти'));

    expect(onChange).toHaveBeenCalledWith('reports');
  });
});
