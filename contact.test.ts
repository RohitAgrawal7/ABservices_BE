import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAdminContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "admin-user",
    email: "admin@example.com",
    name: "Admin User",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("contact.submit", () => {
  it("accepts valid contact submission", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contact.submit({
      name: "John Doe",
      email: "john@example.com",
      phone: "+91-9876543210",
      projectType: "Website, App",
      budget: "0-25k",
      message: "I need a new website",
    });

    expect(result).toEqual({ success: true });
  });

  it("rejects invalid email", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.contact.submit({
        name: "John Doe",
        email: "invalid-email",
        phone: "+91-9876543210",
        projectType: "web",
        budget: "0-25k",
        message: "I need a new website",
      })
    ).rejects.toThrow();
  });

  it("rejects empty name", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.contact.submit({
        name: "",
        email: "john@example.com",
        phone: "+91-9876543210",
        projectType: "web",
        budget: "0-25k",
        message: "I need a new website",
      })
    ).rejects.toThrow();
  });
});

describe("contact.listSubmissions", () => {
  it("allows admin to list submissions", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contact.listSubmissions();
    expect(Array.isArray(result)).toBe(true);
  });

  it("denies non-admin access", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.contact.listSubmissions()).rejects.toThrow();
  });
});

describe("contact.updateStatus", () => {
  it("allows admin to update submission status", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contact.updateStatus({
      id: 1,
      status: "read",
    });

    expect(result).toEqual({ success: true });
  });

  it("denies non-admin status updates", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.contact.updateStatus({
        id: 1,
        status: "read",
      })
    ).rejects.toThrow();
  });

  it("accepts valid status values", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    const statuses = ["new", "read", "archived"] as const;

    for (const status of statuses) {
      const result = await caller.contact.updateStatus({
        id: 1,
        status,
      });
      expect(result).toEqual({ success: true });
    }
  });
});

describe("projects.list", () => {
  it("returns all projects", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.projects.list();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("projects.listByCategory", () => {
  it("returns web projects", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.projects.listByCategory("web");
    expect(Array.isArray(result)).toBe(true);
  });

  it("returns mobile projects", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.projects.listByCategory("mobile");
    expect(Array.isArray(result)).toBe(true);
  });

  it("rejects invalid category", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.projects.listByCategory("invalid" as any)).rejects.toThrow();
  });
});

describe("auth.me", () => {
  it("returns authenticated user", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.me();
    expect(result).toBeDefined();
    expect(result?.role).toBe("admin");
  });

  it("returns null for unauthenticated user", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.me();
    expect(result).toBeNull();
  });
});
