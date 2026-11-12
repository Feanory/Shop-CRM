import type { PaymentMethod } from '@crm/shared';
import { formatMoney } from '../utils/money';

interface CheckoutBarProps {
  phone: string;
  onPhoneChange: (phone: string) => void;
  total: number;
  /** True while the cart is empty or a payment is in progress. */
  disabled: boolean;
  onPay: (method: PaymentMethod) => void;
}

/** Customer phone, cart total and the payment buttons. */
export function CheckoutBar({ phone, onPhoneChange, total, disabled, onPay }: CheckoutBarProps) {
  return (
    <div className="pos-footer">
      <input
        placeholder="Телефон клієнта (необов'язково)"
        value={phone}
        onChange={(event) => onPhoneChange(event.target.value)}
      />
      <strong className="total">Разом: {formatMoney(total)}</strong>
      <button disabled={disabled} onClick={() => onPay('CASH')}>
        Готівка
      </button>
      <button disabled={disabled} onClick={() => onPay('CARD')}>
        Картка
      </button>
    </div>
  );
}
