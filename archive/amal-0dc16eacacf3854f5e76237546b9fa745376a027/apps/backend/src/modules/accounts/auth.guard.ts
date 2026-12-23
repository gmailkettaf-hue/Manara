import type { Context } from "hono";
import { ForbiddenError, ServiceUnavailableError, UnauthorizedError } from "@amal/errors";
import type { AuthContext, AuthGuard, Middleware } from "@amal/auth";
import type { Role } from "@amal/schemas";
import type { AppEnv } from "../../types";
import { verifyAccessToken } from "./services/crypto";

const ROLE_PERMISSIONS: Record<Role, readonly string[]> = {
  customer: ["accounts:read:self", "accounts:block", "accounts:unblock", "customers:profile:manage"],
  artisan: ["accounts:read:self", "accounts:block", "accounts:unblock", "artisans:profile:manage"],
  admin: ["accounts:read:self", "accounts:read:any", "accounts:block", "accounts:unblock", "catalog:manage", "admin:moderation:manage"],
  super_admin: ["*"],
};
function middleware(operation: (context: Context<AppEnv>, next: () => Promise<void>) => Promise<void>): Middleware { return operation as Middleware; }
export const accountsAuth: AuthGuard = {
  requireAuth() { return middleware(async (context, next) => {
    const authorization=context.req.header("Authorization"),token=authorization?.startsWith("Bearer ")?authorization.slice(7).trim():"";
    if(!token)throw new UnauthorizedError("Bearer access token is required");
    if(!context.env.JWT_SECRET||context.env.JWT_SECRET.length<32)throw new ServiceUnavailableError("JWT_SECRET is not configured");
    const auth=await verifyAccessToken(token,context.env.JWT_SECRET);if(!auth)throw new UnauthorizedError("Access token is invalid or expired");
    context.set("auth",auth);await next();
  });},
  requireRole(roles:string[]){return middleware(async(context,next)=>{const auth=context.get("auth") as AuthContext|undefined;if(!auth)throw new UnauthorizedError();if(!auth.roles.some(role=>roles.includes(role)))throw new ForbiddenError("Role is not allowed");await next();});},
  requirePermission(permission:string){return middleware(async(context,next)=>{const auth=context.get("auth") as AuthContext|undefined;if(!auth)throw new UnauthorizedError();const allowed=auth.roles.some(role=>ROLE_PERMISSIONS[role as Role]?.includes("*")||ROLE_PERMISSIONS[role as Role]?.includes(permission));if(!allowed)throw new ForbiddenError("Permission is not allowed");await next();});},
};
