import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { DealBoard, PipelineBoard, PipelineSummary, StageSummary } from "@leadbox/shared";
import { DealSummaryDto } from "../../deals/dto/deal.dto";
import { LeadSummaryDto } from "../../leads/dto/lead.dto";

export class PipelineSummaryDto implements PipelineSummary {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional() description?: string;
  @ApiProperty() isDefault!: boolean;
  @ApiProperty() order!: number;
}

export class StageSummaryDto implements StageSummary {
  @ApiProperty() id!: string;
  @ApiProperty() pipelineId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() order!: number;
  @ApiProperty() probability!: number;
  @ApiPropertyOptional() color?: string;
}

export class PipelineBoardDto implements PipelineBoard {
  @ApiProperty({ type: PipelineSummaryDto }) pipeline!: PipelineSummaryDto;
  @ApiProperty({
    type: "array",
    items: {
      type: "object",
      properties: {
        id: { type: "string" },
        pipelineId: { type: "string" },
        name: { type: "string" },
        order: { type: "number" },
        probability: { type: "number" },
        color: { type: "string" },
        leads: { type: "array", items: { $ref: "#/components/schemas/LeadSummaryDto" } },
      },
    },
  })
  stages!: Array<StageSummaryDto & { leads: LeadSummaryDto[] }>;
}

export class DealBoardDto implements DealBoard {
  @ApiProperty({ type: PipelineSummaryDto }) pipeline!: PipelineSummaryDto;
  @ApiProperty({
    type: "array",
    items: {
      type: "object",
      properties: {
        id: { type: "string" },
        pipelineId: { type: "string" },
        name: { type: "string" },
        order: { type: "number" },
        probability: { type: "number" },
        color: { type: "string" },
        deals: { type: "array", items: { $ref: "#/components/schemas/DealSummaryDto" } },
      },
    },
  })
  stages!: Array<StageSummaryDto & { deals: DealSummaryDto[] }>;
}
