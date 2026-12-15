import type { Language, MovementType } from '@crm/shared';
import { parseSystemNote } from '@crm/shared/system-notes';
import { i18n } from '../i18n';

/**
 * A stock movement note in the given language. Notes the app wrote itself (stock correction, stocktake,
 * Torgsoft import, write-off reasons) are translated; what a person typed after a reason is appended as is.
 * Any other note is shown as stored, no note gives ''.
 */
export const systemNoteText = (note: string | null, type: MovementType, language: Language): string => {
  if (note === null) {
    return '';
  }
  const parsed = parseSystemNote(note, type);
  if (parsed === null) {
    return note;
  }
  const t = i18n.getFixedT(language);
  if (parsed.kind === 'stockCorrection') {
    return t('systemNotes.stockCorrection');
  }
  if (parsed.kind === 'torgsoftImport') {
    return t('systemNotes.torgsoftImport');
  }
  if (parsed.kind === 'stocktake') {
    return t('systemNotes.stocktake', { id: parsed.id });
  }
  const reason = t(`systemNotes.reasons.${parsed.reason}`);
  if (parsed.rest === null) {
    return reason;
  }
  return `${reason}: ${parsed.rest}`;
};
