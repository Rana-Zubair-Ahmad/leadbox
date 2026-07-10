import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model } from "mongoose";
import {
  ActivityType,
  TaskListResponse,
  TaskMetrics,
  TaskStatus,
  TaskSummary,
} from "@leadbox/shared";
import { Task, TaskDocument } from "../../database/schemas/task.schema";
import { User } from "../../database/schemas/user.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import { CreateTaskDto, TaskListQueryDto, UpdateTaskDto } from "./dto/task.dto";
import { TaskActivityService } from "./services/task-activity.service";

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(Task.name) private readonly taskModel: Model<Task>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly taskActivity: TaskActivityService,
  ) {}

  async list(organizationId: string, query: TaskListQueryDto): Promise<TaskListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const filter: FilterQuery<Task> = { organizationId, deletedAt: null };

    if (query.status) filter.status = query.status;
    if (query.assignedTo) filter.assignedTo = query.assignedTo;
    if (query.leadId) filter.leadId = query.leadId;
    if (query.search?.trim()) {
      filter.title = { $regex: query.search.trim(), $options: "i" };
    }
    if (query.overdue === "true") {
      const now = new Date();
      filter.status = { $ne: TaskStatus.COMPLETED };
      filter.dueAt = { $lt: now, $ne: null };
    }
    if (query.open === "true") {
      filter.status = { $ne: TaskStatus.COMPLETED };
    }

    const [items, total] = await Promise.all([
      this.taskModel
        .find(filter)
        .sort({ dueAt: 1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<TaskDocument[]>(),
      this.taskModel.countDocuments(filter),
    ]);

    return {
      items: await this.enrichTasks(organizationId, items),
      total,
      page,
      limit,
    };
  }

  async getMetrics(organizationId: string, userId?: string): Promise<TaskMetrics> {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(startOfDay);
    endOfDay.setDate(endOfDay.getDate() + 1);
    const weekStart = new Date(startOfDay);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());

    const baseFilter: FilterQuery<Task> = { organizationId, deletedAt: null };
    if (userId) baseFilter.assignedTo = userId;

    const [openTasks, overdueTasks, dueToday, completedThisWeek] = await Promise.all([
      this.taskModel.countDocuments({ ...baseFilter, status: { $ne: TaskStatus.COMPLETED } }),
      this.taskModel.countDocuments({
        ...baseFilter,
        status: { $ne: TaskStatus.COMPLETED },
        dueAt: { $lt: now, $ne: null },
      }),
      this.taskModel.countDocuments({
        ...baseFilter,
        status: { $ne: TaskStatus.COMPLETED },
        dueAt: { $gte: startOfDay, $lt: endOfDay },
      }),
      this.taskModel.countDocuments({
        ...baseFilter,
        status: TaskStatus.COMPLETED,
        completedAt: { $gte: weekStart },
      }),
    ]);

    return { openTasks, overdueTasks, dueToday, completedThisWeek };
  }

  async getById(organizationId: string, taskId: string): Promise<TaskSummary> {
    const repo = new TenantScopedRepository(this.taskModel, organizationId);
    const task = await repo.findById(taskId).lean<TaskDocument>();
    if (!task) throw new NotFoundException("Task not found");
    const [summary] = await this.enrichTasks(organizationId, [task]);
    return summary;
  }

  async create(
    organizationId: string,
    dto: CreateTaskDto,
    actorId: string,
  ): Promise<TaskSummary> {
    const assignee = await this.userModel.findOne({
      _id: dto.assignedTo,
      organizationId,
      deletedAt: null,
    });
    if (!assignee) throw new NotFoundException("Assignee not found");

    const task = await this.taskModel.create({
      organizationId,
      title: dto.title.trim(),
      description: dto.description?.trim(),
      leadId: dto.leadId,
      customerId: dto.customerId,
      dealId: dto.dealId,
      assignedTo: dto.assignedTo,
      createdBy: actorId,
      priority: dto.priority,
      dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
    });

    if (dto.leadId) {
      await this.taskActivity.record({
        organizationId,
        type: ActivityType.TASK_CREATED,
        actorId,
        leadId: dto.leadId,
        metadata: { taskId: task._id.toString(), title: task.title },
      });
    }

    return this.getById(organizationId, task._id.toString());
  }

  async update(
    organizationId: string,
    taskId: string,
    dto: UpdateTaskDto,
  ): Promise<TaskSummary> {
    const repo = new TenantScopedRepository(this.taskModel, organizationId);
    const task = await repo.findById(taskId);
    if (!task) throw new NotFoundException("Task not found");

    if (dto.title) task.title = dto.title.trim();
    if (dto.description !== undefined) task.description = dto.description?.trim();
    if (dto.assignedTo) task.assignedTo = dto.assignedTo;
    if (dto.priority) task.priority = dto.priority;
    if (dto.dueAt !== undefined) task.dueAt = dto.dueAt ? new Date(dto.dueAt) : undefined;
    if (dto.status) {
      if (dto.status === TaskStatus.COMPLETED && task.status !== TaskStatus.COMPLETED) {
        task.completedAt = new Date();
      }
      task.status = dto.status;
    }

    await task.save();
    return this.getById(organizationId, taskId);
  }

  async complete(
    organizationId: string,
    taskId: string,
    actorId: string,
  ): Promise<TaskSummary> {
    const repo = new TenantScopedRepository(this.taskModel, organizationId);
    const task = await repo.findById(taskId);
    if (!task) throw new NotFoundException("Task not found");
    if (task.status === TaskStatus.COMPLETED) {
      throw new BadRequestException("Task is already completed");
    }

    task.status = TaskStatus.COMPLETED;
    task.completedAt = new Date();
    await task.save();

    if (task.leadId) {
      await this.taskActivity.record({
        organizationId,
        type: ActivityType.TASK_COMPLETED,
        actorId,
        leadId: task.leadId.toString(),
        metadata: { taskId: task._id.toString(), title: task.title },
      });
    }

    return this.getById(organizationId, taskId);
  }

  async remove(organizationId: string, taskId: string): Promise<void> {
    const repo = new TenantScopedRepository(this.taskModel, organizationId);
    const task = await repo.findById(taskId);
    if (!task) throw new NotFoundException("Task not found");
    await this.taskModel.updateOne(
      { _id: task._id, organizationId },
      { deletedAt: new Date() },
    );
  }

  async enrichTasks(organizationId: string, tasks: TaskDocument[]): Promise<TaskSummary[]> {
    if (tasks.length === 0) return [];

    const userIds = [
      ...new Set(
        tasks.flatMap((t) => [t.assignedTo?.toString(), t.createdBy?.toString()].filter(Boolean)),
      ),
    ] as string[];

    const users = await this.userModel.find({ _id: { $in: userIds }, organizationId }).lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`.trim()]));

    return tasks.map((task) => toTaskSummary(
      task,
      userMap.get(task.assignedTo?.toString() ?? ""),
      userMap.get(task.createdBy?.toString() ?? ""),
    ));
  }
}

function toTaskSummary(
  task: TaskDocument,
  assignedToName?: string,
  createdByName?: string,
): TaskSummary {
  return {
    id: task._id.toString(),
    title: task.title,
    description: task.description,
    leadId: task.leadId?.toString(),
    customerId: task.customerId?.toString(),
    dealId: task.dealId?.toString(),
    assignedTo: task.assignedTo.toString(),
    assignedToName: assignedToName || undefined,
    createdBy: task.createdBy.toString(),
    createdByName: createdByName || undefined,
    status: task.status,
    priority: task.priority,
    dueAt: task.dueAt?.toISOString(),
    completedAt: task.completedAt?.toISOString(),
    createdAt: (task as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
