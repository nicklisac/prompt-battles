# Prompt Battle — To-Do List

## 📋 High Priority / Next Steps

*   [ ] **Refactor Topic/Task Selection:**
    *   Change task selection logic to be purely random.
    *   Implement "LLM Generation Ahead of Time" feature:
        *   Create a script/tool for the host to generate a batch of task ideas (50+ prompts) using the configured LLM before starting.
        *   Cache/store these generated tasks in local memory/state.
        *   Select tasks dynamically on the fly during game rounds.
*   [ ] **LLM Response Streaming & Progress Feedback:**
    *   Enable `"stream": true` in LLM API calls.
    *   Use browser `ReadableStream` reader to capture chunks on the fly.
    *   Distinguish between "Thinking" and "Building" states:
        *   Detect `delta.reasoning_content` (for DeepSeek/Qwen) vs `delta.content` chunks.
        *   Parse inline `<think>...</think>` tags for open-source reasoning models.
    *   Implement throttled status broadcasting (every ~300-500ms) over Supabase so all players see real-time progress indicators (e.g. "Player A's model is thinking..." -> "building...").
*   [ ] **Result Downloading Feature:**
    *   Add a "Download" button to each result card in the results and voting phases.
    *   Detect content type and save files accordingly:
        *   `html` -> Download as `.html` file.
        *   `svg` -> Download as `.svg` file.
        *   `text` -> Download as `.txt` file.
*   [ ] **Real-world Deployment Preparation:**
    *   Create a new active Supabase project.
    *   Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` env variables.
    *   Deploy to Vercel (verify localhost exemption from Mixed Content blocking works for local model inference).

## 🚀 Post-MVP Features

*   [x] **URL-Based Room Joining:** Support `/ABC123` URLs so host can share a single link. App reads URL path on load, pre-fills room code, and skips to name entry. Persist player ID in localStorage so re-joining after tab close reconnects as same player.
*   [ ] **Host Custom Name:** Allow the host to enter their own name instead of getting a random one on the create game screen.
*   [ ] **QR Code Integration:** Add a QR code on the lobby screen for quick joining on mobile.
*   [ ] **Sound Effects:** Add audio cues for transitions (e.g., when the timer runs low, voting starts, or scores are shown).
*   *   [ ] **Custom Tasks:** Allow the host to write custom tasks in the lobby.
*   [ ] **Persistent Leaderboards:** Track wins/losses across multiple matches.
*   [ ] **Spectator Mode:** Allow additional players to join and vote without submitting prompts.
*   [ ] **Freeform Lobby Chat:** Let players chat while waiting for the game to start.
*   [ ] **Parallel Prompt Processing:** Process all player prompts concurrently to speed up round times (for fast endpoints).
*   [ ] **Real-time Host Preview:** Let the host see drafts/prompts as players type them.
