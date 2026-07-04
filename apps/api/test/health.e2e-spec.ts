import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { HealthController } from "../src/modules/health/health.controller";
import { HealthService } from "../src/modules/health/health.service";

describe("HealthController (e2e)", () => {
  let app: INestApplication;

  const mockHealthService = {
    check: jest.fn().mockResolvedValue({
      status: "ok",
      db: "up",
      redis: "up",
      timestamp: new Date().toISOString(),
      version: "0.1.0",
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: mockHealthService }],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /api/v1/health returns 200 with status ok", () => {
    return request(app.getHttpServer())
      .get("/api/v1/health")
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe("ok");
        expect(res.body.db).toBe("up");
        expect(res.body.redis).toBe("up");
        expect(res.body.timestamp).toBeDefined();
        expect(res.body.version).toBe("0.1.0");
      });
  });
});
