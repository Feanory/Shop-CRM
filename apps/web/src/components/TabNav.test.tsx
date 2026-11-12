import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TabNav } from './TabNav';

const tabs = [
  { id: 'pos', label: 'Каса' },
  { id: 'reports', label: 'Звіти' },
];

describe('TabNav', () => {
  it('marks the active tab', () => {
    render(<TabNav tabs={tabs} activeTab="reports" onChange={() => {}} />);

    expect(screen.getByRole('button', { name: 'Звіти' })).toHaveClass('active');
    expect(screen.getByRole('button', { name: 'Каса' })).not.toHaveClass('active');
  });

  it('reports the clicked tab', async () => {
    const onChange = vi.fn();
    render(<TabNav tabs={tabs} activeTab="pos" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Звіти' }));

    expect(onChange).toHaveBeenCalledWith('reports');
  });
});
