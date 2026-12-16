import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { ExtractLeadPayload } from "@leadbox/shared";

/** Upper bound on pasted text; long exports keep their first and latest messages. */
export const MAX_CHAT_CHARS = 40_000;

export class ExtractLeadDto implements ExtractLeadPayload {
  @ApiProperty({
    description: "Text pasted or exported from WhatsApp",
    example: "12/08/2026, 10:15 pm - Bilal: Is the 10 marla plot in DHA available? Budget 1.5 crore",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_CHAT_CHARS)
  chat!: string;

  @ApiPropertyOptional({ description: "Which participant is the customer (guessed when omitted)" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  customerName?: string;

  @ApiPropertyOptional({ description: "Save the lead and extraction (default true); false = preview" })
  @IsOptional()
  @IsBoolean()
  save?: boolean;
}
