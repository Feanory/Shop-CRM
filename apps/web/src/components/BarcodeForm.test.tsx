import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { BarcodeForm } from './BarcodeForm';

describe('BarcodeForm', () => {
  it('sends the trimmed code on Enter and clears the input', async () => {
    const onScan = vi.fn();
    render(<BarcodeForm onScan={onScan} />);
    const input = screen.getByPlaceholderText(/barcode/i);

    await userEvent.type(input, ' 4820000000001 {Enter}');

    expect(onScan).toHaveBeenCalledWith('4820000000001');
    expect(input).toHaveValue('');
  });

  it('ignores an empty code', async () => {
    const onScan = vi.fn();
    render(<BarcodeForm onScan={onScan} />);

    await userEvent.type(screen.getByPlaceholderText(/barcode/i), '   {Enter}');

    expect(onScan).not.toHaveBeenCalled();
  });

  it('is focused on start, ready for the scanner', () => {
    render(<BarcodeForm onScan={() => {}} />);

    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
  });

  it('AC-3: shows the placeholder in English', () => {
    render(<BarcodeForm onScan={() => {}} />);

    expect(screen.getByPlaceholderText('Scan a barcode or type it in')).toBeInTheDocument();
  });

  it('AC-3: shows the placeholder in Ukrainian', () => {
    render(<BarcodeForm onScan={() => {}} />, { language: 'uk' });

    expect(screen.getByPlaceholderText('Скануйте штрихкод або введіть вручну')).toBeInTheDocument();
  });
});
