import { config } from "dotenv";
import { and, asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import {
  batches,
  courses,
  enrollments,
  missions,
  pausePoints,
  quizQuestions,
  quizzes,
  studentMissionState,
  theoryVideos,
  users,
} from "../src/db/schema";

config({ path: [".env.local", ".env"], quiet: true });

/**
 * Idempotent pilot-content seeder (docs/01, docs/08 §8 M8):
 * Seeds both pilot courses ("Robotics for Juniors" & "IoT and Advanced Robotics Level 1"),
 * creates sample chapters with bilingual story, unlisted YouTube placeholder + pause points,
 * and quizzes with mascot hints, plus wires local demo teacher/student batches if present.
 */
const PILOT_COURSES = [
  {
    slug: "robotics-for-juniors",
    titleEn: "Robotics for Juniors",
    titleBn: "রোবোটিক্স ফর জুনিয়র্স",
    regionNameEn: "Gear Valley",
    regionNameBn: "গিয়ার ভ্যালি",
    descriptionEn: "Build your first circuits, sensors, and friendly robots step by step!",
    descriptionBn: "ধাপে ধাপে তোমার প্রথম সার্কিট, সেন্সর আর মজার রোবট তৈরি করো!",
    themeKey: "meadow",
    sortOrder: 1,
    batchName: "Robotics Batch A (Sat 10:00)",
    chapters: [
      {
        position: 1,
        titleEn: "Wake Up the LED Bot!",
        titleBn: "LED বটকে জাগিয়ে তোলো!",
        storyIntroEn:
          "Welcome to Gear Valley, young inventor! Our robot buddy Bibo lost power in its lantern eye. Let's learn how a simple circuit works so we can light up Bibo's LED!",
        storyIntroBn:
          "গিয়ার ভ্যালিতে স্বাগতম, ক্ষুদে উদ্ভাবক! আমাদের রোবট বন্ধু বিবোর চোখের বাতি নিভে গেছে। চলো সহজ সার্কিট শিখে বিবোর LED জ্বালিয়ে দিই!",
        storyOutroEn:
          "Bibo's eye is glowing bright! You officially powered your first circuit in Gear Valley. Next up: adding a switch!",
        storyOutroBn:
          "বিবোর চোখ উজ্জ্বল হয়ে জ্বলে উঠেছে! গিয়ার ভ্যালিতে তুমি তোমার প্রথম সার্কিট চালু করলে। পরের অধ্যায়ে আমরা সুইচ যোগ করব!",
        physicalTaskEn:
          "Connect a 3V battery, a 220-ohm resistor, and one LED on your breadboard. Take a clear photo of your glowing LED and describe which leg went to positive (+).",
        physicalTaskBn:
          "তোমার ব্রেডবোর্ডে একটি ৩ ভোল্ট ব্যাটারি, ২২০ ওহম রেজিস্টর আর একটি LED সংযোগ করো। জ্বলন্ত LED-এর একটি পরিষ্কার ছবি তোলো এবং কোন পা পজিটিভ (+)-এ লাগিয়েছ তা লিখো।",
        keyTakeawayEn: "An LED only glows when current flows from its longer positive leg (+) to its shorter negative leg (-).",
        keyTakeawayBn: "LED-এর লম্বা পজিটিভ (+) পা থেকে ছোট নেগেটিভ (-) পায়ে বিদ্যুৎ প্রবাহিত হলেই কেবল এটি জ্বলে।",
        youtubeVideoId: "dQw4w9WgXcQ",
        durationSeconds: 120,
        pausePoints: [
          {
            timestampSeconds: 20,
            promptEn: "Which leg of an LED is the positive (+) side?",
            promptBn: "LED-এর কোন পা পজিটিভ (+) দিক?",
            options: [
              { en: "The longer leg", bn: "লম্বা পা" },
              { en: "The shorter leg", bn: "ছোট পা" },
            ],
            correctIndex: 0,
            explanationEn: "Right! The longer leg (anode) connects to positive (+).",
            explanationBn: "একদম ঠিক! লম্বা পা (অ্যানোড) পজিটিভ (+)-এ যুক্ত হয়।",
          },
        ],
        quiz: [
          {
            promptEn: "Why do we use a resistor with an LED?",
            promptBn: "LED-এর সাথে রেজিস্টর কেন ব্যবহার করি?",
            options: [
              { en: "To protect the LED from too much current", bn: "অতিরিক্ত বিদ্যুৎ থেকে LED-কে বাঁচাতে" },
              { en: "To make the battery heavier", bn: "ব্যাটারি ভারী করতে" },
              { en: "To change the LED color to purple", bn: "LED-এর রঙ বেগুনি করতে" },
            ],
            correctIndex: 0,
            hintEn: "Think about what happens if too much electricity rushes through a tiny bulb!",
            hintBn: "ছোট্ট বাল্বের ভেতর দিয়ে অনেক বেশি বিদ্যুৎ গেলে কী হতে পারে ভাবো!",
          },
          {
            promptEn: "What happens if you connect an LED backwards?",
            promptBn: "LED উল্টো করে লাগালে কী হয়?",
            options: [
              { en: "It will not light up", bn: "এটি জ্বলবে না" },
              { en: "It turns into a motor", bn: "এটি মোটর হয়ে যায়" },
            ],
            correctIndex: 0,
            hintEn: "LED stands for Light Emitting Diode — diodes are one-way streets for electricity.",
            hintBn: "ডায়োড দিয়ে বিদ্যুৎ শুধু এক দিকেই যেতে পারে।",
          },
        ],
      },
      {
        position: 2,
        titleEn: "The Secret Button Switch",
        titleBn: "গোপন বাটন সুইচ",
        storyIntroEn:
          "Bibo's lantern is glowing, but it stays on all night! Let's add a push-button switch so Bibo can blink secret Morse signals.",
        storyIntroBn:
          "বিবোর বাতি তো জ্বলছে, কিন্তু সারা রাত বন্ধ হচ্ছে না! চলো একটি পুশ-বাটন সুইচ যোগ করি যাতে বিবো সিগন্যাল দিতে পারে।",
        storyOutroEn: "Awesome! Bibo can now blink hello whenever you press the button!",
        storyOutroBn: "দারুণ! এখন বাটন চাপলেই বিবো আলো জ্বালিয়ে হ্যালো বলতে পারে!",
        physicalTaskEn:
          "Add a tactile push-button in series with your LED circuit so the LED lights up only while pressed. Upload a photo of your circuit.",
        physicalTaskBn:
          "তোমার LED সার্কিটে একটি পুশ-বাটন যোগ করো যাতে বাটন চাপলেই কেবল LED জ্বলে। সার্কিটের একটি ছবি জমা দাও।",
        keyTakeawayEn: "A switch opens or closes the path of electricity in a circuit.",
        keyTakeawayBn: "সুইচ সার্কিটে বিদ্যুতের পথ খোলে বা বন্ধ করে।",
        youtubeVideoId: "dQw4w9WgXcQ",
        durationSeconds: 120,
        pausePoints: [],
        quiz: [
          {
            promptEn: "When a circuit is OPEN (switch not pressed), does current flow?",
            promptBn: "সার্কিট খোলা (সুইচ চাপা না থাকলে) অবস্থায় কি বিদ্যুৎ প্রবাহিত হয়?",
            options: [
              { en: "No, the path is broken", bn: "না, পথটি বিচ্ছিন্ন থাকে" },
              { en: "Yes, twice as fast", bn: "হ্যাঁ, দ্বিগুণ গতিতে" },
            ],
            correctIndex: 0,
            hintEn: "Imagine a drawbridge that is lifted up — cars can't cross!",
            hintBn: "ভাঙা সেতু দিয়ে কি গাড়ি পার হতে পারে?",
          },
        ],
      },
    ],
  },
  {
    slug: "iot-advanced-robotics-level-1",
    titleEn: "IoT & Advanced Robotics Level 1",
    titleBn: "আইওটি ও অ্যাডভান্সড রোবোটিক্স লেভেল ১",
    regionNameEn: "Circuit Citadel",
    regionNameBn: "সার্কিট সিটাডেল",
    descriptionEn: "Master ESP32 microcontrollers, smart sensors, and connected robotics!",
    descriptionBn: "ESP32 মাইক্রোকন্ট্রোলার, স্মার্ট সেন্সর আর সংযুক্ত রোবোটিক্স শেখো!",
    themeKey: "citadel",
    sortOrder: 2,
    batchName: "IoT Level 1 Batch A (Sun 16:00)",
    chapters: [
      {
        position: 1,
        titleEn: "First Signal from ESP32",
        titleBn: "ESP32 থেকে প্রথম সিগন্যাল",
        storyIntroEn:
          "Welcome to Circuit Citadel! The tower's weather beacon went offline. Your first mission is to flash a heartbeat blink onto an ESP32 board.",
        storyIntroBn:
          "সার্কিট সিটাডেলে স্বাগতম! টাওয়ারের আবহাওয়া সিগন্যাল বন্ধ হয়ে গেছে। তোমার প্রথম মিশন হলো ESP32 বোর্ডে একটি ব্লিঙ্ক প্রোগ্রাম আপলোড করা।",
        storyOutroEn:
          "Signal restored! Circuit Citadel's beacon is pulsing again thanks to your ESP32 code.",
        storyOutroBn:
          "সিগন্যাল ফিরে এসেছে! তোমার ESP32 কোডের কারণে সার্কিট সিটাডেলের বীকন আবার জ্বলছে।",
        physicalTaskEn:
          "Upload a Blink sketch to your ESP32 board (GPIO 2) with a 500 ms interval. Take a photo of your ESP32 connected and explain what `delay(500)` does.",
        physicalTaskBn:
          "তোমার ESP32 বোর্ডে (GPIO 2) ৫০০ মিলিসেকেন্ড বিরতিতে ব্লিঙ্ক কোড আপলোড করো। সংযুক্ত বোর্ডের ছবি তোলো এবং `delay(500)` কী কাজ করে তা লিখো।",
        keyTakeawayEn: "Microcontrollers repeat `loop()` continuously to read sensors and control pins.",
        keyTakeawayBn: "মাইক্রোকন্ট্রোলার সেন্সর পড়তে ও পিন নিয়ন্ত্রণ করতে `loop()` বারবার চালায়।",
        youtubeVideoId: "dQw4w9WgXcQ",
        durationSeconds: 150,
        pausePoints: [
          {
            timestampSeconds: 30,
            promptEn: "Which Arduino/ESP32 function runs repeatedly forever?",
            promptBn: "Arduino/ESP32-এ কোন ফাংশনটি অবিরাম বারবার চলে?",
            options: [
              { en: "loop()", bn: "loop()" },
              { en: "setup()", bn: "setup()" },
            ],
            correctIndex: 0,
            explanationEn: "Correct! setup() runs once; loop() repeats continuously.",
            explanationBn: "ঠিক! setup() একবার চলে আর loop() বারবার চলতে থাকে।",
          },
        ],
        quiz: [
          {
            promptEn: "How many milliseconds are in 1 second?",
            promptBn: "১ সেকেন্ডে কত মিলিসেকেন্ড?",
            options: [
              { en: "1000 ms", bn: "১০০০ মিলিসেকেন্ড" },
              { en: "100 ms", bn: "১০০ মিলিসেকেন্ড" },
              { en: "60 ms", bn: "৬০ মিলিসেকেন্ড" },
            ],
            correctIndex: 0,
            hintEn: "Milli means one-thousandth!",
            hintBn: "মিলি মানে এক হাজার ভাগের এক ভাগ!",
          },
        ],
      },
    ],
  },
];

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set.");

  const sqlClient = postgres(databaseUrl, { max: 1, prepare: false, fetch_types: false });
  try {
    const db = drizzle(sqlClient, { schema });

    const [teacher] = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = 'teacher@local.test'`)
      .limit(1);

    const [student] = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = 'student@local.test'`)
      .limit(1);

    const now = new Date();

    for (const c of PILOT_COURSES) {
      let [course] = await db
        .select()
        .from(courses)
        .where(eq(courses.slug, c.slug))
        .limit(1);

      if (!course) {
        const [inserted] = await db
          .insert(courses)
          .values({
            slug: c.slug,
            titleEn: c.titleEn,
            titleBn: c.titleBn,
            regionNameEn: c.regionNameEn,
            regionNameBn: c.regionNameBn,
            descriptionEn: c.descriptionEn,
            descriptionBn: c.descriptionBn,
            themeKey: c.themeKey,
            sortOrder: c.sortOrder,
          })
          .returning();
        course = inserted;
        console.log(`Created pilot course: ${c.titleEn}`);
      } else {
        console.log(`Pilot course exists: ${c.titleEn}`);
      }

      // Seed chapters idempotently by (courseId, position)
      for (const ch of c.chapters) {
        let [mission] = await db
          .select()
          .from(missions)
          .where(and(eq(missions.courseId, course.id), eq(missions.position, ch.position)))
          .limit(1);

        if (!mission) {
          const [created] = await db
            .insert(missions)
            .values({
              courseId: course.id,
              position: ch.position,
              status: "published",
              titleEn: ch.titleEn,
              titleBn: ch.titleBn,
              storyIntroEn: ch.storyIntroEn,
              storyIntroBn: ch.storyIntroBn,
              storyOutroEn: ch.storyOutroEn,
              storyOutroBn: ch.storyOutroBn,
              physicalTaskEn: ch.physicalTaskEn,
              physicalTaskBn: ch.physicalTaskBn,
              keyTakeawayEn: ch.keyTakeawayEn,
              keyTakeawayBn: ch.keyTakeawayBn,
              xpReward: 50,
              publishedAt: now,
            })
            .returning();
          mission = created;
        }

        const [video] = await db
          .insert(theoryVideos)
          .values({
            missionId: mission.id,
            youtubeVideoId: ch.youtubeVideoId,
            durationSeconds: ch.durationSeconds,
          })
          .onConflictDoNothing({ target: theoryVideos.missionId })
          .returning();

        if (video && ch.pausePoints.length > 0) {
          await db.insert(pausePoints).values(
            ch.pausePoints.map((pp, idx) => ({
              videoId: video.id,
              position: idx,
              timestampSeconds: pp.timestampSeconds,
              promptEn: pp.promptEn,
              promptBn: pp.promptBn,
              options: pp.options,
              correctIndex: pp.correctIndex,
              explanationEn: pp.explanationEn,
              explanationBn: pp.explanationBn,
            })),
          );
        }

        const [quiz] = await db
          .insert(quizzes)
          .values({
            missionId: mission.id,
            passPercent: 70,
            shuffleQuestions: true,
            shuffleOptions: true,
          })
          .onConflictDoNothing({ target: quizzes.missionId })
          .returning();

        if (quiz && ch.quiz.length > 0) {
          await db.insert(quizQuestions).values(
            ch.quiz.map((q, idx) => ({
              quizId: quiz.id,
              position: idx,
              promptEn: q.promptEn,
              promptBn: q.promptBn,
              options: q.options,
              correctIndex: q.correctIndex,
              hintEn: q.hintEn,
              hintBn: q.hintBn,
            })),
          );
        }
      }

      // Ensure a sample batch exists for this course
      let [batch] = await db
        .select()
        .from(batches)
        .where(and(eq(batches.courseId, course.id), eq(batches.name, c.batchName)))
        .limit(1);

      if (!batch) {
        const [createdBatch] = await db
          .insert(batches)
          .values({
            courseId: course.id,
            name: c.batchName,
            teacherId: teacher?.id ?? null,
          })
          .returning();
        batch = createdBatch;
      }

      // If local demo student already exists, enroll and seed mission states
      if (student && batch) {
        await db
          .insert(enrollments)
          .values({ studentId: student.id, batchId: batch.id })
          .onConflictDoNothing({ target: [enrollments.studentId, enrollments.batchId] });

        const pubMissions = await db
          .select({ id: missions.id })
          .from(missions)
          .where(and(eq(missions.courseId, course.id), eq(missions.status, "published")))
          .orderBy(asc(missions.position));

        if (pubMissions.length > 0) {
          await db
            .insert(studentMissionState)
            .values(
              pubMissions.map((m, idx) => ({
                studentId: student.id,
                missionId: m.id,
                status: idx === 0 ? ("available" as const) : ("locked" as const),
                unlockedAt: idx === 0 ? now : null,
              })),
            )
            .onConflictDoNothing({
              target: [studentMissionState.studentId, studentMissionState.missionId],
            });
        }
      }
    }

    console.log("Pilot courses and chapters ready!");
  } finally {
    await sqlClient.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
