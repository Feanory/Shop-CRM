import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { LanguageSwitch } from './LanguageSwitch';

describe('LanguageSwitch', () => {
  it('AC-1: shows EN and УКР with the current language selected', () => {
    render(<LanguageSwitch value="en" onChange={vi.fn()} />);

    expect(screen.getByRole('radio', { name: 'EN' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'УКР' })).not.toBeChecked();
  });

  it('AC-2: selects УКР when the value is uk', () => {
    render(<LanguageSwitch value="uk" onChange={vi.fn()} />);

    expect(screen.getByRole('radio', { name: 'УКР' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'EN' })).not.toBeChecked();
  });

  it('AC-2: clicking УКР calls onChange with uk', async () => {
    const onChange = vi.fn();
    render(<LanguageSwitch value="en" onChange={onChange} />);

    await userEvent.click(screen.getByText('УКР'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('uk');
  });

  it('AC-2: clicking EN calls onChange with en', async () => {
    const onChange = vi.fn();
    render(<LanguageSwitch value="uk" onChange={onChange} />);

    await userEvent.click(screen.getByText('EN'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('en');
  });

  it('does not call onChange when the selected option is clicked again', async () => {
    const onChange = vi.fn();
    render(<LanguageSwitch value="en" onChange={onChange} />);

    await userEvent.click(screen.getByText('EN'));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the same labels in both UI languages', () => {
    render(<LanguageSwitch value="en" onChange={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('EN')).toBeInTheDocument();
    expect(screen.getByText('УКР')).toBeInTheDocument();
  });
});
