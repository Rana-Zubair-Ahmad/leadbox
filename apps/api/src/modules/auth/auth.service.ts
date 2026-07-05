import {
  ConflictException,
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  AuthResponse,
  AuthUser,
  DEFAULT_PIPELINE_STAGES,
  JwtPayload,
  LeadSource,
  SubscriptionStatus,
  UserStatus,
} from "@leadbox/shared";
import { Organization, OrganizationDocument } from "../../database/schemas/organization.schema";
import { User, UserDocument } from "../../database/schemas/user.schema";
import { Pipeline } from "../../database/schemas/pipeline.schema";
import { Stage } from "../../database/schemas/stage.schema";
import { Settings } from "../../database/schemas/settings.schema";
import { Subscription } from "../../database/schemas/subscription.schema";
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
  AcceptInviteDto,
} from "./dto/auth.dto";
import { PasswordService } from "./services/password.service";
import { TokenService } from "./services/token.service";
import { EmailService } from "./services/email.service";
import { RolesService } from "../rbac/services/roles.service";
import { PermissionsService } from "../rbac/services/permissions.service";

/** Slugify organization names for unique URL-safe identifiers. */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Organization.name) private readonly orgModel: Model<Organization>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Pipeline.name) private readonly pipelineModel: Model<Pipeline>,
    @InjectModel(Stage.name) private readonly stageModel: Model<Stage>,
    @InjectModel(Settings.name) private readonly settingsModel: Model<Settings>,
    @InjectModel(Subscription.name) private readonly subscriptionModel: Model<Subscription>,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly emailService: EmailService,
    private readonly rolesService: RolesService,
    private readonly permissionsService: PermissionsService,
  ) {}

  async register(dto: RegisterDto): Promise<{ response: AuthResponse; refreshToken: string }> {
    const email = dto.email.toLowerCase().trim();
    const slug = await this.generateUniqueSlug(dto.organizationName);

    const existingOrg = await this.orgModel.findOne({ slug });
    if (existingOrg) {
      throw new ConflictException("Organization name is already taken");
    }

    const org = await this.orgModel.create({
      name: dto.organizationName.trim(),
      slug,
      email,
      timezone: "UTC",
      locale: "en",
    });

    const role = await this.rolesService.seedDefaultRoles(org._id.toString());

    const pipeline = await this.pipelineModel.create({
      organizationId: org._id,
      name: "Sales Pipeline",
      isDefault: true,
      order: 0,
    });

    const stages = await this.stageModel.insertMany(
      DEFAULT_PIPELINE_STAGES.map((stage) => ({
        organizationId: org._id,
        pipelineId: pipeline._id,
        ...stage,
      })),
    );

    const newStage = stages.find((stage) => stage.name === "New")!;

    await this.settingsModel.create({
      organizationId: org._id,
      leadDefaults: {
        pipelineId: pipeline._id,
        stageId: newStage._id,
        source: LeadSource.MANUAL,
      },
    });

    await this.subscriptionModel.create({
      organizationId: org._id,
      planId: "trial",
      planName: "Free Trial",
      status: SubscriptionStatus.TRIALING,
      seats: 5,
      trialEndsAt: new Date(Date.now() + 14 * 86400000),
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 14 * 86400000),
    });

    const passwordHash = await this.passwordService.hash(dto.password);
    const user = await this.userModel.create({
      organizationId: org._id,
      email,
      passwordHash,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      roleId: role._id,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: null,
    });

    await this.settingsModel.updateOne(
      { organizationId: org._id },
      { $set: { "leadDefaults.assignTo": user._id } },
    );

    const verifyToken = await this.tokenService.createEmailVerificationToken(
      user._id.toString(),
      email,
    );
    this.emailService.sendVerificationEmail(
      email,
      `${process.env.WEB_URL ?? "http://localhost:3000"}/verify-email?token=${verifyToken}`,
    );

    return this.buildAuthResponse(user, org, refreshSessionFrom(user, org));
  }

  async login(dto: LoginDto): Promise<{ response: AuthResponse; refreshToken: string }> {
    const email = dto.email.toLowerCase().trim();
    const query: Record<string, unknown> = { email };
    if (dto.organizationSlug) {
      const org = await this.orgModel.findOne({ slug: dto.organizationSlug.toLowerCase() });
      if (!org) throw new UnauthorizedException("Invalid email or password");
      query.organizationId = org._id;
    }

    const users = await this.userModel.find(query).select("+passwordHash").exec();

    if (users.length === 0) {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (users.length > 1 && !dto.organizationSlug) {
      throw new ConflictException(
        "Multiple accounts found for this email. Please provide organizationSlug.",
      );
    }

    const user = users[0];
    if (!user.passwordHash) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const valid = await this.passwordService.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException("Account is not active");
    }

    user.lastLoginAt = new Date();
    await user.save();

    const org = await this.orgModel.findById(user.organizationId);
    if (!org) throw new NotFoundException("Organization not found");

    return this.buildAuthResponse(user, org, refreshSessionFrom(user, org));
  }

  async refresh(refreshToken: string): Promise<{ response: AuthResponse; refreshToken: string }> {
    const session = await this.tokenService.validateRefreshToken(refreshToken);
    if (!session) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    await this.tokenService.revokeRefreshToken(refreshToken);

    const user = await this.userModel.findById(session.userId);
    const org = await this.orgModel.findById(session.organizationId);

    if (!user || !org || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    return this.buildAuthResponse(user, org, refreshSessionFrom(user, org));
  }

  async logout(refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.tokenService.revokeRefreshToken(refreshToken);
    }
  }

  async getProfile(userId: string): Promise<AuthUser> {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException("User not found");

    const org = await this.orgModel.findById(user.organizationId);
    if (!org) throw new NotFoundException("Organization not found");

    const role = await this.permissionsService.resolveRole(
      user.roleId.toString(),
      user.organizationId.toString(),
    );

    return toAuthUser(user, org, role);
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.userModel.findOne({ email });

    if (user) {
      const token = await this.tokenService.createPasswordResetToken(user._id.toString(), email);
      this.emailService.sendPasswordResetEmail(
        email,
        `${process.env.WEB_URL ?? "http://localhost:3000"}/reset-password?token=${token}`,
      );
    }

    return {
      message: "If an account exists for this email, a password reset link has been sent.",
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const session = await this.tokenService.validatePasswordResetToken(dto.token);
    if (!session) {
      throw new UnauthorizedException("Invalid or expired reset token");
    }

    const user = await this.userModel.findById(session.userId);
    if (!user) {
      throw new NotFoundException("User not found");
    }

    user.passwordHash = await this.passwordService.hash(dto.password);
    await user.save();
    await this.tokenService.revokePasswordResetToken(dto.token);

    return { message: "Password updated successfully" };
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ message: string }> {
    const session = await this.tokenService.validateEmailVerificationToken(dto.token);
    if (!session) {
      throw new UnauthorizedException("Invalid or expired verification token");
    }

    const user = await this.userModel.findById(session.userId);
    if (!user) {
      throw new NotFoundException("User not found");
    }

    user.emailVerifiedAt = new Date();
    await user.save();
    await this.tokenService.revokeEmailVerificationToken(dto.token);

    return { message: "Email verified successfully" };
  }

  async acceptInvite(dto: AcceptInviteDto): Promise<{ message: string }> {
    const session = await this.tokenService.validateInvitationToken(dto.token);
    if (!session) {
      throw new UnauthorizedException("Invalid or expired invitation token");
    }

    const user = await this.userModel.findById(session.userId).select("+passwordHash");
    if (!user || user.organizationId.toString() !== session.organizationId) {
      throw new NotFoundException("User not found");
    }

    if (user.status !== UserStatus.INVITED) {
      throw new BadRequestException("This invitation has already been accepted");
    }

    user.passwordHash = await this.passwordService.hash(dto.password);
    user.status = UserStatus.ACTIVE;
    user.emailVerifiedAt = new Date();
    await user.save();
    await this.tokenService.revokeInvitationToken(dto.token);

    return { message: "Account activated successfully. You can now sign in." };
  }

  private async buildAuthResponse(
    user: UserDocument,
    org: OrganizationDocument,
    session: { userId: string; organizationId: string; email: string },
  ): Promise<{ response: AuthResponse; refreshToken: string }> {
    const payload: JwtPayload = {
      sub: user._id.toString(),
      email: user.email,
      organizationId: org._id.toString(),
      roleId: user.roleId.toString(),
    };

    const tokens = this.tokenService.createAccessToken(payload);
    const refreshToken = await this.tokenService.createRefreshToken(session);

    const role = await this.permissionsService.resolveRole(
      user.roleId.toString(),
      org._id.toString(),
    );

    return {
      response: {
        user: toAuthUser(user, org, role),
        tokens,
      },
      refreshToken,
    };
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base = slugify(name) || "organization";
    let slug = base;
    let counter = 1;

    while (await this.orgModel.exists({ slug })) {
      slug = `${base}-${counter++}`;
    }

    return slug;
  }
}

function toAuthUser(
  user: UserDocument,
  org: OrganizationDocument,
  role: { slug: string; name: string; permissionKeys: AuthUser["permissions"] },
): AuthUser {
  return {
    id: user._id.toString(),
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    organizationId: org._id.toString(),
    organizationName: org.name,
    organizationSlug: org.slug,
    roleId: user.roleId.toString(),
    roleSlug: role.slug,
    roleName: role.name,
    permissions: role.permissionKeys,
    status: user.status,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}

function refreshSessionFrom(user: UserDocument, org: OrganizationDocument) {
  return {
    userId: user._id.toString(),
    organizationId: org._id.toString(),
    email: user.email,
  };
}
