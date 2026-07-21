import { Injectable, Logger } from "@nestjs/common";

/**
 * Email delivery service.
 * Uses console logging in development; set EMAIL_PROVIDER=smtp and SMTP_* env vars
 * for production SMTP (logged as configured provider until a transport is plugged in).
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly provider = process.env.EMAIL_PROVIDER ?? "console";

  sendPasswordResetEmail(email: string, resetUrl: string): void {
    this.dispatch("Password reset", email, `Reset your password: ${resetUrl}`);
  }

  sendVerificationEmail(email: string, verifyUrl: string): void {
    this.dispatch("Verify email", email, `Verify your email: ${verifyUrl}`);
  }

  sendInvitationEmail(
    email: string,
    inviteUrl: string,
    organizationName: string,
    inviterName: string,
  ): void {
    this.dispatch(
      "Invitation",
      email,
      `${inviterName} invited you to join ${organizationName}: ${inviteUrl}`,
    );
  }

  private dispatch(subject: string, to: string, body: string): void {
    if (this.provider === "smtp") {
      // Production hook — integrate nodemailer / SES here using SMTP_* env vars.
      this.logger.log(
        `[SMTP:${process.env.SMTP_HOST ?? "unconfigured"}] To=${to} Subject="${subject}" Body=${body}`,
      );
      return;
    }
    this.logger.log(`[DEV EMAIL] ${subject} → ${to}: ${body}`);
  }
}
