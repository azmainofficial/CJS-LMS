import type { BadgeCategory } from "@/db/schema/enums";

export type BadgeSeed = {
  code: string;
  category: BadgeCategory;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  iconKey: string;
  sortOrder: number;
};

/**
 * Seeded badge catalog (docs/08-v1-architecture-blueprint.md §5.9).
 * `code` is stable and never renamed. Milestone badges are evaluated
 * server-side after approval; teacher badges are awarded from the class overview.
 */
export const BADGE_SEED: BadgeSeed[] = [
  {
    code: "first_steps",
    category: "milestone",
    titleEn: "First Steps",
    titleBn: "প্রথম পদক্ষেপ",
    descriptionEn: "Completed your first approved mission.",
    descriptionBn: "তোমার প্রথম মিশন অনুমোদিত হয়েছে।",
    iconKey: "footprints",
    sortOrder: 1,
  },
  {
    code: "rising_builder",
    category: "milestone",
    titleEn: "Rising Builder",
    titleBn: "উদীয়মান নির্মাতা",
    descriptionEn: "Five missions approved — you're building momentum!",
    descriptionBn: "পাঁচটি মিশন অনুমোদিত — তুমি দারুণ এগিয়ে যাচ্ছ!",
    iconKey: "trending-up",
    sortOrder: 2,
  },
  {
    code: "circuit_master",
    category: "milestone",
    titleEn: "Circuit Master",
    titleBn: "সার্কিট মাস্টার",
    descriptionEn: "Ten missions approved. Circuit master in the making!",
    descriptionBn: "দশটি মিশন অনুমোদিত। তুমি এখন সার্কিট মাস্টার!",
    iconKey: "cpu",
    sortOrder: 3,
  },
  {
    code: "course_champion",
    category: "milestone",
    titleEn: "Course Champion",
    titleBn: "কোর্স চ্যাম্পিয়ন",
    descriptionEn: "Completed every published mission in a course.",
    descriptionBn: "একটি কোর্সের সব প্রকাশিত মিশন তুমি শেষ করেছ।",
    iconKey: "trophy",
    sortOrder: 4,
  },
  {
    code: "star_builder",
    category: "teacher",
    titleEn: "Star Builder",
    titleBn: "তারকা নির্মাতা",
    descriptionEn: "Awarded by your teacher for stellar work.",
    descriptionBn: "অসাধারণ কাজের জন্য শিক্ষক কর্তৃক প্রদত্ত।",
    iconKey: "star",
    sortOrder: 5,
  },
  {
    code: "team_player",
    category: "teacher",
    titleEn: "Team Player",
    titleBn: "দলগত খেলোয়াড়",
    descriptionEn: "Awarded by your teacher for helping your teammates.",
    descriptionBn: "সতীর্থদের সাহায্য করার জন্য শিক্ষক কর্তৃক প্রদত্ত।",
    iconKey: "users",
    sortOrder: 6,
  },
  {
    code: "great_question",
    category: "teacher",
    titleEn: "Great Question",
    titleBn: "দারুণ প্রশ্ন",
    descriptionEn: "Awarded by your teacher for asking a great question.",
    descriptionBn: "দারুণ প্রশ্ন করার জন্য শিক্ষক কর্তৃক প্রদত্ত।",
    iconKey: "message-circle-question",
    sortOrder: 7,
  },
  {
    code: "never_give_up",
    category: "teacher",
    titleEn: "Never Give Up",
    titleBn: "কখনো হাল ছাড়ো না",
    descriptionEn: "Awarded by your teacher for persistence.",
    descriptionBn: "লেগে থাকার জন্য শিক্ষক কর্তৃক প্রদত্ত।",
    iconKey: "flame",
    sortOrder: 8,
  },
];
