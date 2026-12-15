import { Button, Menu, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { IconKey, IconLogout, IconUser } from '@tabler/icons-react';

type UserMenuProps = {
  name: string;
  onChangePassword: () => void;
  onLogout: () => void;
};

/** Header menu of the logged-in user: change password and log out. */
export const UserMenu = ({ name, onChangePassword, onLogout }: UserMenuProps) => {
  const { t } = useTranslation();

  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <Button variant="subtle" leftSection={<IconUser size={18} />} maw={{ base: 160, sm: 280 }}>
          <Text span truncate fz="inherit" fw="inherit">
            {name}
          </Text>
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconKey size={16} />} onClick={onChangePassword}>
          {t('shell.changePassword')}
        </Menu.Item>
        <Menu.Item leftSection={<IconLogout size={16} />} onClick={onLogout}>
          {t('shell.logout')}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};
