import { useMediaQuery } from '@mantine/hooks';

/**
 * True on phones and upright tablets: below Mantine's `md` breakpoint (992px),
 * where the menu hides behind a burger and wide tables turn into lists.
 */
export const useIsCompact = (): boolean =>
  useMediaQuery('(max-width: 61.99em)', false, { getInitialValueInEffect: false }) ?? false;
