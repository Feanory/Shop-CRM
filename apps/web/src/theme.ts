import '@fontsource-variable/onest';
import '@fontsource-variable/unbounded';
import {
  Badge,
  Button,
  createTheme,
  Input,
  InputWrapper,
  type MantineColorsTuple,
  Modal,
  NavLink,
  Paper,
  Table,
  Tabs,
} from '@mantine/core';

/** Deep berry: the store's colour. Shade 7 is the main one (buttons, active menu item). */
const berry: MantineColorsTuple = [
  '#fbf0f6',
  '#f2dde9',
  '#e4b8d0',
  '#d58fb5',
  '#c76c9e',
  '#b9548d',
  '#a1427a',
  '#86356a',
  '#6c2b57',
  '#521f42',
];

/** Muted green for money coming in and "in stock". */
const sage: MantineColorsTuple = [
  '#eef6f1',
  '#dbeae1',
  '#b6d4c2',
  '#8ebda1',
  '#6da886',
  '#579a74',
  '#4b8766',
  '#3e7055',
  '#335a45',
  '#264434',
];

const TEXT_FONT = "'Onest Variable', system-ui, sans-serif";
/** Wide display face: page titles and the till total only. */
export const DISPLAY_FONT = "'Unbounded Variable', 'Onest Variable', system-ui, sans-serif";

/** Cool grey page behind white panels, so the working areas stand out without shadows. */
export const PAGE_BACKGROUND = '#f4f5f7';

/** Compact tabs for small screens: no icons, so more labels fit and the next one shows at the edge. */
export const COMPACT_TABS = { tab: { paddingInline: 10, flexShrink: 0 }, tabSection: { display: 'none' } };

/** App-wide Mantine theme. Change colors, fonts and radius here. */
export const theme = createTheme({
  colors: { berry, sage },
  primaryColor: 'berry',
  primaryShade: 7,
  fontFamily: TEXT_FONT,
  defaultRadius: 'md',
  headings: {
    fontFamily: TEXT_FONT,
    fontWeight: '650',
    sizes: {
      h2: { fontSize: '1.625rem', lineHeight: '1.25' },
    },
  },
  components: {
    // Tables are the main working area: slightly bigger text than Mantine's default "sm",
    // and digits of equal width so prices and stock line up.
    Table: Table.extend({
      defaultProps: { fz: 'md', verticalSpacing: 'sm' },
      styles: { table: { fontVariantNumeric: 'tabular-nums' } },
    }),
    Badge: Badge.extend({
      defaultProps: { size: 'lg', variant: 'light' },
      styles: { root: { textTransform: 'none' } },
    }),
    Button: Button.extend({ styles: { label: { fontWeight: 600 } } }),
    Modal: Modal.extend({ defaultProps: { centered: true, radius: 'lg' } }),
    Paper: Paper.extend({ defaultProps: { radius: 'lg' } }),
    NavLink: NavLink.extend({ defaultProps: { variant: 'filled' }, styles: { root: { borderRadius: 8 } } }),
    // One row of tabs that scrolls sideways when they do not fit.
    Tabs: Tabs.extend({
      styles: {
        list: { flexWrap: 'nowrap', overflowX: 'auto', scrollbarWidth: 'none' },
        tab: { flexShrink: 0 },
      },
    }),
    // iPhones zoom the page into any field with text under 16px.
    Input: Input.extend({
      vars: (_theme, props) => ({ wrapper: props.size === 'lg' ? {} : { '--input-fz': '1rem' } }),
    }),
    // Hint text goes under the input, so inputs in a form row stay on one line
    // whether or not a field has a description.
    InputWrapper: InputWrapper.extend({
      defaultProps: { inputWrapperOrder: ['label', 'input', 'description', 'error'] },
    }),
  },
});
