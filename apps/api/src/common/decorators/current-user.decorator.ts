import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { RequestUser } from "@leadbox/shared";

/** Extract the authenticated request user (JWT + resolved permissions) from the request. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestUser => {
    const request = ctx.switchToHttp().getRequest<{ user: RequestUser }>();
    return request.user;
  },
);
