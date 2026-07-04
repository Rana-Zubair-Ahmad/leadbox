import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { JwtPayload } from "@leadbox/shared";

/** Extract the authenticated JWT payload from the request. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    const request = ctx.switchToHttp().getRequest<{ user: JwtPayload }>();
    return request.user;
  },
);
