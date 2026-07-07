# Prompt Battle — To-Do List

## 📋 High Priority / Next Steps

*   [x] **Refactor Topic/Task Selection:**
    *   Change task selection logic to be purely random and client-side.
    *   Generate funny template-based prompts by combining lists of characters, scenarios, user groups, topics, adjectives, and concepts.
    *   Involve no LLM execution for challenge generation, removing network latency and timeout risks.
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
*   [ ] **Clear Prompt Input on New Round:**
    *   Ensure the prompt input text box is completely cleared when entering a new prompting phase (currently carrying over the last entry).
*   [ ] **Investigate and Fix Voting Logic:**
    *   Debug the voting phase logic where players are unable to vote correctly or rounds behave as if there is a new player.
*   [ ] **Multiplayer Processing Progress Visibility:**
    *   Ensure all players see real-time progress indicators of which prompt is currently processing, not just the host or the first submitter.
*   [ ] **Parallel Prompt Processing (Concurrently):**
    *   Modify sequential host processing loop to dispatch LLM API requests concurrently (`Promise.all`), letting the backend/local server queue them naturally.
*   [ ] **Automatic LLM Error Retry:**
    *   If a prompt execution fails (due to timeout, API error, empty response, or malformed SVG/HTML syntax), automatically retry the request (up to 2 times) before showing an error result.
*   [ ] **LLM Reasoning Hard Limits & Budgets:**
    *   Implement a hard limit/budget on reasoning tokens (e.g. using `max_completion_tokens`).
    *   Encode a re-send option that captures and passes back reasoning traces in subsequent prompts if needed.
*   [ ] **Play Again / Replay Button:**
    *   Add a button at the final leaderboard screen allowing the host to start a new game/round with the same room ID and the same group of players.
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
*   [ ] **Real-time Host Preview:** Let the host see drafts/prompts as players type them.
