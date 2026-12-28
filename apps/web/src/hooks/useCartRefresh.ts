import type { SalesChannel } from '@crm/shared';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getChannelSurcharge } from '../api/channelSurcharge';
import { getProduct } from '../api/products';
import type { CartLine } from '../types/cart';
import { applyRefresh as computeRefresh, isNotFound } from '../utils/cartRefresh';
import type { ProductRefresh } from '../utils/cartRefresh';
import { surchargeOf } from '../utils/channelPrice';
import { notifyWarning } from '../utils/notify';
import { useFormat } from './useFormat';

interface Options {
  restored: boolean;
  cart: CartLine[];
  channel: SalesChannel;
  surchargePercent: number | null;
  applyRefresh: (update: (cart: CartLine[]) => CartLine[]) => void;
  setSurchargePercent: (percent: number) => void;
}

/** Whether the current Horoshop surcharge is known. */
export type SurchargeStatus = 'loading' | 'ready' | 'failed';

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

const fetchSurcharge = async (): Promise<number | null> => {
  try {
    return Number((await getChannelSurcharge()).percent);
  } catch {
    return null;
  }
};

/**
 * Keeps the prices of the receipt current: loads the surcharge percent when the till opens, re-reads the products
 * of a restored receipt, and tells the user what changed. `refresh` does the same on demand.
 */
export const useCartRefresh = (options: Options) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const [refreshing, setRefreshing] = useState(options.restored);
  const [surchargeStatus, setSurchargeStatus] = useState<SurchargeStatus>('loading');
  const latest = useRef(options);
  /** False after the till is closed: from then on nothing here may touch the receipt. */
  const mounted = useRef(true);
  /** Number of the latest run; an older run must not touch the receipt. */
  const latestRun = useRef(0);

  useEffect(() => {
    latest.current = options;
  });

  const refreshPrices = async (lines: CartLine[]): Promise<void> => {
    latestRun.current += 1;
    const run = latestRun.current;
    const [percent, settled] = await Promise.all([fetchSurcharge(), Promise.all(lines.map(fetchLine))]);
    if (!mounted.current || run !== latestRun.current) {
      return;
    }
    const results: Record<number, ProductRefresh> = {};
    lines.forEach((line, index) => {
      results[line.product.id] = settled[index];
    });

    // Notices cover only the lines still on the receipt, not the ones the seller removed meanwhile.
    const { cart, channel, surchargePercent, applyRefresh, setSurchargePercent } = latest.current;
    const newPercent = percent ?? surchargePercent;
    const surcharge = {
      before: surchargeOf(channel, surchargePercent ?? newPercent),
      after: surchargeOf(channel, newPercent),
    };
    const outcome = computeRefresh(cart, results, surcharge);
    applyRefresh((current) => computeRefresh(current, results, surcharge).cart);
    if (percent === null) {
      setSurchargeStatus('failed');
    } else {
      setSurchargePercent(percent);
      setSurchargeStatus('ready');
    }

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

  useEffect(() => {
    mounted.current = true;
    refreshPrices(options.restored ? options.cart : []);
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Re-reads the percent and every product of the receipt, e.g. after the API refused outdated prices. */
  const refresh = (): Promise<void> => {
    setRefreshing(true);
    return refreshPrices(latest.current.cart);
  };

  return { refreshing, surchargeStatus, refresh };
};
