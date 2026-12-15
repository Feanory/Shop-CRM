import { TextInput } from '@mantine/core';
import { IconBarcode } from '@tabler/icons-react';
import { useState, type Ref, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';

interface BarcodeFormProps {
  onScan: (barcode: string) => void;
  /** Lets the page put the cursor back here after a payment. */
  ref?: Ref<HTMLInputElement>;
}

/**
 * Barcode input. A USB scanner works like a keyboard:
 * it types the code into the focused input and presses Enter.
 */
export const BarcodeForm = ({ onScan, ref }: BarcodeFormProps) => {
  const { t } = useTranslation();
  const [barcode, setBarcode] = useState('');

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = barcode.trim();
    setBarcode('');
    if (code) {
      onScan(code);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <TextInput
        ref={ref}
        autoFocus
        size="lg"
        leftSection={<IconBarcode />}
        placeholder={t('pos.scanPlaceholder')}
        value={barcode}
        onChange={(event) => setBarcode(event.currentTarget.value)}
      />
    </form>
  );
};
