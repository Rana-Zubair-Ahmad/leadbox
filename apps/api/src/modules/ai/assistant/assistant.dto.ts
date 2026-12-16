import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { AssistantChatMessage, AssistantChatPayload } from "@leadbox/shared";

export class AssistantMessageDto implements AssistantChatMessage {
  @ApiProperty({ enum: ["user", "assistant"] }) @IsIn(["user", "assistant"]) role!: "user" | "assistant";
  @ApiProperty() @IsString() @MaxLength(4000) content!: string;
}

export class AssistantChatDto implements AssistantChatPayload {
  @ApiProperty({ type: [AssistantMessageDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => AssistantMessageDto)
  messages!: AssistantMessageDto[];

  @ApiPropertyOptional({ example: "Asia/Karachi" }) @IsOptional() @IsString() @MaxLength(64) timeZone?: string;
}
