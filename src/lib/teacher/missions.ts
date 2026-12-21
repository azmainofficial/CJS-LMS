import "server-only";

import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  badges,
  courses,
  missions,
  pausePoints,
  quizQuestions,
  quizzes,
  theoryVideos,
  type Badge,
  type Course,
  type Mission,
  type PausePoint,
  type Quiz,
  type QuizQuestion,
  type TheoryVideo,
} from "@/db/schema";
import { getPublishIssues, type PublishIssueCode } from "@/lib/validation/mission";

export interface MissionEditorData {
  course: Course;
  mission: Mission;
  video: TheoryVideo | null;
  pausePoints: PausePoint[];
  quiz: Quiz | null;
  questions: QuizQuestion[];
  availableBadges: Badge[];
  publishIssues: PublishIssueCode[];
}

/**
 * Loads the complete mission aggregate for the teacher editor & preview pages.
 * Caller must already have enforced `requireTeacherCourse(courseId)`.
 */
export async function loadMissionEditorData(
  courseId: string,
  missionId: string,
): Promise<MissionEditorData | null> {
  const db = getDb();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!course) return null;

  const [mission] = await db
    .select()
    .from(missions)
    .where(eq(missions.id, missionId))
    .limit(1);
  if (!mission || mission.courseId !== course.id) return null;

  const [video] = await db
    .select()
    .from(theoryVideos)
    .where(eq(theoryVideos.missionId, mission.id))
    .limit(1);

  const ppRows = video
    ? await db
        .select()
        .from(pausePoints)
        .where(eq(pausePoints.videoId, video.id))
        .orderBy(asc(pausePoints.position))
    : [];

  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.missionId, mission.id))
    .limit(1);

  const qRows = quiz
    ? await db
        .select()
        .from(quizQuestions)
        .where(eq(quizQuestions.quizId, quiz.id))
        .orderBy(asc(quizQuestions.position))
    : [];

  const availableBadges = await db
    .select()
    .from(badges)
    .where(eq(badges.isActive, true))
    .orderBy(asc(badges.sortOrder), asc(badges.code));

  const publishIssues = getPublishIssues({
    titleEn: mission.titleEn,
    titleBn: mission.titleBn,
    storyIntroEn: mission.storyIntroEn,
    storyIntroBn: mission.storyIntroBn,
    physicalTaskEn: mission.physicalTaskEn,
    physicalTaskBn: mission.physicalTaskBn,
    video: video
      ? { youtubeVideoId: video.youtubeVideoId, durationSeconds: video.durationSeconds }
      : null,
    pausePoints: ppRows.map((p) => ({ timestampSeconds: p.timestampSeconds })),
    quizQuestionCount: qRows.length,
  });

  return {
    course,
    mission,
    video: video ?? null,
    pausePoints: ppRows,
    quiz: quiz ?? null,
    questions: qRows,
    availableBadges,
    publishIssues,
  };
}
