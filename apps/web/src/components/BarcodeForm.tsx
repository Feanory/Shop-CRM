import { useState, type FormEvent, type Ref } from 'react';

interface BarcodeFormProps {
  onScan: (barcode: string) => void;
  /** Lets the page put the cursor back here after a payment. */
  ref?: Ref<HTMLInputElement>;
}

/**
 * Barcode input. A USB scanner works like a keyboard:
 * it types the code into the focused input and presses Enter.
 */
export function BarcodeForm({ onScan, ref }: BarcodeFormProps) {
  const [barcode, setBarcode] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const code = barcode.trim();
    setBarcode('');
    if (code) {
      onScan(code);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        ref={ref}
        autoFocus
        placeholder="Скануйте штрихкод або введіть вручну"
        value={barcode}
        onChange={(event) => setBarcode(event.target.value)}
      />
    </form>
  );
}
