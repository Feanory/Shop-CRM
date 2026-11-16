import { Badge, createTheme, InputWrapper, Modal, Table } from '@mantine/core';

/** App-wide Mantine theme. Change colors, fonts and radius here. */
export const theme = createTheme({
  primaryColor: 'grape',
  components: {
    // Tables are the main working area: slightly bigger text than Mantine's default "sm".
    Table: Table.extend({ defaultProps: { fz: 'md', verticalSpacing: 'sm' } }),
    Badge: Badge.extend({ defaultProps: { size: 'lg' } }),
    Modal: Modal.extend({ defaultProps: { centered: true, radius: 'md' } }),
    // Hint text goes under the input, so inputs in a form row stay on one line
    // whether or not a field has a description.
    InputWrapper: InputWrapper.extend({
      defaultProps: { inputWrapperOrder: ['label', 'input', 'description', 'error'] },
    }),
  },
});
