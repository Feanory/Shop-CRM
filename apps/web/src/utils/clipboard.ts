const COPY_ERROR = 'Не вдалося скопіювати список';

/** Writes text to the clipboard. Always rejects with a readable error, never throws synchronously. */
export const copyText = async (text: string): Promise<void> => {
  if (!navigator.clipboard) {
    throw new Error(COPY_ERROR);
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    throw new Error(COPY_ERROR);
  }
};
