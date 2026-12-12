import { notifications } from '@mantine/notifications';
import { errorMessage } from './errorMessage';

/** Green pop-up in the corner, e.g. after a sale. */
export const notifySuccess = (message: string) => {
  notifications.show({ color: 'green', title: 'Готово', message });
};

/** Red pop-up with the error text from the API. */
export const notifyError = (error: unknown) => {
  notifications.show({ color: 'red', title: 'Помилка', message: errorMessage(error) });
};

/** Yellow pop-up for 15 s (long enough to read, short enough not to block buttons), e.g. when invoice totals do not match. */
export const notifyWarning = (message: string) => {
  notifications.show({ color: 'yellow', title: 'Увага', message, autoClose: 15_000 });
};
