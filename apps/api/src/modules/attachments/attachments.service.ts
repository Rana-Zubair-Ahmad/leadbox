import {
  BadRequestException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { createReadStream, existsSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { join, extname } from "node:path";
import { randomUUID } from "node:crypto";
import { Model } from "mongoose";
import { Lead } from "../../database/schemas/lead.schema";

export interface AttachmentSummary {
  key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
}

@Injectable()
export class AttachmentsService {
  private readonly uploadRoot =
    process.env.UPLOAD_DIR ?? join(process.cwd(), "uploads");

  constructor(@InjectModel(Lead.name) private readonly leadModel: Model<Lead>) {
    if (!existsSync(this.uploadRoot)) {
      mkdirSync(this.uploadRoot, { recursive: true });
    }
  }

  async listForLead(organizationId: string, leadId: string): Promise<AttachmentSummary[]> {
    const lead = await this.findLead(organizationId, leadId);
    return (lead.attachments ?? []).map((a) => toSummary(a));
  }

  async uploadForLead(
    organizationId: string,
    leadId: string,
    userId: string,
    file: Express.Multer.File,
  ): Promise<AttachmentSummary> {
    if (!file) throw new BadRequestException("File is required");
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException("File must be under 10MB");
    }

    const lead = await this.findLead(organizationId, leadId);
    const key = `${organizationId}/${leadId}/${randomUUID()}${extname(file.originalname)}`;
    const fullPath = join(this.uploadRoot, key);
    mkdirSync(join(this.uploadRoot, organizationId, leadId), { recursive: true });
    writeFileSync(fullPath, file.buffer);

    const attachment = {
      key,
      filename: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      uploadedBy: userId,
      uploadedAt: new Date(),
    };

    lead.attachments = [...(lead.attachments ?? []), attachment];
    await lead.save();
    return toSummary(attachment);
  }

  async download(
    organizationId: string,
    leadId: string,
    encodedKey: string,
  ): Promise<{ file: StreamableFile; filename: string; mimeType: string }> {
    const key = decodeURIComponent(encodedKey);
    const lead = await this.findLead(organizationId, leadId);
    const attachment = (lead.attachments ?? []).find((a) => a.key === key);
    if (!attachment) throw new NotFoundException("Attachment not found");

    const expectedPrefix = `${organizationId}/${leadId}/`;
    if (!key.startsWith(expectedPrefix) || key.includes("..")) {
      throw new BadRequestException("Invalid attachment key");
    }

    const fullPath = join(this.uploadRoot, key);
    if (!existsSync(fullPath)) throw new NotFoundException("File missing on disk");

    return {
      file: new StreamableFile(createReadStream(fullPath)),
      filename: attachment.filename,
      mimeType: attachment.mimeType,
    };
  }

  async remove(organizationId: string, leadId: string, encodedKey: string): Promise<void> {
    const key = decodeURIComponent(encodedKey);
    const lead = await this.findLead(organizationId, leadId);
    const before = lead.attachments?.length ?? 0;
    lead.attachments = (lead.attachments ?? []).filter((a) => a.key !== key);
    if ((lead.attachments?.length ?? 0) === before) {
      throw new NotFoundException("Attachment not found");
    }
    await lead.save();

    const fullPath = join(this.uploadRoot, key);
    if (existsSync(fullPath) && key.startsWith(`${organizationId}/${leadId}/`)) {
      try {
        unlinkSync(fullPath);
      } catch {
        // best-effort disk cleanup
      }
    }
  }

  private async findLead(organizationId: string, leadId: string) {
    const lead = await this.leadModel.findOne({
      _id: leadId,
      organizationId,
      deletedAt: null,
    });
    if (!lead) throw new NotFoundException("Lead not found");
    return lead;
  }
}

function toSummary(a: {
  key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: Date;
}): AttachmentSummary {
  return {
    key: a.key,
    filename: a.filename,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    uploadedBy: a.uploadedBy?.toString?.() ?? String(a.uploadedBy),
    uploadedAt: a.uploadedAt instanceof Date ? a.uploadedAt.toISOString() : String(a.uploadedAt),
  };
}
