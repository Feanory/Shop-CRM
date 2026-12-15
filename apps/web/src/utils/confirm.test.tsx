import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { confirmAction } from './confirm';

const options = { title: 'Списати?', message: '2 шт. буде списано', confirmLabel: 'Списати', danger: true };

describe('confirmAction', () => {
  it('resolves true when confirmed', async () => {
    render(<div />);
    const result = confirmAction(options);

    expect(await screen.findByText('2 шт. буде списано')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));

    await expect(result).resolves.toBe(true);
  });

  it('resolves false when cancelled, with an English "Cancel" button', async () => {
    render(<div />);
    const result = confirmAction(options);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    await expect(result).resolves.toBe(false);
  });

  it('the cancel button is "Скасувати" in Ukrainian', async () => {
    render(<div />, { language: 'uk' });
    const result = confirmAction(options);

    await userEvent.click(await screen.findByRole('button', { name: 'Скасувати' }));

    await expect(result).resolves.toBe(false);
  });

  it('uses the confirmLabel the caller passes, not a default', async () => {
    render(<div />);
    void confirmAction(options);

    expect(await screen.findByRole('button', { name: 'Списати' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument();
  });
});
