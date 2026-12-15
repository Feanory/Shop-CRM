import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { render as testingLibraryRender } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Language } from '@crm/shared';
import { i18n } from '../i18n';
import { theme } from '../theme';

interface RenderOptions {
  language?: Language;
}

/**
 * Renders a component inside MantineProvider and ModalsProvider, like main.tsx does.
 * Use this instead of `render` from '@testing-library/react' in every component test.
 * The UI language is English unless `{ language: 'uk' }` is passed.
 */
export const render = (ui: ReactNode, { language = 'en' }: RenderOptions = {}) => {
  void i18n.changeLanguage(language);
  return testingLibraryRender(ui, {
    wrapper: ({ children }) => (
      <MantineProvider theme={theme} env="test">
        <ModalsProvider labels={{ confirm: 'Підтвердити', cancel: 'Скасувати' }}>{children}</ModalsProvider>
      </MantineProvider>
    ),
  });
};
