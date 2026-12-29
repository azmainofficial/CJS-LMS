import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { createTestPgliteDb, type TestPgliteDb } from "@/test/pglite-db";

// Hoisted mock state so Vitest module factories can reference live test DB & actors
const mocks = vi.hoisted(() => ({
  db: null as unknown as TestPgliteDb["db"],
  currentUser: null as null | {
    id: string;
    email: string;
    name: string;
    role: "admin" | "teacher" | "student";
    xp: number;
    coins: number;
    isActive: boolean;
  },
  deletedStorageKeys: [] as string[],
}));

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/db", () => ({
  getDb: () => mocks.db,
}));

vi.mock("@/lib/dal", () => ({
  requireRole: vi.fn(async (...roles: Array<"admin" | "teacher" | "student">) => {
    if (!mocks.currentUser || !roles.includes(mocks.currentUser.role)) {
      throw new Error("FORBIDDEN");
    }
    return mocks.currentUser;
  }),
  requireTeacherCourse: vi.fn(async () => {
    if (!mocks.currentUser || !["teacher", "admin"].includes(mocks.currentUser.role)) {
      throw new Error("FORBIDDEN");
    }
    return mocks.currentUser;
  }),
  getSessionUser: vi.fn(async () => mocks.currentUser),
}));

vi.mock("@/lib/supabase-storage", () => ({
  deleteStoredMediaObject: vi.fn(async (studentId: string, mediaId: string) => {
    mocks.deletedStorageKeys.push(`${studentId}/${mediaId}`);
  }),
}));

import { GET as runStorageCleanupCron } from "@/app/api/cron/storage-cleanup/route";
import { purchaseAvatarItem } from "@/server/actions/economy";
import { saveMissionStep } from "@/server/actions/missions";
import { awardBadge } from "@/server/actions/rewards";
import { resetUserPassword } from "@/server/actions/users";

