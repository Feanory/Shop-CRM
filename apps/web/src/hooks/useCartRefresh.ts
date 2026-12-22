import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getProduct } from '../api/products';
import type { CartLine } from '../types/cart';
import { applyRefresh as computeRefresh, isNotFound } from '../utils/cartRefresh';
import type { ProductRefresh } from '../utils/cartRefresh';
import { notifyWarning } from '../utils/notify';
import { useFormat } from './useFormat';

interface Options {
  restored: boolean;
  cart: CartLine[];
  applyRefresh: (update: (cart: CartLine[]) => CartLine[]) => void;
}

const fetchLine = async (line: CartLine): Promise<ProductRefresh> => {
  try {
    const product = await getProduct(line.product.id);
    if (product.isActive === false) {
      return { kind: 'missing' };
    }
    return { kind: 'ok', product };
  } catch (error) {
    if (isNotFound(error)) {
      return { kind: 'missing' };
    }
    return { kind: 'failed' };
  }
};

/** Once per mount, re-reads the products of a restored receipt and tells the user what changed. */
export const useCartRefresh = ({ restored, cart, applyRefresh }: Options) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const [refreshing, setRefreshing] = useState(restored);
  const latestCart = useRef(cart);

  useEffect(() => {
    latestCart.current = cart;
  }, [cart]);

  useEffect(() => {
    if (!restored) {
      return;
    }
    let cancelled = false;

    const run = async (): Promise<void> => {
      const fetchedFor = cart;
      const settled = await Promise.all(fetchedFor.map(fetchLine));
      if (cancelled) {
        return;
      }
      const results: Record<number, ProductRefresh> = {};
      fetchedFor.forEach((line, index) => {
        results[line.product.id] = settled[index];
      });

      // Notices cover only the lines still on the receipt, not the ones the seller removed meanwhile.
      const outcome = computeRefresh(latestCart.current, results);
      applyRefresh((current) => computeRefresh(current, results).cart);

      if (outcome.priceChanges.length > 0) {
        const items = outcome.priceChanges
          .map((change) =>
            t('pos.restore.priceChangedItem', {
              name: change.name,
              oldPrice: formatMoney(change.oldPrice),
              newPrice: formatMoney(change.newPrice),
            }),
          )
          .join('; ');
        notifyWarning(t('pos.restore.priceChanged', { items }));
      }
      if (outcome.removed.length > 0) {
        notifyWarning(t('pos.restore.noLongerSold', { names: outcome.removed.join(', ') }));
      }
      if (outcome.failed.length > 0) {
        notifyWarning(t('pos.restore.refreshFailed', { names: outcome.failed.join(', ') }));
      }
      setRefreshing(false);
    };

    run();

    return () => {
      cancelled = true;
    };
  }, []);

  return { refreshing };
};
