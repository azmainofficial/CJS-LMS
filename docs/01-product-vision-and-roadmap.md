# Track 1: Product Vision, Scope & Build Roadmap

## 1. Overview
**Creative Juniors LMS** is an interactive, story-driven, animated web-based Learning Management System built for **Creative Juniors**—a STEM education company teaching students aged **8–14** across offline and online batches.

Rather than feeling like a traditional classroom portal (such as Google Classroom), the student experience is designed to feel like **Duolingo**: playful, colorful, guided by a cartoon robot mascot, built around a visual story path, and full of rewarding micro-celebrations.

---

## 2. Target Audience & Scale
- **Users**: Exclusively enrolled Creative Juniors students (offline + online batches), teachers, and 1 admin (founder). This is **not** a public self-signup platform.
- **Age Group**: 8–14 years old.
- **Expected Scale (Year 1)**: 200–500 active students.
- **Devices & Connectivity**: Accessed primarily on home or office Wi-Fi using **mobile phones and laptops** (mobile-first responsive web design).
- **Languages**: **Bengali and English equally**, with a persistent language toggle available on every page.

---

## 3. Pilot Courses (Initial Launch Content)
The first two real courses to load and test with students:
1. **Robotics for Juniors**
2. **IoT and Advanced Robotics Level 1**

---

## 4. Constraints & Operating Principles
| Constraint | Decision |
| :--- | :--- |
| **Builder** | Solo founder with AI coding/planning tools |
| **Time Commitment** | ~5–10 hours per week (alongside job and studies) |
| **Timeline** | No fixed deadline — quality and student experience over speed |
| **Monthly Budget** | Under \$20/month total (hosting, database, storage; \$0 for video via unlisted YouTube) |
| **Public Website Scope** | Build **only the LMS** for now; link to `beta.creativejuniors.com` later (handled separately) |

---

## 5. Phased Build Roadmap
To keep real students using the platform early while working 5–10 hours/week, features are strictly phased.

### Phase 1 — Version 1 (Core MVP)
> **Goal**: Make the core learning loop feel amazing, alive, and reliable for the two pilot courses.
- **Auth & Roles**: Google Sign-In with an admin-approved email allowlist (Admin, Teacher, Student).
- **Bilingual UI**: Bengali & English toggle on every page.
- **Core Learning Loop**:
  - Story map with a path of stops (+ simple list view fallback).
  - Pre-recorded theory videos (unlisted YouTube) with teacher-configured timestamp pause questions.
  - Interactive quizzes with unlimited retries, mascot hints, and shuffled questions.
  - Hands-on mission submission (text + photo/video upload).
  - Teacher approval & manual unlock/override flow.
- **Avatar Basics**: Layered 2D cartoon avatar with free starter set and wide skin tone/hair options.
- **Basic Rewards**: XP progression, levels, and simple badges.
- **Simple Animations**: Idle animations, mascot reactions, and mission unlock celebrations.
- **Teacher Tools (v1)**: Step-by-step mission creation form (with preview and draft saving) + basic class overview.

### Phase 2 — Teacher Polish & Avatar Economy
- Full **Teacher Dashboard** polish ("Needs Attention" box, one-click approve / mark absent / unlock).
- **Coin Economy & Avatar Shop**: Earn coins strictly through learning; spend coins on XP/chapter-unlocked avatar items.
- **Teacher Awards**: Teachers can gift avatar items, award bonus XP/coins, and send preset badges with an optional note.
- **Expanded Avatar Catalog**: Additional items expanded from illustrator's style guide with AI assistance.

### Phase 3 — Social, Parents & Mini-Activities
- **Per-Batch Leaderboard**: Top 5 + student's own rank, teacher toggle (on/off), plus **class team goals**.
- **Student Preset Reactions**: Safe, sticker-style reactions (no chat or comments).
- **Parent Report Page**: Read-only shareable link (no login) showing avatar, missions, quiz results, teacher feedback, badges, certificates, and attendance (no leaderboard rank).
- **Interactive Mini-Activities**: Matching, sequencing, and label-the-picture (teacher-created via form).
- **Course Certificates** & **Gentle Weekly Activity Bonus**.

### Phase 4 — AI, Notifications, Voice & Simulators
- **Python / FastAPI Service**: Dedicated backend service for AI and reporting.
- **Mascot AI Helper**: Lesson-scoped, bilingual Q&A helper with hints-only guardrails and logging.
- **WhatsApp / SMS Reminders**: Automated notifications for students and parents.
- **Mascot Voice**: Audio voice lines for the robot mascot in Bengali & English.
- **Richer Animations & 3D Upgrade**: Evolving 3D robot (new parts, colors, antennas, wheels as XP grows) and optional 3D avatar upgrade.
- **In-Browser Simulators**: Block coding, Arduino/ESP32, and text coding tailored to course and age group.
