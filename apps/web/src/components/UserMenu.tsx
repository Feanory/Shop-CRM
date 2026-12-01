import { Button, Menu } from '@mantine/core';
import { IconKey, IconLogout, IconUser } from '@tabler/icons-react';

type UserMenuProps = {
  name: string;
  onChangePassword: () => void;
  onLogout: () => void;
};

/** Header menu of the logged-in user: change password and log out. */
export const UserMenu = ({ name, onChangePassword, onLogout }: UserMenuProps) => (
  <Menu position="bottom-end">
    <Menu.Target>
      <Button variant="subtle" leftSection={<IconUser size={18} />}>
        {name}
      </Button>
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Item leftSection={<IconKey size={16} />} onClick={onChangePassword}>
        Змінити пароль
      </Menu.Item>
      <Menu.Item leftSection={<IconLogout size={16} />} onClick={onLogout}>
        Вийти
      </Menu.Item>
    </Menu.Dropdown>
  </Menu>
);
