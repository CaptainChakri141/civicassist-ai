# CivicAssist AI V2.0

**An accessible, mobile-friendly, multilingual citizen assistance platform bridging the gap between government welfare programmes, educational scholarships, and citizens in Telugu, English, and Hindi.**

- **Live Deployment (GitHub Pages):** https://captainchakri141.github.io/civicassist-ai/
- **Repository:** https://github.com/CaptainChakri141/civicassist-ai

> [!IMPORTANT]
> CivicAssist AI is a **citizen guidance platform**, **not** an official government portal. Automated eligibility evaluations and AI explanations are informational only; final eligibility and approvals are determined exclusively by the relevant government authority.

---

## Core Three-Service Architecture (V2.0)

CivicAssist AI V2.0 focuses cleanly on **three primary citizen-facing services** with an uncluttered responsive UI and mobile bottom tab navigation:

1. **Government & Welfare Schemes (`/schemes`)**
   - Covers **8 normalized beneficiary sectors** across **36 verified Central & Andhra Pradesh schemes**: Farmers & Agriculture, Education & Students, Housing & Household, Healthcare & Medical, Senior Citizens & Social Security, Women & Child Welfare, Employment & Skills, and Financial Inclusion.
   - Natural-language search, Central/State/Joint filter, Benefit Type & Application Status filters, voluntary personalized eligibility evaluation (`Potentially eligible` / `Potentially not eligible` / `More information required` with satisfied/unsatisfied/missing breakdown), side-by-side **Scheme Comparison**, PM-KISAN standardized detail view, official source references, and citizen feedback reporting.
2. **Educational Assistance (`/education`)**
   - Covers School, Intermediate, Diploma, UG, PG, Professional, Merit-Based, Need-Based, and Fee Reimbursement programmes backed by the same centralized knowledge base.
   - Student Profile evaluation, Scholarship Detail Page with verified deadlines (or explicit verification notice), and interactive Required Document Checklist.
3. **Local Language AI Assistant (`/assistant`)**
   - Multi-turn conversational RAG assistant in **Telugu (`te-IN`, default)**, **English (`en-IN`)**, and expandable **Hindi (`hi-IN`)**, preserving context across turns and language switches.
   - Optional Web Speech voice input & text-to-speech playback with full text fallbacks.
   - **Integrated Document Understanding** inside the assistant: upload PDF, JPG, or PNG government notices/circulars (or paste text), extract eligibility/documents/dates/steps with citations, and ask follow-up questions.

### Protected Administrative Console (`/admin`)
- Role-based access (`reviewer` / `administrator`) via Supabase Auth & RLS.
- Add/edit scheme & scholarship records in the centralized knowledge base, verify official sources, mark outdated entries, review citizen feedback, monitor `ai_error_logs`, and inspect append-only `audit_logs`.

---

## Tech Stack & Project Structure

- **Frontend:** React 19, TypeScript (`strict`), Vite 8, Tailwind CSS v4, React Router, `i18next` + `react-i18next`, Zod, Lucide React, `vite-plugin-pwa`.
- **Backend:** Supabase (PostgreSQL, Auth, Private Storage, Deno Edge Functions `ai-assistant`, `document-simplifier`, `admin-actions`).
- **Testing:** Vitest + React Testing Library + Playwright E2E.

---

## Environment Configuration

Copy `.env.example` to `.env.local`:

```bash
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_APP_ENV=development
```

Set the LLM API key **exclusively on the server** inside Supabase Edge Function secrets (never prefix with `VITE_`):

```bash
supabase secrets set GEMINI_API_KEY=your-google-gemini-api-key
```

---

## Database Setup & Deployment

1. **Apply PostgreSQL migrations (`0001`–`0004`) & seed data:**
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   supabase db execute --file supabase/seed/knowledge_base_seed.sql
   ```
2. **Deploy Edge Functions:**
   ```bash
   supabase functions deploy ai-assistant
   supabase functions deploy document-simplifier
   supabase functions deploy admin-actions
   ```
3. **Local Development & Verification:**
   ```bash
   npm install
   npm run dev      # http://127.0.0.1:5173
   npm run lint     # oxlint
   npm test         # Vitest unit & integration tests
   npm run build    # TypeScript check + Vite production bundle + PWA SW
   ```
4. **Live Hosting & GitHub Pages:**
   - **Live URL:** https://captainchakri141.github.io/civicassist-ai/ (automatically built & deployed via `.github/workflows/deploy.yml` on pushes to `main`).
   - Optional Full-Stack Mode: Host on **Vercel**, **Netlify**, or **GitHub Pages** with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` backed by **Supabase**.
