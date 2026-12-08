import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { IntentLabel, UpdateLeadIntentPayload } from "@leadbox/shared";

export class UpdateLeadIntentDto implements UpdateLeadIntentPayload {
  @ApiProperty({ enum: IntentLabel })
  @IsEnum(IntentLabel)
  label!: IntentLabel;

  @ApiPropertyOptional({ description: "Why the agent changed it" })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
