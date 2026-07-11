import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import type { Request } from "express";
import { Observable } from "rxjs";
import type { AuthUser } from "../auth-user";
import { requestContext } from "../request-context";

/**
 * Seeds the async request context with the authenticated user so the Prisma
 * audit extension can attribute mutations. Runs after guards, so `req.user`
 * is populated for protected routes (undefined for public ones).
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    return requestContext.run({ user: req.user }, () => next.handle());
  }
}
