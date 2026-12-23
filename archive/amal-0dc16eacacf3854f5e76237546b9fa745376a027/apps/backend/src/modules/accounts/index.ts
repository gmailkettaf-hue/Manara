import { BadRequestError, ConflictError, NotFoundError } from "@amal/errors";
import { AccountsRepository } from "./repositories/accounts.repository";

export { accountsAuth } from "./auth.guard";
export { registerAccountsRoutes } from "./accounts.routes";
export { AccountsService } from "./services/accounts.service";

export async function getAccountById(db: D1Database, userId: string) {
  return new AccountsRepository(db).getAccount(userId);
}

export async function hasUserBlock(
  db: D1Database,
  blockerUserId: string,
  blockedUserId: string,
): Promise<boolean> {
  return new AccountsRepository(db).hasUserBlock(blockerUserId, blockedUserId);
}

export async function blockUser(
  db: D1Database,
  blockerUserId: string,
  blockedUserId: string,
  reason?: string,
): Promise<void> {
  if (blockerUserId === blockedUserId) {
    throw new BadRequestError("You cannot block your own account");
  }
  const repository = new AccountsRepository(db);
  const [blocker, blocked] = await Promise.all([
    repository.getUserById(blockerUserId),
    repository.getUserById(blockedUserId),
  ]);
  if (!blocker || !blocked) throw new NotFoundError("Account not found");
  try {
    await repository.blockUser(blockerUserId, blockedUserId, reason);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE constraint failed: user_blocks/i.test(message)) {
      throw new ConflictError("This account is already blocked");
    }
    throw error;
  }
}

export async function unblockUser(
  db: D1Database,
  blockerUserId: string,
  blockedUserId: string,
): Promise<boolean> {
  return new AccountsRepository(db).unblockUser(blockerUserId, blockedUserId);
}

export async function runAccountsMaintenance(db: D1Database, now?: number): Promise<void> {
  return new AccountsRepository(db).runMaintenance(now);
}
