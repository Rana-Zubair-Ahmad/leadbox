import { NotFoundException } from "@nestjs/common";
import { TasksService } from "../../src/modules/tasks/tasks.service";
import { TaskActivityService } from "../../src/modules/tasks/services/task-activity.service";
import { ActivityType } from "@leadbox/shared";

const ORG_ID = "507f1f77bcf86cd799439011";
const TASK_ID = "507f1f77bcf86cd799439012";
const USER_ID = "507f1f77bcf86cd799439013";

describe("TasksService", () => {
  const taskModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
  };
  const userModel = { find: jest.fn(), findOne: jest.fn() };
  const taskActivity = { record: jest.fn() } as unknown as TaskActivityService;

  const service = new TasksService(taskModel as never, userModel as never, taskActivity);

  beforeEach(() => jest.clearAllMocks());

  it("creates a task and records activity when linked to lead", async () => {
    userModel.findOne.mockResolvedValue({ _id: USER_ID });
    taskModel.create.mockResolvedValue({
      _id: TASK_ID,
      title: "Follow up",
      organizationId: ORG_ID,
      assignedTo: USER_ID,
      createdBy: USER_ID,
    });
    taskModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: TASK_ID,
        title: "Follow up",
        organizationId: ORG_ID,
        assignedTo: USER_ID,
        createdBy: USER_ID,
        status: "pending",
        priority: "medium",
      }),
    });
    userModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });

    await service.create(
      ORG_ID,
      { title: "Follow up", assignedTo: USER_ID, leadId: "lead-1" },
      USER_ID,
    );

    expect(taskActivity.record).toHaveBeenCalledWith(
      expect.objectContaining({ type: ActivityType.TASK_CREATED, leadId: "lead-1" }),
    );
  });

  it("throws when task not found", async () => {
    taskModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(service.getById(ORG_ID, TASK_ID)).rejects.toBeInstanceOf(NotFoundException);
  });
});
