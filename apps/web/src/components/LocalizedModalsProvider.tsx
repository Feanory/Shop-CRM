import { ModalsProvider } from '@mantine/modals';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Modals provider whose default button labels follow the interface language. */
export const LocalizedModalsProvider = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation();

  return (
    <ModalsProvider labels={{ confirm: t('confirm.confirm'), cancel: t('confirm.cancel') }}>{children}</ModalsProvider>
  );
};
