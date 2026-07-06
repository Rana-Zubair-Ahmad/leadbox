import { IsMongoId, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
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
  @ApiProperty() @IsString() @MinLength(10) accessToken!: string;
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
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(4096) body!: string;
}

export class WhatsAppMessageSummaryDto implements WhatsAppMessageSummary {
  @ApiProperty() id!: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiProperty() direction!: MessageDirection;
  @ApiProperty() status!: MessageStatus;
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty() body!: string;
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
}

export class SimulateInboundDto {
  @ApiProperty() @IsString() @MinLength(8) from!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(4096) body!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) contactName?: string;
}
