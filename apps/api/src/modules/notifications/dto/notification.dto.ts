import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { NotificationSummary } from "@leadbox/shared";

export class NotificationSummaryDto implements NotificationSummary {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiPropertyOptional() link?: string;
  @ApiProperty() isRead!: boolean;
  @ApiPropertyOptional() readAt?: string;
  @ApiProperty() createdAt!: string;
}
