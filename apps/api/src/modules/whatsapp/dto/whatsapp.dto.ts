import { IsMongoId, IsObject, IsOptional, IsString, MaxLength, MinLength, ValidateIf } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ConnectWhatsAppPayload,
  WhatsAppIntegrationSummary,
  WhatsAppConversationSummary,
  WhatsAppMessageSummary,
  SendWhatsAppMessagePayload,
  MessageDirection,
  MessageStatus,
} from "@leadbox/shared";

export class ConnectWhatsAppDto implements ConnectWhatsAppPayload {
  @ApiProperty() @IsString() @MinLength(3) accessToken!: string;
  @ApiProperty() @IsString() @MinLength(1) phoneNumberId!: string;
  @ApiProperty() @IsString() @MinLength(8) phoneNumber!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() businessAccountId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) displayName?: string;
}

export class WhatsAppIntegrationSummaryDto implements WhatsAppIntegrationSummary {
  @ApiProperty() connected!: boolean;
  @ApiProperty() isActive!: boolean;
  @ApiPropertyOptional() phoneNumber?: string;
  @ApiPropertyOptional() displayName?: string;
  @ApiPropertyOptional() phoneNumberId?: string;
  @ApiPropertyOptional() lastSyncAt?: string;
}

export class SendWhatsAppMessageDto implements SendWhatsAppMessagePayload {
  @ApiProperty() @IsMongoId() leadId!: string;
  @ApiPropertyOptional({ description: "Free-form text; only within 24 hours of the customer's last message" })
  @ValidateIf((dto: SendWhatsAppMessageDto) => !dto.templateId)
  @IsString() @MinLength(1) @MaxLength(4096) body?: string;
  @ApiPropertyOptional({ description: "Approved WhatsApp template to send instead of body" })
  @IsOptional() @IsMongoId() templateId?: string;
  @ApiPropertyOptional({ description: "Template variables, e.g. { name: 'Ahmed' }" })
  @IsOptional() @IsObject() variables?: Record<string, string>;
}

export class WhatsAppMessageSummaryDto implements WhatsAppMessageSummary {
  @ApiProperty() id!: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiProperty() direction!: MessageDirection;
  @ApiProperty() status!: MessageStatus;
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty() body!: string;
  @ApiPropertyOptional() type?: string;
  @ApiPropertyOptional() automatic?: boolean;
  @ApiPropertyOptional() errorCode?: number;
  @ApiPropertyOptional() errorMessage?: string;
  @ApiPropertyOptional() mediaUrl?: string;
  @ApiPropertyOptional() sentAt?: string;
  @ApiPropertyOptional() deliveredAt?: string;
  @ApiPropertyOptional() readAt?: string;
  @ApiProperty() createdAt!: string;
}

export class WhatsAppConversationSummaryDto implements WhatsAppConversationSummary {
  @ApiProperty() leadId!: string;
  @ApiProperty() leadName!: string;
  @ApiProperty() phone!: string;
  @ApiPropertyOptional() lastMessage?: string;
  @ApiPropertyOptional() lastMessageAt?: string;
  @ApiPropertyOptional() lastDirection?: MessageDirection;
  @ApiProperty() unreadCount!: number;
  @ApiPropertyOptional() windowExpiresAt?: string;
  @ApiPropertyOptional() details?: Array<{ label: string; value: string }>;
}

export class SimulateInboundDto {
  @ApiProperty() @IsString() @MinLength(8) from!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(4096) body!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) contactName?: string;
}
