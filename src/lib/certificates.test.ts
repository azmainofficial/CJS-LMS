import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/db";
import * as schema from "@/db/schema";
import {
  CERTIFICATE_MAX_SERIAL_ATTEMPTS,
  CERTIFICATE_SERIAL_ALPHABET,
  firstNameForCertificate,
  generateCertificateSerial,
  isCertificateEligible,
  isValidCertificateSerial,
  issueCourseCertificateIfEligible,
  normalizeCertificateSerial,
  selfHealStudentCertificates,
} from "@/lib/certificates";

vi.mock("server-only", () => ({}));

describe("firstNameForCertificate", () => {
  it("returns only the first whitespace token of the trimmed display name", () => {
    expect(firstNameForCertificate("  Rahim Uddin Ahmed  ", "Fallback Name")).toBe("Rahim");
    expect(firstNameForCertificate("Aisha", null)).toBe("Aisha");
    expect(firstNameForCertificate("  Nusrat\tJahan\nKhan ", "Other")).toBe("Nusrat");
  });

  it("falls back to name when displayName is empty or whitespace", () => {
    expect(firstNameForCertificate("", "Karim Hossain")).toBe("Karim");
    expect(firstNameForCertificate("   ", "  Salma   Begum ")).toBe("Salma");
    expect(firstNameForCertificate(null, "Tanvir")).toBe("Tanvir");
  });

  it("never returns more than one token, even when both fields are empty", () => {
    expect(firstNameForCertificate("", "")).toBe("");
    expect(firstNameForCertificate(null, null)).toBe("");
    expect(firstNameForCertificate(undefined, undefined)).toBe("");
  });
});

describe("certificate serials", () => {
  it("normalizes and validates the DB CHECK format", () => {
    expect(normalizeCertificateSerial("  crj-2026-a7k2m9  ")).toBe("CRJ-2026-A7K2M9");
    expect(normalizeCertificateSerial("Crj-2026-AbC234")).toBe("CRJ-2026-ABC234");

    expect(isValidCertificateSerial("CRJ-2026-A7K2M9")).toBe(true);
    expect(isValidCertificateSerial("CRJ-2026-abc234")).toBe(false);
    expect(isValidCertificateSerial("CRJ-26-A7K2M9")).toBe(false);
    expect(isValidCertificateSerial("CRJ-2026-A7K2M")).toBe(false);
    expect(isValidCertificateSerial(" CRJ-2026-A7K2M9")).toBe(false);
    expect(isValidCertificateSerial("XYZ-2026-A7K2M9")).toBe(false);
  });

  it("excludes ambiguous characters I, O, 0 and 1 from the random alphabet", () => {
    expect(CERTIFICATE_SERIAL_ALPHABET).toHaveLength(32);
    expect(new Set(CERTIFICATE_SERIAL_ALPHABET).size).toBe(32);
    for (const forbidden of ["I", "O", "0", "1"]) {
      expect(CERTIFICATE_SERIAL_ALPHABET).not.toContain(forbidden);
    }
    expect(CERTIFICATE_SERIAL_ALPHABET).toMatch(/^[A-Z0-9]+$/);

    for (let i = 0; i < 200; i += 1) {
      const serial = generateCertificateSerial(new Date("2026-12-27T10:00:00Z"));
      expect(serial).toMatch(/^CRJ-[0-9]{4}-[A-Z0-9]{6}$/);
      const suffix = serial.slice(-6);
      expect(suffix).not.toMatch(/[IO01]/);
      expect(isValidCertificateSerial(serial)).toBe(true);
    }
  });

  it("uses the Asia/Dhaka school-timezone year around New Year", () => {
    // 2025-12-31 18:30 UTC = 2026-01-01 00:30 in Asia/Dhaka.
    const newYearDhaka = generateCertificateSerial(
      new Date("2025-12-31T18:30:00.000Z"),
      () => 0,
    );
    expect(newYearDhaka).toBe("CRJ-2026-AAAAAA");

    // 2025-12-31 17:59 UTC = 2025-12-31 23:59 in Asia/Dhaka.
    const stillOldYear = generateCertificateSerial(
      new Date("2025-12-31T17:59:00.000Z"),
      () => 0,
    );
    expect(stillOldYear).toBe("CRJ-2025-AAAAAA");

    const lastChar = generateCertificateSerial(
      new Date("2026-06-15T06:00:00.000Z"),
      () => CERTIFICATE_SERIAL_ALPHABET.length - 1,
    );
    expect(lastChar).toBe("CRJ-2026-999999");
    expect(isValidCertificateSerial(lastChar)).toBe(true);
  });
});

describe("isCertificateEligible", () => {
  it("requires at least one published mission", () => {
    expect(isCertificateEligible([], [])).toBe(false);
    expect(isCertificateEligible([], ["m1"])).toBe(false);
  });

  it("requires completion of every published mission, ignoring extra completions", () => {
    expect(isCertificateEligible(["m1"], ["m1"])).toBe(true);
    expect(isCertificateEligible(["m1", "m2"], ["m2", "m1", "draft-m3"])).toBe(true);
    expect(isCertificateEligible(["m1", "m2"], ["m1"])).toBe(false);
    expect(isCertificateEligible(["m1", "m2"], [])).toBe(false);
  });
});

