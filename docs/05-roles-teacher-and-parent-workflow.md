# Track 5: Roles, Teacher Workflow & Parent Access

## 1. User Roles & Permissions
The system intentionally keeps roles flat and simple—just **3 roles** with no sub-admin tiers:

| Role | Responsibilities & Permissions |
| :--- | :--- |
| **Admin (Founder — 1 account)** | Creates courses, batches, and teacher accounts; manages the approved email allowlist for Google Sign-In; assigns teachers to courses/batches; writes the story world bible. |
| **Teacher** | Manages assigned courses and batches; creates/edits lessons, missions, quizzes, and pause questions; marks attendance; reviews & approves student submissions; manually unlocks chapters; awards bonus XP/coins/badges; toggles batch leaderboard. |
| **Student** | Views assigned courses/batches; customizes avatar; watches theory videos; takes quizzes; submits hands-on mission work; earns XP/coins/badges; sends preset reactions. |

---

## 2. Teacher Mission Creation Workflow
Designed to be fast and structured—**no complex visual node editor**:
- **Step-by-Step Form**:
  1. **Story Details**: Fill mission story template (chapter title, beat, bilingual intro/outro — optionally AI-drafted).
  2. **Physical Class Task**: Description and instructions for the hands-on build/circuit.
  3. **Theory Video**: Paste unlisted YouTube URL + add **timestamped pause questions**.
  4. **Quiz**: Add multiple-choice questions, pass mark, and mascot hints.
  5. **Rewards**: Set XP, coins (Phase 2), and any unlockable badge/item.
- **Drafts & Preview**: Teachers can **save as draft** at any step and **preview** the mission as a student before publishing.

---

## 3. Teacher Dashboard (Class Overview)
Each teacher gets a unified **one-page class overview per batch**:
- **"Needs Attention" Box**: Surfaces pending mission submissions, students with multiple failed quiz attempts, and absent/falling-behind students right at the top.
- **Visual Roster**: Shows each student's cartoon avatar, current mission stop, quiz attempt counts, and attendance status.
- **One-Click Actions**:
  - **Approve Submission** (with marks + written feedback) → automatically unlocks next mission.
  - **Mark Absent** (flags missed physical class so student enters catch-up flow).
  - **Manual Unlock / Override** (unlocks a mission immediately regardless of quiz/submission state).

---

## 4. Teacher Awards (Phase 2)
Teachers can reward effort, teamwork, or physical class excellence directly from the class view:
- Grant **bonus XP** or **bonus coins**.
- Award **preset badges** with an optional personal message.
- **Gift avatar items** to individual students.

---

## 5. Parent Access (Phase 3)
- **No Parent Login**: Parents do not need to register or remember passwords.
- **Read-Only Report Link**: Each student has a private, shareable read-only report link generated for parents.
- **What the Parent Report Shows**:
  - Student's cartoon avatar & current level
  - Missions completed & current chapter progress
  - Quiz results
  - Teacher feedback & marks
  - Earned badges & course certificates
  - Physical class attendance record
- **Explicitly Excluded**: **No leaderboard rank** is shown on the parent report to avoid unhealthy comparison pressure.

---

## 6. Notifications
- **In-App Notifications (v1)**: Mission unlocked, submission approved/feedback received, teacher awards, new chapter available.
- **WhatsApp / SMS Reminders (Phase 4)**: Automated reminders for students and parents (e.g., upcoming class, pending theory video, unsubmitted hands-on mission).
