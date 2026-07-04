import { ApiProperty } from "@nestjs/swagger";

export class HealthResponseDto {
  @ApiProperty({ enum: ["ok", "degraded", "error"] })
  status!: "ok" | "degraded" | "error";

  @ApiProperty({ enum: ["up", "down"] })
  db!: "up" | "down";

  @ApiProperty({ enum: ["up", "down"] })
  redis!: "up" | "down";

  @ApiProperty()
  timestamp!: string;

  @ApiProperty()
  version!: string;
}
