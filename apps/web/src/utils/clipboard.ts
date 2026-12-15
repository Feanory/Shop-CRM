import { i18n } from '../i18n';

/** Writes text to the clipboard. Always rejects with a readable error, never throws synchronously. */
export const copyText = async (text: string): Promise<void> => {
  if (!navigator.clipboard) {
    throw new Error(i18n.t('clipboard.copyFailed'));
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    throw new Error(i18n.t('clipboard.copyFailed'));
  }
};
