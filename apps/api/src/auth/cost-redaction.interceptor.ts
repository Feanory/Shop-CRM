import { Injectable } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { map } from 'rxjs';
import type { Observable } from 'rxjs';
import type { Principal } from './auth-principal.js';
import { redactCost } from './cost-redaction.js';

@Injectable()
export class CostRedactionInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{ principal?: Principal }>();
    const principal = request.principal;
    const isSeller = principal?.kind === 'user' && principal.user.role === 'SELLER';
    return next.handle().pipe(map((body: unknown) => (isSeller ? redactCost(body) : body)));
  }
}
