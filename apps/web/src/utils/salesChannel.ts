import type { Language, SalesChannel } from '@crm/shared';
import { i18n } from '../i18n';

/** Name of the sales channel, in the given language; null is "Not specified". */
export const salesChannelLabel = (channel: SalesChannel | null, language: Language): string =>
  i18n.getFixedT(language)(`salesChannel.${channel ?? 'none'}`);