describe("P2 PGlite integration tests — critical backend & security invariants", () => {
  let harness: TestPgliteDb;

  beforeAll(async () => {
    harness = await createTestPgliteDb();
    mocks.db = harness.db;
  }, 30_000);

  afterAll(async () => {
    await harness.close();
  });

  beforeEach(() => {
    mocks.deletedStorageKeys.length = 0;
    mocks.currentUser = null;
  });

  it("saveMissionStep preserves pause_points UUIDs and student pause_point_answers on edit", async () => {
    const { db } = harness;
    const [teacher] = await db
      .insert(schema.users)
      .values({
        email: "teacher-sync@test.local",
        name: "Teacher Sync",
        role: "teacher",
        isActive: true,
      })
      .returning();

    const [student] = await db
      .insert(schema.users)
      .values({
        email: "student-sync@test.local",
        name: "Student Sync",
        role: "student",
        isActive: true,
      })
      .returning();

    const [course] = await db
      .insert(schema.courses)
      .values({
        slug: "sync-robotics",
        titleEn: "Sync Robotics",
        titleBn: "সিঙ্ক রোবোটিক্স",
        regionNameEn: "Bot Valley",
        regionNameBn: "বট ভ্যালি",
        themeKey: "valley",
      })
      .returning();

    const [mission] = await db
      .insert(schema.missions)
      .values({
        courseId: course.id,
        position: 1,
        status: "published",
        titleEn: "Chapter 1",
        titleBn: "অধ্যায় ১",
        storyIntroEn: "Intro",
        storyIntroBn: "ভূমিকা",
        physicalTaskEn: "Build it",
        physicalTaskBn: "তৈরি করো",
        createdBy: teacher.id,
        updatedBy: teacher.id,
      })
      .returning();

    mocks.currentUser = {
      id: teacher.id,
      email: teacher.email,
      name: teacher.name ?? "Teacher",
      role: "teacher",
      xp: 0,
      coins: 0,
      isActive: true,
    };

    // Initial save with 2 pause points
    const initialRes = await saveMissionStep(mission.id, "video", {
      youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      durationSeconds: 300,
      pausePoints: [
        {
          timestampSeconds: 30,
          promptEn: "First check?",
          promptBn: "প্রথম প্রশ্ন?",
          options: [
            { en: "A1", bn: "ক১" },
            { en: "B1", bn: "খ১" },
          ],
          correctIndex: 0,
          explanationEn: "Because A1",
          explanationBn: "কারণ ক১",
        },
        {
          timestampSeconds: 120,
          promptEn: "Second check?",
          promptBn: "দ্বিতীয় প্রশ্ন?",
          options: [
            { en: "A2", bn: "ক২" },
            { en: "B2", bn: "খ২" },
          ],
          correctIndex: 1,
          explanationEn: "",
          explanationBn: "",
        },
      ],
    });
    expect(initialRes.ok).toBe(true);
    if (!initialRes.ok) return;
    const [pp1Id, pp2Id] = initialRes.data.itemIds ?? [];
    expect(pp1Id).toBeTruthy();
    expect(pp2Id).toBeTruthy();

    // Student answers pause point #1 before teacher edits the mission
    await db.insert(schema.pausePointAnswers).values({
      pausePointId: pp1Id,
      studentId: student.id,
      attempts: 1,
      answeredCorrectlyAt: new Date(),
    });

    // Teacher edits pause point #1, removes #2, and inserts a new #3 earlier in the video
    const editRes = await saveMissionStep(mission.id, "video", {
      youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      durationSeconds: 300,
      pausePoints: [
        {
          timestampSeconds: 15,
          promptEn: "Brand new intro check?",
          promptBn: "নতুন প্রশ্ন?",
          options: [
            { en: "X", bn: "এক্স" },
            { en: "Y", bn: "ওয়াই" },
          ],
          correctIndex: 0,
          explanationEn: "",
          explanationBn: "",
        },
        {
          id: pp1Id,
          timestampSeconds: 45,
          promptEn: "Updated first check?",
          promptBn: "আপডেটেড প্রথম প্রশ্ন?",
          options: [
            { en: "A1 updated", bn: "ক১ আপডেট" },
            { en: "B1", bn: "খ১" },
          ],
          correctIndex: 0,
          explanationEn: "Updated",
          explanationBn: "আপডেট",
        },
      ],
    });
    expect(editRes.ok).toBe(true);
    if (!editRes.ok) return;

    // Retained pause point keeps its exact UUID at new sorted position 1
    expect(editRes.data.itemIds).toHaveLength(2);
    expect(editRes.data.itemIds?.[1]).toBe(pp1Id);
    expect(editRes.data.itemIds?.[0]).not.toBe(pp1Id);
    expect(editRes.data.itemIds?.[0]).not.toBe(pp2Id);

    // Student's saved answer row for pp1Id MUST survive untouched!
    const survivingAnswers = await db
      .select()
      .from(schema.pausePointAnswers)
      .where(eq(schema.pausePointAnswers.studentId, student.id));
    expect(survivingAnswers).toHaveLength(1);
    expect(survivingAnswers[0]?.pausePointId).toBe(pp1Id);

    // Removed pp2Id was deleted
    const deletedPp = await db
      .select()
      .from(schema.pausePoints)
      .where(eq(schema.pausePoints.id, pp2Id));
    expect(deletedPp).toHaveLength(0);

    // Quiz step sync also keeps existing question UUIDs on update
    const quizInit = await saveMissionStep(mission.id, "quiz", {
      passPercent: 70,
      questions: [
        {
          promptEn: "Q1?",
          promptBn: "প্রশ্ন ১?",
          options: [
            { en: "Yes", bn: "হ্যাঁ" },
            { en: "No", bn: "না" },
          ],
          correctIndex: 0,
          hintEn: "Hint",
          hintBn: "ইঙ্গিত",
        },
      ],
    });
    expect(quizInit.ok).toBe(true);
    if (!quizInit.ok) return;
    const q1Id = quizInit.data.itemIds?.[0];
    expect(q1Id).toBeTruthy();

    const quizEdit = await saveMissionStep(mission.id, "quiz", {
      passPercent: 80,
      questions: [
        {
          id: q1Id,
          promptEn: "Q1 revised?",
          promptBn: "প্রশ্ন ১ সংশোধিত?",
          options: [
            { en: "Yes!", bn: "হ্যাঁ!" },
            { en: "No", bn: "না" },
          ],
          correctIndex: 0,
          hintEn: "Hint 2",
          hintBn: "ইঙ্গিত ২",
        },
      ],
    });
    expect(quizEdit.ok).toBe(true);
    if (!quizEdit.ok) return;
    expect(quizEdit.data.itemIds).toEqual([q1Id]);
  });

  it("resetUserPassword hashes the new password, syncs allowlist, revokes active sessions, and audits safely", async () => {
    const { db } = harness;
    const [admin] = await db
      .insert(schema.users)
      .values({
        email: "admin-reset@test.local",
        name: "Admin User",
        role: "admin",
        isActive: true,
      })
      .returning();

    const [target] = await db
      .insert(schema.users)
      .values({
        email: "student-reset@test.local",
        name: "Reset Target",
        role: "student",
        isActive: true,
        passwordHash: "old-invalid-hash",
      })
      .returning();

    await db.insert(schema.allowlistEntries).values({
      email: target.email,
      role: "student",
      status: "accepted",
      invitedBy: admin.id,
      passwordHash: "old-invalid-hash",
    });

    await db.insert(schema.sessions).values([
      {
        sessionToken: "sess-token-1",
        userId: target.id,
        expires: new Date(Date.now() + 3_600_000),
      },
      {
        sessionToken: "sess-token-2",
        userId: target.id,
        expires: new Date(Date.now() + 7_200_000),
      },
    ]);

    mocks.currentUser = {
      id: admin.id,
      email: admin.email,
      name: admin.name ?? "Admin",
      role: "admin",
      xp: 0,
      coins: 0,
      isActive: true,
    };

    const formData = new FormData();
    formData.set("userId", target.id);
    formData.set("password", "NewStarterPass!2026");

    const res = await resetUserPassword({ status: "idle" }, formData);
    expect(res).toEqual({ status: "success", code: "passwordReset" });

    // Password hash updated on both user and allowlist entry
    const [updatedUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, target.id));
    expect(updatedUser?.passwordHash).toBeTruthy();
    expect(verifyPassword("NewStarterPass!2026", updatedUser!.passwordHash!)).toBe(true);
    expect(verifyPassword("WrongPass", updatedUser!.passwordHash!)).toBe(false);

    const [allowEntry] = await db
      .select()
      .from(schema.allowlistEntries)
      .where(eq(schema.allowlistEntries.email, target.email));
    expect(allowEntry?.passwordHash).toBe(updatedUser?.passwordHash);

    // Every active session for target user was immediately revoked
    const remainingSessions = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, target.id));
    expect(remainingSessions).toHaveLength(0);

    // Audit entry recorded without leaking plaintext password or hash
    const logs = await db
      .select()
      .from(schema.auditLog)
      .where(eq(schema.auditLog.entityId, target.id));
    expect(logs.some((l) => l.action === "user.reset_password")).toBe(true);
    expect(JSON.stringify(logs)).not.toContain("NewStarterPass!2026");
  });

  it("purchaseAvatarItem debits coins atomically and guards duplicate & insufficient-funds purchases", async () => {
    const { db } = harness;
    const [student] = await db
      .insert(schema.users)
      .values({
        email: "shop-student@test.local",
        name: "Shop Student",
        role: "student",
        isActive: true,
        xp: 0, // Level 1 — visor-1 (unlockLevel 2, price 20) is locked & purchasable
        coins: 25,
      })
      .returning();

    mocks.currentUser = {
      id: student.id,
      email: student.email,
      name: student.name ?? "Shop Student",
      role: "student",
      xp: 0,
      coins: 25,
      isActive: true,
    };

    // 1. Valid purchase succeeds: 25 - 20 = 5 coins left
    const firstBuy = await purchaseAvatarItem("visor-1");
    expect(firstBuy).toEqual({ ok: true, remainingCoins: 5 });

    // 2. Duplicate purchase of same item is blocked
    const dupBuy = await purchaseAvatarItem("visor-1");
    expect(dupBuy).toEqual({ ok: false, error: "alreadyOwned" });

    // 3. Another item costing 15 coins fails with insufficientCoins (only 5 left)
    const poorBuy = await purchaseAvatarItem("skin-10");
    expect(poorBuy).toEqual({ ok: false, error: "insufficientCoins" });

    // DB balance stays strictly at 5 (>= 0), and only 1 ledger debit exists
    const [freshStudent] = await db
      .select({ coins: schema.users.coins })
      .from(schema.users)
      .where(eq(schema.users.id, student.id));
    expect(freshStudent?.coins).toBe(5);

    const events = await db
      .select()
      .from(schema.coinEvents)
      .where(eq(schema.coinEvents.studentId, student.id));
    expect(events).toHaveLength(1);
    expect(events[0]?.amount).toBe(-20);
  });

  it("cron storage-cleanup purges expired rate_limits and abandoned >24h unattached submission_media only", async () => {
    const { db } = harness;
    const prevSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-cron-secret-value-12345";

    try {
      const [student] = await db
        .insert(schema.users)
        .values({
          email: "cron-student@test.local",
          name: "Cron Student",
          role: "student",
          isActive: true,
        })
        .returning();

      const [course] = await db
        .insert(schema.courses)
        .values({
          slug: "cron-course",
          titleEn: "Cron Course",
          titleBn: "ক্রন কোর্স",
          regionNameEn: "Bot Valley",
          regionNameBn: "বট ভ্যালি",
          themeKey: "valley",
        })
        .returning();

      const [mission] = await db
        .insert(schema.missions)
        .values({
          courseId: course.id,
          position: 1,
          status: "published",
          titleEn: "Cron Mission",
          titleBn: "ক্রন মিশন",
        })
        .returning();

      const now = Date.now();
      const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000);
      const twoHoursFromNow = new Date(now + 2 * 60 * 60 * 1000);
      const thirtyHoursAgo = new Date(now - 30 * 60 * 60 * 1000);

      // Seed 1 expired + 1 active rate_limit row
      await db.insert(schema.rateLimits).values([
        {
          key: "expired-key",
          count: 5,
          windowStart: thirtyHoursAgo,
          expiresAt: twoHoursAgo,
        },
        {
          key: "active-key",
          count: 2,
          windowStart: twoHoursAgo,
          expiresAt: twoHoursFromNow,
        },
      ]);

      // Seed 1 abandoned >24h unattached media + 1 fresh <24h unattached media
      const [abandonedRow] = await db
        .insert(schema.submissionMedia)
        .values({
          studentId: student.id,
          missionId: mission.id,
          kind: "video",
          mimeType: "video/mp4",
          sizeBytes: 1024,
          status: "pending",
          createdAt: thirtyHoursAgo,
        })
        .returning();

      const [freshRow] = await db
        .insert(schema.submissionMedia)
        .values({
          studentId: student.id,
          missionId: mission.id,
          kind: "video",
          mimeType: "video/mp4",
          sizeBytes: 1024,
          status: "pending",
          createdAt: twoHoursAgo,
        })
        .returning();

      // Unauthorized request is rejected with 401
      const unauthRes = await runStorageCleanupCron(
        new Request("http://localhost/api/cron/storage-cleanup", {
          headers: { authorization: "Bearer wrong-secret" },
        }),
      );
      expect(unauthRes.status).toBe(401);

      // Authorized cron request runs cleanup
      const okRes = await runStorageCleanupCron(
        new Request("http://localhost/api/cron/storage-cleanup", {
          headers: { authorization: "Bearer test-cron-secret-value-12345" },
        }),
      );
      expect(okRes.status).toBe(200);
      const json = (await okRes.json()) as {
        ok: boolean;
        purgedRateLimits: number;
        purgedAbandonedMedia: number;
      };
      expect(json.ok).toBe(true);
      expect(json.purgedRateLimits).toBe(1);
      expect(json.purgedAbandonedMedia).toBe(1);

      // Active rate limit & fresh media survive; expired & abandoned rows are gone
      const remainingRates = await db.select().from(schema.rateLimits);
      expect(remainingRates.map((r) => r.key)).toEqual(["active-key"]);

      const remainingMedia = await db
        .select({ id: schema.submissionMedia.id })
        .from(schema.submissionMedia)
        .where(eq(schema.submissionMedia.studentId, student.id));
      expect(remainingMedia.map((m) => m.id)).toEqual([freshRow.id]);

      // Best-effort storage deletion was invoked for the abandoned media object
      expect(mocks.deletedStorageKeys).toContain(`${student.id}/${abandonedRow.id}`);
    } finally {
      if (prevSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevSecret;
    }
  });

  it("awardBadge is student-only, teacher batch-scoped, category-restricted, and idempotent", async () => {
    const { db } = harness;
    const [teacherA, teacherB, admin, student, otherTeacher] = await db
      .insert(schema.users)
      .values([
        { email: "award-t1@test.local", name: "Teacher A", role: "teacher", isActive: true },
        { email: "award-t2@test.local", name: "Teacher B", role: "teacher", isActive: true },
        { email: "award-admin@test.local", name: "Admin", role: "admin", isActive: true },
        { email: "award-student@test.local", name: "Student", role: "student", isActive: true },
        { email: "award-other-t@test.local", name: "Teacher C", role: "teacher", isActive: true },
      ])
      .returning();

    const [course] = await db
      .insert(schema.courses)
      .values({
        slug: "award-course",
        titleEn: "Award Course",
        titleBn: "অ্যাওয়ার্ড কোর্স",
        regionNameEn: "Bot Valley",
        regionNameBn: "বট ভ্যালি",
        themeKey: "valley",
      })
      .returning();

    const [batchA] = await db
      .insert(schema.batches)
      .values({ courseId: course.id, name: "Batch A", teacherId: teacherA.id })
      .returning();
    const [batchB] = await db
      .insert(schema.batches)
      .values({ courseId: course.id, name: "Batch B", teacherId: teacherB.id })
      .returning();

    // Active enrollment with teacher A; soft-removed enrollment with teacher B.
    await db.insert(schema.enrollments).values([
      { studentId: student.id, batchId: batchA.id },
      { studentId: student.id, batchId: batchB.id, removedAt: new Date() },
    ]);

    const [teacherBadge, milestoneBadge] = await db
      .insert(schema.badges)
      .values([
        {
          code: "award-teacher-badge",
          category: "teacher",
          titleEn: "Teacher Award",
          titleBn: "শিক্ষক পুরস্কার",
          iconKey: "star",
          isActive: true,
        },
        {
          code: "award-milestone-badge",
          category: "milestone",
          titleEn: "Milestone Award",
          titleBn: "মাইলস্টোন পুরস্কার",
          iconKey: "trophy",
          isActive: true,
        },
      ])
      .returning();

    const asActor = (user: typeof teacherA) => {
      mocks.currentUser = {
        id: user.id,
        email: user.email,
        name: user.name ?? "Actor",
        role: user.role as "admin" | "teacher" | "student",
        xp: 0,
        coins: 0,
        isActive: true,
      };
    };

    // 1. Students can never invoke awardBadge (requireRole rejects).
    asActor(student);
    await expect(
      awardBadge({ studentId: student.id, badgeId: teacherBadge.id }),
    ).rejects.toThrow("FORBIDDEN");

    // 2. Target must be a student — awarding a teacher account is forbidden.
    asActor(admin);
    expect(
      await awardBadge({ studentId: otherTeacher.id, badgeId: milestoneBadge.id }),
    ).toEqual({ ok: false, error: "forbidden" });

    // 3. Teacher B has no active shared batch (enrollment soft-removed) -> forbidden.
    asActor(teacherB);
    expect(
      await awardBadge({ studentId: student.id, badgeId: teacherBadge.id }),
    ).toEqual({ ok: false, error: "forbidden" });

    // 4. Teacher A shares an active batch but cannot award a milestone badge.
    asActor(teacherA);
    expect(
      await awardBadge({ studentId: student.id, badgeId: milestoneBadge.id }),
    ).toEqual({ ok: false, error: "badgeNotFound" });

    // 5. Teacher A awards a teacher-category badge to the enrolled student.
    expect(
      await awardBadge({ studentId: student.id, badgeId: teacherBadge.id, note: "Great work" }),
    ).toEqual({ ok: true, alreadyHadBadge: false });

    // 6. Repeat award is idempotent (no duplicate row or notification).
    expect(
      await awardBadge({ studentId: student.id, badgeId: teacherBadge.id }),
    ).toEqual({ ok: true, alreadyHadBadge: true });

    const badgeRows = await db
      .select()
      .from(schema.studentBadges)
      .where(eq(schema.studentBadges.studentId, student.id));
    expect(badgeRows.map((r) => r.badgeId)).toEqual([teacherBadge.id]);

    const notes = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.userId, student.id));
    expect(notes).toHaveLength(1);
    expect(notes[0]?.type).toBe("badge_awarded");

    const audits = await db
      .select()
      .from(schema.auditLog)
      .where(eq(schema.auditLog.entityId, badgeRows[0]!.id));
    expect(audits.filter((a) => a.action === "reward.award_badge")).toHaveLength(1);

    // 7. Admin may award active milestone badges to students.
    asActor(admin);
    expect(
      await awardBadge({ studentId: student.id, badgeId: milestoneBadge.id }),
    ).toEqual({ ok: true, alreadyHadBadge: false });
  });
});
