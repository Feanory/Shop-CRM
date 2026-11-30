import { hashPassword } from '../auth/password.js';
import { normalizeLogin } from '../auth/user-input.js';
import type { PrismaClient } from '../generated/prisma/client.js';

const USAGE = 'Usage: npm run user:set-password -w api -- <login> <new-password> [--owner]';

/** Sets a user's password, enables the user and drops their sessions. Returns the process exit code. */
export const runSetPassword = async (
  prisma: PrismaClient,
  argv: string[],
  log: (message: string) => void,
): Promise<number> => {
  const makeOwner = argv.includes('--owner');
  const positionals = argv.filter((arg) => arg !== '--owner');
  if (positionals.length < 2) {
    log(USAGE);
    return 1;
  }
  const login = normalizeLogin(positionals[0]);
  const password = positionals[1];
  if (password.length < 8) {
    log('Password must be at least 8 characters');
    return 1;
  }

  const user = await prisma.user.findUnique({ where: { login } });
  if (user === null) {
    log(`User ${login} not found`);
    return 1;
  }

  const passwordHash = await hashPassword(password);
  let role: 'OWNER' | undefined;
  if (makeOwner) {
    role = 'OWNER';
  }
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash, isActive: true, role } });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  log(`Password set for ${login}`);
  return 0;
};