interface DbFixtures {
  db: Database;
  client: PGlite;
  teacherId: string;
  studentId: string;
  otherStudentId: string;
}

const FIXTURE_IDS = {
  teacher: "11111111-1111-4111-8111-111111111111",
  student: "22222222-2222-4222-8222-222222222222",
  otherStudent: "33333333-3333-4333-8333-333333333333",
  course: "44444444-4444-4444-8444-444444444444",
  otherCourse: "55555555-5555-4555-8555-555555555555",
  batch: "66666666-6666-4666-8666-666666666666",
  removedBatch: "77777777-7777-4777-8777-777777777777",
  mission1: "88888888-8888-4888-8888-888888888888",
  mission2: "99999999-9999-4999-8999-999999999999",
  draftMission: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  otherMission: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
} as const;

async function setupFixtures(): Promise<DbFixtures> {
  const client = new PGlite();
  const drizzleDir = join(process.cwd(), "drizzle");
  const migrationFiles = readdirSync(drizzleDir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const file of migrationFiles) {
    await client.exec(readFileSync(join(drizzleDir, file), "utf8"));
  }

  const db = drizzle(client, { schema }) as unknown as Database;

  await db.insert(schema.users).values([
    {
      id: FIXTURE_IDS.teacher,
      email: "teacher@example.test",
      name: "Teacher",
      displayName: "Teacher",
      role: "teacher",
    },
    {
      id: FIXTURE_IDS.student,
      email: "student@example.test",
      name: "Student",
      displayName: "Student",
      role: "student",
    },
    {
      id: FIXTURE_IDS.otherStudent,
      email: "other@example.test",
      name: "Other",
      displayName: "Other",
      role: "student",
    },
  ]);

  await db.insert(schema.courses).values([
    {
      id: FIXTURE_IDS.course,
      slug: "robotics",
      titleEn: "Robotics",
      titleBn: "রোবোটিক্স",
      regionNameEn: "Meadow",
      regionNameBn: "মেডো",
      sortOrder: 1,
    },
    {
      id: FIXTURE_IDS.otherCourse,
      slug: "circuits",
      titleEn: "Circuits",
      titleBn: "সার্কিট",
      regionNameEn: "Lab",
      regionNameBn: "ল্যাব",
      sortOrder: 2,
    },
  ]);

  await db.insert(schema.batches).values([
    {
      id: FIXTURE_IDS.batch,
      courseId: FIXTURE_IDS.course,
      name: "Robotics Sat 10:00",
      teacherId: FIXTURE_IDS.teacher,
    },
    {
      id: FIXTURE_IDS.removedBatch,
      courseId: FIXTURE_IDS.otherCourse,
      name: "Circuits Sun 10:00",
      teacherId: FIXTURE_IDS.teacher,
    },
  ]);

  await db.insert(schema.enrollments).values([
    { studentId: FIXTURE_IDS.student, batchId: FIXTURE_IDS.batch },
    {
      studentId: FIXTURE_IDS.student,
      batchId: FIXTURE_IDS.removedBatch,
      removedAt: new Date("2026-01-01T00:00:00Z"),
    },
  ]);

  await db.insert(schema.missions).values([
    {
      id: FIXTURE_IDS.mission1,
      courseId: FIXTURE_IDS.course,
      position: 1,
      status: "published",
      titleEn: "Mission 1",
      titleBn: "মিশন ১",
    },
    {
      id: FIXTURE_IDS.mission2,
      courseId: FIXTURE_IDS.course,
      position: 2,
      status: "published",
      titleEn: "Mission 2",
      titleBn: "মিশন ২",
    },
    {
      id: FIXTURE_IDS.draftMission,
      courseId: FIXTURE_IDS.course,
      position: 3,
      status: "draft",
      titleEn: "Draft",
      titleBn: "খসড়া",
    },
    {
      id: FIXTURE_IDS.otherMission,
      courseId: FIXTURE_IDS.otherCourse,
      position: 1,
      status: "published",
      titleEn: "Other Mission",
      titleBn: "অন্য মিশন",
    },
  ]);

  return {
    db,
    client,
    teacherId: FIXTURE_IDS.teacher,
    studentId: FIXTURE_IDS.student,
    otherStudentId: FIXTURE_IDS.otherStudent,
  };
}

