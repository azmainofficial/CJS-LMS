# Track 3: Learning Loop & Curriculum Flow

## 1. The Core Mission Cycle
Every mission follows a fixed, repeatable 5-step sequence connecting offline/live instruction with online reinforcement:

```mermaid
flowchart LR
    A["1. Physical / Live Class"] --> B["2. Theory Video + Pause Qs"]
    B --> C["3. Interactive Quiz"]
    C --> D["4. Hands-on Mission Submission"]
    D --> E["5. Teacher Approval -> Next Chapter Unlocks"]
```

1. **Physical (or Live) Class**: Students learn concepts and start hands-on building/wiring with their teacher in class.
2. **Theory Video Task**: Students watch a pre-recorded theory video (recorded by teachers via phone/screen and hosted free as an **unlisted YouTube video**).
   - **Interactive Pause Points**: Videos pause at teacher-defined timestamps to display a quick comprehension question before continuing.
   - **Completion Rule**: Students must watch the full video and answer pause questions.
3. **Short Quiz**: Immediately follows the video to check understanding.
   - **Pass Mark**: Automatic grading; passing marks the quiz complete.
   - **Failed Attempts**: Unlimited retries with **mascot hints** and **shuffled questions**. Teachers can view attempt counts per student.
4. **Hands-On Mission Submission**: A practical physical task done in class or at home (e.g., build a robot, wire a circuit).
   - **Submission Format**: Simple text answer + **photo or video upload**.
5. **Teacher Approval & Unlock**:
   - Quiz passes automatically, but **teacher approval of the submission** is what unlocks the next mission/chapter.
   - **Teacher Override**: Teachers can manually unlock a mission for any student at any time.

---

## 2. Batch Pacing & Edge Cases
- **Cohort/Batch Pacing**: Students sit in a class/batch and progress together week by week, with teachers controlling chapter availability.
- **Fast Students**: Receive optional **bonus challenges** so they stay engaged without racing too far ahead of the batch.
- **Stragglers / Late Students**: Can catch up at their own pace without being locked out of previous chapters.
- **Missed Physical Class**:
  - Teacher marks the student **absent** in one click.
  - The absent student catches up by watching the theory video, completing the quiz, and submitting the hands-on task later for approval.

---

## 3. Course & Mission Navigation
- **Primary View (Story Map)**: A Duolingo-style visual path of numbered chapter stops winding through the course's region, showing locked, current, and completed states.
- **Fallback View (List View)**: A clean, simple list view of all missions for quick scanning, accessibility, or slow connections.

---

## 4. Mini-Activities (Phase 3)
Interactive, non-video practice activities created by teachers using a simple form:
- **Matching** (e.g., match electronic component to its function).
- **Sequencing** (e.g., put robotics assembly or logic steps in order).
- **Label-the-Picture** (e.g., identify pins on an Arduino/ESP32 or parts of a robot).

---

## 5. In-Browser Simulators (Post-v1 / Phase 4)
Skipped completely in Version 1 to stabilize the core LMS first. Planned for later integration based on course and age group:
- **Block Coding** (younger students / introductory robotics).
- **Arduino / ESP32 Circuit & Code Simulation** (IoT & Advanced Robotics).
- **Text Coding** (older students / advanced tracks).
