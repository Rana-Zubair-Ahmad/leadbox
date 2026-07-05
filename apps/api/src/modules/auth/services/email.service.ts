import { Injectable, Logger } from "@nestjs/common";

/** Development email stub — logs messages instead of sending (M10 adds real delivery). */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  sendPasswordResetEmail(email: string, resetUrl: string): void {
    this.logger.log(`[DEV EMAIL] Password reset for ${email}: ${resetUrl}`);
  }

  sendVerificationEmail(email: string, verifyUrl: string): void {
    this.logger.log(`[DEV EMAIL] Verify email for ${email}: ${verifyUrl}`);
  }

  sendInvitationEmail(
    email: string,
    inviteUrl: string,
    organizationName: string,
    inviterName: string,
  ): void {
    this.logger.log(
      `[DEV EMAIL] Invitation for ${email} to join ${organizationName} from ${inviterName}: ${inviteUrl}`,
    );
  }
}
