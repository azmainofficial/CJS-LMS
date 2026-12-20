# Track 7: Technical Architecture & Infrastructure

## 1. Finalized v1 Tech Stack (\$0/month Launch Architecture)
All core technical decisions are finalized for a **solo builder** working **5–10 hours/week**, starting at **\$0/month** on free tiers with a clean 1:1 migration path to a self-hosted VPS (<\$20/month) when needed:

| Layer | Finalized Decision | Notes |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router) + React + TypeScript** | Unified frontend + API routes/Server Actions; mobile-first responsive UI. |
| **Hosting (v1)** | **Vercel Free Tier (\$0/mo)** | Zero-ops GitHub deploys for v1. Portable to VPS + Coolify/Docker later. |
| **Database (v1)** | **Neon PostgreSQL Free Tier (\$0/mo)** | Standard PostgreSQL; works on Vercel + local PC without Docker/local Postgres. Migrates 1:1 to self-hosted VPS PostgreSQL later by changing `DATABASE_URL`. |
| **ORM** | **Drizzle ORM** | Lightweight, pure TypeScript, SQL-first schema & migrations. |
| **Authentication** | **Auth.js / NextAuth v5** | Google Sign-In for Admin, Teacher, and Student — strictly gated by an Admin-approved email allowlist table. |
| **UI & Animations** | **Tailwind CSS + shadcn/ui + Framer Motion** | Playful Duolingo-like theme, accessible components, lightweight v1 idle/reaction/celebration animations. |
| **Bilingual (i18n)** | **`next-intl` (cookie toggle) + `_en` / `_bn` DB columns** | Clean URLs, instant EN/BN toggle on every page, straightforward Drizzle queries and teacher forms. |
| **Theory Videos** | **Unlisted YouTube + IFrame Player API** | \$0 streaming cost. Custom overlay enforces **soft-lock pause points** (pauses at teacher timestamps; snaps back if student scrubs past unanswered checkpoints). |
| **Student Uploads** | **Cloudflare R2 (10 GB Free Tier, \$0 egress)** | Direct presigned uploads for hands-on mission submissions: compressed photos (**<= 5 MB**) and short videos (**<= 25 MB**). |
| **Future Service (Phase 4)** | **Python + FastAPI** | **No Python in v1.** Added in Phase 4 for Mascot AI Helper, parent reports, and WhatsApp reminders. |
| **Public Site Link** | Standalone LMS domain/subdomain | Linked to `beta.creativejuniors.com` later (public marketing site maintained separately). |

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Student / Teacher / Admin Browser (Mobile & Laptop)"]
        UI["Next.js App (React + TS + Tailwind + shadcn/ui + Framer Motion)\nBilingual EN/BN (next-intl) | Story Map | 2D Avatar Renderer"]
        YT["Embedded YouTube Player (IFrame API)\n+ Soft-Lock Pause-Point Quiz Overlay"]
    end

    subgraph Cloud["$0/mo v1 Hosting (Portable to VPS Later)"]
        NEXT["Next.js Server on Vercel\nAuth.js v5 (Google OAuth + Allowlist)\nDrizzle ORM | Mission / Quiz / Submission APIs"]
        PG[("Neon PostgreSQL (Free Tier)\n1:1 Portable to Self-Hosted VPS Postgres")]
    end

    subgraph External["Free-Tier External Services"]
        GOOGLE["Google OAuth 2.0"]
        YOUTUBE["YouTube (Unlisted Videos)"]
        R2["Cloudflare R2 (10 GB Free)\nPhotos <= 5 MB | Videos <= 25 MB"]
    end

    subgraph Phase4["Phase 4 Microservice"]
        FASTAPI["Python FastAPI Service\nMascot AI Helper + Reports + WhatsApp"]
    end

    UI <--> NEXT
    YT <--> YOUTUBE
    UI -- "Presigned Upload" --> R2
    NEXT <--> PG
    NEXT <--> GOOGLE
    NEXT <--> R2
    NEXT -.-> FASTAPI
    FASTAPI -.-> PG
```

---

## 3. Local Development Environment (Verified)
Detected on the development Windows PC:
- **Node.js**: `v26.13.0` (Ready)
- **npm**: `11.20.0` (Ready)
- **Git**: `2.56.0` (Ready)
- **Docker / Local PostgreSQL**: Not installed — not required for v1 since **Neon PostgreSQL Free Tier** connects directly over SSL via `DATABASE_URL`.

---

## 4. External Accounts Needed Before First Run
To run locally and deploy v1 at **\$0/month**, we will only need free-tier credentials for:
1. **Neon** (`DATABASE_URL`) — Free PostgreSQL database.
2. **Google Cloud Console** (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`) — Google Sign-In OAuth client.
3. **Cloudflare R2** (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`) — Free 10 GB object storage for student mission uploads.
4. **Vercel** — Free hosting connected to the GitHub repository.
