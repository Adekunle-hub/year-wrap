# Shared contracts

`storyboard.schema.json` is the single source of truth for the storyboard shape
produced by `services/backend` (Pydantic models in `app/schemas/storyboard.py`)
and consumed by:

- `services/renderer` — the final MP4 export (`remotion/types.ts`), kept in
  sync with this file by hand; no codegen wired up yet — see TASKS.md.
- `apps/web` — intended for the Remotion Player live preview once that page
  is built; there is no `apps/web/lib/storyboard-types.ts` yet (no preview
  page exists in this build — see TASKS.md Phase 6), so right now there are
  two hand mirrors (this schema and `services/renderer/remotion/types.ts`),
  not three.

Scene `type` and `animation` are both closed enums: the AI Story Director may
only pick from these values, never emit markup or code. This is the
enforcement point for PRD section 25 "Do not allow AI-generated executable
animation code."

Keeping three hand-written mirrors of one JSON Schema is a known rough edge —
see TASKS.md "Known gaps" for the follow-up (generate the TS types from the
schema, or generate the schema from the Pydantic model, instead of hand
mirroring three times).
