import { notifications } from '@mantine/notifications';
import { i18n } from '../i18n';
import { errorMessage } from './errorMessage';

/** Green pop-up in the corner, e.g. after a sale. */
export const notifySuccess = (message: string) => {
  notifications.show({ color: 'green', title: i18n.t('notify.success'), message });
};

/** Red pop-up with the error text from the API. */
export const notifyError = (error: unknown) => {
  notifications.show({ color: 'red', title: i18n.t('notify.error'), message: errorMessage(error) });
};

/** Yellow pop-up for 15 s (long enough to read, short enough not to block buttons), e.g. when invoice totals do not match. */
export const notifyWarning = (message: string) => {
  notifications.show({ color: 'yellow', title: i18n.t('notify.warning'), message, autoClose: 15_000 });
};
