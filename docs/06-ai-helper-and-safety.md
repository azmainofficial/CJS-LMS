# Track 6: AI Helper & Child Safety Guidelines

## 1. Student-Side Mascot AI Helper (Phase 4)
Built as part of the Phase 4 **Python / FastAPI** service and presented through the robot mascot persona.

### Core Capabilities
- **Bilingual Support**: Answers student questions naturally in **Bengali and English**.
- **Age-Appropriate Tone**: Explains STEM concepts simply and encouragingly for ages **8–14**.
- **Lesson-Scoped Context**: Grounded strictly in the current course and mission topic (electronics, robotics, IoT, coding concepts from that lesson).

### Pedagogical & Safety Guardrails
| Rule | Enforcement |
| :--- | :--- |
| **Lesson Topics Only** | Politely declines off-topic questions and steers the student back to the mission. |
| **Hints, Never Quiz Answers** | Never gives away direct quiz answers; provides step-by-step hints and conceptual nudges instead. |
| **Daily Message Limit** | Per-student daily cap to prevent overuse, keep API costs predictable, and encourage independent thinking. |
| **Zero Personal Info Collection** | Prompted and filtered never to ask for or store personal information (phone numbers, addresses, family details). |
| **Full Audit Logging** | Every student–mascot conversation is logged in the database for Admin/Teacher safety review. |

---

## 2. Internal AI Usage (Content Authoring)
- **Story Scene Drafting**: Assists in turning the founder's world bible + teacher's mission template into bilingual chapter dialogue.
- **Avatar Catalog Expansion**: Assists in generating new avatar accessory layers aligned to the illustrator's style guide.
- **Scope Boundary**: No teacher-side conversational AI assistant is requested.

---

## 3. Platform-Wide Child Safety & Privacy
Because the platform serves children aged 8–14, safety is built into the product architecture from Version 1:
- **Closed Enrollment (No Public Signups)**: Accounts cannot be created publicly. Only emails explicitly added to the **Admin-approved allowlist** can sign in via Google Sign-In.
- **No Student-to-Student Messaging**: Zero free-text chat, DMs, or public comments. Only safe **preset reactions/stickers** are allowed.
- **No Addictive Dark Patterns**: No daily streak punishment, no login-only rewards, and no real-money monetization/purchases for avatar items.
- **Healthy Competition Controls**:
  - Leaderboards are batch-only, show Top 5 + own rank, and can be disabled per batch by the teacher.
  - Parent reports omit leaderboard rank entirely.
- **Moderated Media Uploads**: Student photo/video mission submissions are visible only to the student, their assigned teacher, and the admin—never shared publicly.
