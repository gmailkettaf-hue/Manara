export interface AuthContext {
  userId: string;
  roles: string[];
}
export interface Middleware {
  (context: unknown, next: () => Promise<void>): Promise<void>;
}
export interface AuthGuard {
  requireAuth(): Middleware;
  requireRole(roles: string[]): Middleware;
  requirePermission(permission: string): Middleware;
}
let implementation: AuthGuard | null = null;
export function registerAuth(guard: AuthGuard): void {
  if (implementation && implementation !== guard) throw new Error("Auth implementation is already registered");
  implementation = guard;
}
export function getAuth(): AuthGuard {
  if (!implementation) throw new Error("Auth implementation not registered");
  return implementation;
}