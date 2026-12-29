import { describe, expect, it } from "vitest";
import {
  ADMIN_MAX_PASSWORD_LENGTH,
  batchAssignTeacherSchema,
  batchCreateSchema,
  batchRenameSchema,
  courseSchema,
  displayNameSchema,
  inviteSchema,
  resetPasswordSchema,
  updateAllowlistSchema,
} from "./admin";

const UUID_A = "11111111-1111-4111-8111-111111111111";

describe("inviteSchema", () => {
  it("normalizes email case and surrounding whitespace", () => {
    const parsed = inviteSchema.parse({
      email: "  New.Teacher@Example.COM \n",
      role: "teacher",
      displayName: "  Ayesha Rahman  ",
      defaultBatchId: "",
    });
    expect(parsed.email).toBe("new.teacher@example.com");
    expect(parsed.displayName).toBe("Ayesha Rahman");
    expect(parsed.defaultBatchId).toBeNull();
  });

  it("turns blank display names into null", () => {
    const parsed = inviteSchema.parse({
      email: "a@b.co",
      role: "student",
      displayName: "   ",
      defaultBatchId: UUID_A,
    });
    expect(parsed.displayName).toBeNull();
    expect(parsed.defaultBatchId).toBe(UUID_A);
  });

  it("rejects invalid emails, roles, long names, and bad batch ids", () => {
    expect(inviteSchema.safeParse({ email: "not-an-email", role: "student", displayName: "", defaultBatchId: "" }).success).toBe(false);
    expect(inviteSchema.safeParse({ email: "a@b.co", role: "owner", displayName: "", defaultBatchId: "" }).success).toBe(false);
    expect(inviteSchema.safeParse({ email: "a@b.co", role: "student", displayName: "x".repeat(81), defaultBatchId: "" }).success).toBe(false);
    expect(inviteSchema.safeParse({ email: "a@b.co", role: "student", displayName: "", defaultBatchId: "batch-1" }).success).toBe(false);
  });
});

describe("updateAllowlistSchema", () => {
  it("accepts a role change without optional fields", () => {
    const parsed = updateAllowlistSchema.parse({
      entryId: UUID_A,
      role: "admin",
      displayName: "",
      defaultBatchId: "",
    });
    expect(parsed.role).toBe("admin");
    expect(parsed.displayName).toBeNull();
  });

  it("rejects a non-uuid entry id", () => {
    expect(updateAllowlistSchema.safeParse({ entryId: "x", role: "admin", displayName: "", defaultBatchId: "" }).success).toBe(false);
  });
});

describe("displayNameSchema", () => {
  it("requires a non-empty trimmed name", () => {
    expect(displayNameSchema.safeParse({ userId: UUID_A, displayName: "  " }).success).toBe(false);
    const parsed = displayNameSchema.parse({ userId: UUID_A, displayName: "  Nusrat  " });
    expect(parsed.displayName).toBe("Nusrat");
  });
});

describe("courseSchema", () => {
  const valid = {
    titleEn: "Robotics for Juniors",
    titleBn: "রোবোটিক্স ফর জুনিয়র্স",
    regionNameEn: "Spark Meadow",
    regionNameBn: "স্পার্ক মিডো",
    descriptionEn: "",
    descriptionBn: "",
    slug: "robotics-for-juniors",
    themeKey: "meadow",
    sortOrder: "2",
  };

  it("coerces sortOrder and allows blank descriptions", () => {
    const parsed = courseSchema.parse(valid);
    expect(parsed.sortOrder).toBe(2);
    expect(parsed.descriptionEn).toBe("");
  });

  it("rejects bad slugs, unknown themes, and out-of-range sortOrder", () => {
    expect(courseSchema.safeParse({ ...valid, slug: "Bad Slug" }).success).toBe(false);
    expect(courseSchema.safeParse({ ...valid, slug: "-leading" }).success).toBe(false);
    expect(courseSchema.safeParse({ ...valid, themeKey: "volcano" }).success).toBe(false);
    expect(courseSchema.safeParse({ ...valid, sortOrder: "1000" }).success).toBe(false);
    expect(courseSchema.safeParse({ ...valid, sortOrder: "1.5" }).success).toBe(false);
  });

  it("requires bilingual titles and region names", () => {
    expect(courseSchema.safeParse({ ...valid, titleBn: "  " }).success).toBe(false);
    expect(courseSchema.safeParse({ ...valid, regionNameBn: "" }).success).toBe(false);
  });
});

describe("batch & enrollment schemas", () => {
  it("treats a blank teacher as unassigned", () => {
    const parsed = batchCreateSchema.parse({
      courseId: UUID_A,
      name: "Robotics Sat 10:00",
      teacherId: "",
    });
    expect(parsed.teacherId).toBeNull();
  });

  it("rejects blank names and invalid teacher ids", () => {
    expect(batchCreateSchema.safeParse({ courseId: UUID_A, name: "  ", teacherId: "" }).success).toBe(false);
    expect(batchCreateSchema.safeParse({ courseId: UUID_A, name: "Batch", teacherId: "nope" }).success).toBe(false);
    expect(batchRenameSchema.safeParse({ batchId: UUID_A, name: "" }).success).toBe(false);
    expect(batchAssignTeacherSchema.parse({ batchId: UUID_A, teacherId: "" }).teacherId).toBeNull();
  });
});

describe("resetPasswordSchema", () => {
  it("accepts a valid userId and trimmed starter password", () => {
    const parsed = resetPasswordSchema.parse({
      userId: UUID_A,
      password: "  StarterPass99!  ",
    });
    expect(parsed.userId).toBe(UUID_A);
    expect(parsed.password).toBe("StarterPass99!");
  });

  it("rejects invalid userId, short/whitespace-only passwords, and overly long passwords", () => {
    expect(resetPasswordSchema.safeParse({ userId: "not-a-uuid", password: "ValidPassword1!" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ userId: UUID_A, password: "short" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ userId: UUID_A, password: "       " }).success).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        userId: UUID_A,
        password: "x".repeat(ADMIN_MAX_PASSWORD_LENGTH + 1),
      }).success,
    ).toBe(false);
  });
});
