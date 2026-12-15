import type { Language } from '@crm/shared';
import { kyivToday } from '../sales/kyiv-day.js';

const ANSWER_LANGUAGE = {
  uk: 'Відповідай українською мовою.',
  en: 'Відповідай англійською мовою (answer in English).',
};
const TAB_NAMES = {
  uk: '«Продажі» та «Склад»',
  en: '«Sales» та «Stock»',
};

/** Rules for the model; the date is the Kyiv day of `now`. The rules are Ukrainian, only the answer language and tab names change. */
export const buildSystemInstruction = (now: Date, language: Language): string => {
  const lines = [
    `Ти помічник власника невеликого магазину косметики. ${ANSWER_LANGUAGE[language]}`,
    'Відповідай звичайним текстом без Markdown: без зірочок, решіток, таблиць і блоків коду. Коротко, абзацами або рядками.',
    `Сьогодні ${kyivToday(now)} за київським часом. Дати для інструментів передавай у форматі YYYY-MM-DD.`,
    "Усі числа бери лише з результатів інструментів. Нічого не вигадуй і не рахуй з пам'яті; якщо даних немає, так і скажи.",
    'Кожен інструмент повертає total і rows. Якщо total більший за кількість отриманих рядків, скажи, що бачиш не все.',
    // Light models repeat this line word for word, so it has to read well as an answer.
    `Прибуток, націнка і собівартість тут недоступні. Їх можна подивитися у вкладках ${TAB_NAMES[language]}.`,
    'Про недоступні дані згадуй, лише коли про них питають.',
  ];
  return lines.join('\n');
};
