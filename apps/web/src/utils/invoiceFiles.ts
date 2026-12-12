const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  pdf: 'application/pdf',
};

/** MIME type of an invoice file: File.type, or a guess by extension (phones often leave it empty). Null if unknown. */
export const getInvoiceMimeType = (file: File): string | null => {
  if (file.type) {
    return file.type;
  }
  const dot = file.name.lastIndexOf('.');
  if (dot === -1) {
    return null;
  }
  const extension = file.name.slice(dot + 1).toLowerCase();
  return MIME_BY_EXTENSION[extension] ?? null;
};