describe("issueCourseCertificateIfEligible (PGlite)", () => {
  let fixtures: DbFixtures;

  beforeAll(async () => {
    fixtures = await setupFixtures();
  }, 60_000);

  afterAll(async () => {
    await fixtures.client.close();
  });

  it("does not issue before every published mission is completed", async () => {
    const { db, studentId, teacherId } = fixtures;

    // No completions yet.
    const none = await issueCourseCertificateIfEligible(db, {
      studentId,
      courseId: FIXTURE_IDS.course,
      actorId: teacherId,
    });
    expect(none).toEqual({ issued: false });

    // Only one of two published missions (+ the draft one) completed.
    await db.insert(schema.studentMissionState).values([
      { studentId, missionId: FIXTURE_IDS.mission1, status: "completed" },
      { studentId, missionId: FIXTURE_IDS.draftMission, status: "completed" },
    ]);
    const partial = await issueCourseCertificateIfEligible(db, {
      studentId,
      courseId: FIXTURE_IDS.course,
      actorId: teacherId,
    });
    expect(partial).toEqual({ issued: false });

    const rows = await db.select().from(schema.certificates);
    expect(rows).toHaveLength(0);
  });

  it("issues once when all published missions are completed and writes audit", async () => {
    const { db, studentId, teacherId } = fixtures;
    const issuedAt = new Date("2026-12-27T10:00:00.000Z");

    await db.insert(schema.studentMissionState).values({
      studentId,
      missionId: FIXTURE_IDS.mission2,
      status: "completed",
    });
    // Unrelated draft completion or another course does not matter.
    const result = await issueCourseCertificateIfEligible(
      db,
      { studentId, courseId: FIXTURE_IDS.course, actorId: teacherId },
      { now: issuedAt },
    );

    expect(result.issued).toBe(true);
    expect(result.certificate).toBeDefined();
    const cert = result.certificate!;
    expect(isValidCertificateSerial(cert.serial)).toBe(true);
    expect(cert.serial.slice(-6)).not.toMatch(/[IO01]/);
    expect(cert.issuedAt.toISOString()).toBe(issuedAt.toISOString());

    const stored = await db.select().from(schema.certificates);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.serial).toBe(cert.serial);

    const audits = await db.select().from(schema.auditLog);
    expect(audits).toHaveLength(1);
    expect(audits[0]?.action).toBe("certificate.issue");
    expect(audits[0]?.entityType).toBe("certificate");
    expect(audits[0]?.entityId).toBe(cert.id);
    expect(audits[0]?.actorId).toBe(teacherId);
  });

  it("is idempotent on repeat calls (no duplicate certificate or audit)", async () => {
    const { db, studentId, teacherId } = fixtures;
    const again = await issueCourseCertificateIfEligible(db, {
      studentId,
      courseId: FIXTURE_IDS.course,
      actorId: teacherId,
    });
    expect(again).toEqual({ issued: false });

    expect(await db.select().from(schema.certificates)).toHaveLength(1);
    expect(await db.select().from(schema.auditLog)).toHaveLength(1);
  });

  it("retries serial collisions up to 5 times before giving up", async () => {
    const { db, otherStudentId, teacherId } = fixtures;

    // Make the other student eligible in the other course.
    await db.insert(schema.studentMissionState).values({
      studentId: otherStudentId,
      missionId: FIXTURE_IDS.otherMission,
      status: "completed",
    });

    const existingSerial = (await db.select().from(schema.certificates))[0]!.serial;

    // Always colliding: 5 attempts, then not issued.
    let collidingCalls = 0;
    const exhausted = await issueCourseCertificateIfEligible(
      db,
      {
        studentId: otherStudentId,
        courseId: FIXTURE_IDS.otherCourse,
        actorId: teacherId,
      },
      {
        generateSerial: () => {
          collidingCalls += 1;
          return existingSerial;
        },
      },
    );
    expect(exhausted).toEqual({ issued: false });
    expect(collidingCalls).toBe(CERTIFICATE_MAX_SERIAL_ATTEMPTS);
    expect(await db.select().from(schema.certificates)).toHaveLength(1);

    // Collides twice, succeeds on the third attempt.
    let attempt = 0;
    const retried = await issueCourseCertificateIfEligible(
      db,
      {
        studentId: otherStudentId,
        courseId: FIXTURE_IDS.otherCourse,
        actorId: teacherId,
      },
      {
        generateSerial: () => {
          attempt += 1;
          return attempt < 3 ? existingSerial : "CRJ-2026-ZZZZZZ";
        },
      },
    );
    expect(retried.issued).toBe(true);
    expect(retried.certificate?.serial).toBe("CRJ-2026-ZZZZZZ");
    expect(attempt).toBe(3);

    const stored = await db.select().from(schema.certificates);
    expect(stored).toHaveLength(2);
  });

  it("self-heals only active enrollments' courses and skips ineligible ones", async () => {
    const { db, studentId } = fixtures;
    // The student has an active Robotics enrollment (already certified) and a
    // removed Circuits enrollment (no certificate should be issued there).
    const issued = await selfHealStudentCertificates(db, studentId);
    expect(issued).toBe(0);

    const stored = await db.select().from(schema.certificates);
    expect(stored).toHaveLength(2);
    expect(stored.filter((c) => c.studentId === studentId)).toHaveLength(1);
  });
});
