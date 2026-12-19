# Autark desktop – style

The app's look comes from the theme tokens in `src/ui/styles/tokens.css` (light, dark and the person's own themes,
AF-008). Components use tokens only – no hard-coded colors. This file lists what each area uses; add to it when a
screen's look changes.

## Base (all screens)

| What | Token / value |
|---|---|
| Font | `--font` (UI), `--mono` (paths, SHAs, code) |
| Text | `--text`; secondary `--secondary`; quiet `--muted` |
| Surfaces | `--surface` (cards), `--field` (inputs, composers), `--sidebar` |
| Lines | `--line`; on hover `--elevated-line` |
| States | hover `--hover`, selected `--selected`, focus ring `--focus` (2 px) |
| Signals | `--warn` (changes), `--danger` (missing / destructive), `--success`, `--update` (drop target) |
| Radii | `--r-sm` rows, `--r-md` drop outlines, `--r-lg` cards, `--r-composer` composers |
| Shadows | `--shadow-composer` for composers |
| Row text | `.row-title` 14/20, `.row-preview` 12/18 muted (chat.css) |

## Projects (AF-018) – `src/ui/styles/projects.css`

- **Rail / phone tab:** icon `folders` (assets/icons/folders.svg), after Chats.
- **Sidebar list:** rows min-height 48 px, padding 0 8 px, radius `--r-sm`; folder icon 16 px in `--secondary`;
  pin 12 px `--muted`; changed-files badge 18 px high, radius 9 px, `--warn` on 18 % `--warn`. Sessions of the open
  project indent 22 px with a 1 px `--line` guide, 13 px text, a 6 px `--muted` dot (spinner while working).
- **Drop target:** 2 px dashed `--update` at 60 %, offset −6 px, radius `--r-md`.
- **Start page:** column max 640 px, padding 48/24 px; title 24/32 600; lead 14/22 `--secondary`; cards in a grid
  `minmax(240px, 1fr)`, gap 12 px, max 880 px; card padding 14/16 px, 1 px `--line`, radius `--r-lg`, `--surface`.
- **Project page:** column max 760 px, gap 20 px, padding 24 px. The session field is the page's focus: `--field`,
  1 px `--line` (focus: `--focus`), radius `--r-composer`, `--shadow-composer`, 16/24 text, min 96 px high, a primary
  "Start session" button. Facts as a 110 px label column (`--secondary`) and a value column, 13/20.
- **Narrow (≤ 640 px):** paddings 16 px, facts stack in one column.
- **Agents and side chat (AF-020):** an "Agents" section on the page – rows radius `--r-sm` (hover `--hover`, the
  chatting one `--selected`), avatar 28 px with its status, name 13/18 600, line 12/16 `--muted`, then two small icon
  cells: crown (lead; pressed in `--update`) and agent page. The lead comes first with a "Lead" pill: 18 px high,
  radius 9 px, crown 12 px, 11 px 600 `--update` on 16 % `--update`. Beside the page the side chat: width
  clamp(360 px, 46 %, 560 px), 1 px `--line` on its left, a 52 px top line (avatar, name with the pill, status line,
  "Open as full chat"), then the chat column (messages, composer) like the chat view. A main zone under 760 px stacks
  the chat under the page (45 % / 55 %); the phone has no side chat – an agent opens its 1:1.

## Agent directory (AF-017) – `src/ui/styles/agent-directory.css`

- **Place:** `#/team`'s main page (desktop; the org chart stays in the sidebar, with an "All agents" row on top), a tab
  "All agents" beside "Org chart" on the phone. Column max 980 px, padding 24/clamp(16 px, 4vw, 40 px).
- **Head:** title 20/28 600 with the count in `--muted`; lead 13/20 `--secondary`; search 36 px high, 1 px `--line`,
  radius `--r-md`; filter chips 28 px, radius 14 px, pressed = `--text` fill on `--surface` text; Group by as 28 px
  segments (pressed `--selected` + `--shadow-raised`).
- **Rows:** one bordered list per group (1 px `--line`, radius `--r-lg`), rows min 72 px, grid avatar 36 px · name/role/
  status · project/team/hired · actions. A new hire: row tinted 7 % `--update`, an 18 px `--update` "New" pill. Status
  dot 7 px: working `--success`, waiting `--warn`, error `--danger`, idle `--muted`. Project as a 22 px pill (dashed
  and `--muted` for "No project"). Buttons `.button.small` (28 px, 12 px text). ≤ 860 px: meta and actions move under
  the name.
- **"New agent" card in the chat:** 1 px `--line` with a 3 px `--update` left edge, radius `--r-lg`, avatar 36 px,
  kicker "New agent:" in `--update` 12 px 600, facts 12/18 `--secondary`, actions on the right (below on the phone).
- **Agent names as links:** in messages underlined in `--update`, 600; in Team activity and the agent tree only a
  hover underline in `--update`.

## Dictation countdown (AF-017, Autark-Plus#18)
- **Chip:** over the composer's action-row spacer, 42 px from the left (after Plus), absolute so no cell moves; 26 px
  high, radius 13 px, padding 0 10/0 8 px, 1 px `--line`, `--surface`, 12 px `--secondary` ("Sending · Cancel");
  hover `--text` on `--hover`. A 2 px `--focus` bar along its bottom shrinks to zero in 2 s (none with reduced motion).
- **Mic while a take runs (chat composer):** the 36 px cell shows `check` (Done) instead of `stop`; Send stays enabled.

## Title row – one browser button – `src/ui/shell/WindowBar.tsx`, `src/ui/styles/shell.css`

- The title row has **one** browser button: the `globe` icon (18 px) in the frame's 32 px cell at the right end, right before the feedback cell (`.frame-workspace-cell`, same place on every page; no other cell moves).
- In a chat it is **Chat tabs** (`data-cell="browser"`): it opens and closes the chat's tabs, shows as pressed while they are open, and gets a dot when an agent's new tab is waiting. The chat header no longer has its own globe; only Call stays next to the title.
- On other pages it shows and hides the global browser pane (`data-cell="workspace"`, "Show/Hide browser").
- One browser at a time: in a chat, opening the chat's tabs closes a global pane that was opened elsewhere.
- The `browsers` icon is gone from the title row.

## Schedules (#20) – `src/ui/styles/schedules-tab.css`
- Destination "Schedules" (icon `alarm`) sits between Projects and Team in the rail and as a phone tab; its pages follow the Projects tab's layout (sidebar list, start page with cards, page with a 680 px column).
- Sidebar row: 16 px kind icon, title (`.row-title`), rule in words and next run (`.row-preview`, muted); a paused row's title is `--muted`; the open row uses `--selected`, hover `--hover`.
- Start page and cards: same tokens as the Projects cards (`--surface`, `--line`, `--r-lg`, hover `--hover` / `--elevated-line`).
- Form: one column, 14 px gaps, labels 13 px `--secondary`, the rule fields reuse the composer's `.schedule-bar` rules (rows wrap here); the line above Save is `--muted`, errors `--danger`.
- Page: title 24/32 semibold, facts as a two-column list (90 px label), history rows 13/20 with a 1 px `--line` rule; outcome `failed` is `--danger`, `skipped` and `ended` are `--warn`. A routine's run ends in a 12 px text button "Task" ("Open task" when skipped) at the row's right edge that opens the task in Work.
- Kind "For me" (a timer – the person's own reminder): no agent, chat or Important; the text field reads "Remind me of".
- Phone (≤ 640 px): 16 px side padding, facts stack.

## Report issue (Autark-Plus) – `src/ui/feedback/IssuePreview.tsx`, `src/ui/styles/feedback.css`
- Where: under the result line of the feedback form (a saved report that did not go to the team) and in Settings › Feedback › Review.
- Box: 12px padding, 1px `--line` border, `--r-sm` radius, `--sidebar` background; children 8px apart.
- Head: title 13px/600 `--text` (one line, ellipsis), repository 12px `--muted` beside it.
- Labels: pills, 1px `--line`, 11px `--secondary`, 18px high.
- Body preview ("What goes out"): monospace 12/16px `--secondary`, max 160px high with its own scroll, pre-wrap.
- Ticks: the feedback checkboxes (`.feedback-check`) – "Page it happened on", "Log excerpt (warnings, redacted)"; both off by default.
- Hint: 11/16px `--muted`; action: one primary button ("Create issue" with a GitHub app, else "Open on GitHub").
- Filed: state pill (open: `--success` on 14% of it; closed: `--muted` on 16%), repository, ghost "Open".
- Since the 0.3.16 merge the form is upstream's feedback dock (FeedbackOverlay.tsx: the frozen screenshot with paint tools, the dock at its foot). The issue box sits above the dock's result line (`.feedback-dock.done`, IssueOffer in FeedbackPanel.tsx), same box tokens as above; "Filed on GitHub." replaces the result text once filed.

## Upstream 0.3.16 merge – where Autark-Plus kept its look
- **Call (AF-015 + B-085):** the call view (CallOverlay.tsx, full and mini) stays this device's only call UI; upstream's floating call card (CallCard.tsx) is not mounted. The full view's control row gains B-085's **Camera** (`camera`) and **Screen** (`monitor`) as normal 64 px round controls (pressed = `--call-fg` fill like Mute), left of Hang up, only for the voice conversation (realtime voice sends audio only). Phone width (< 720 px): the row stays one line – each control shrinks from 72 px (button 60 px) to at least 44 px, gap 12 px (6 px and 8 px side padding under 420 px), so all six fit a 320–375 px screen. The share preview (CallShare.tsx, `.call-share`) sits in the stage under the captions: in `.call-view` it is static (position relative, top/left auto), centred, max 30vh high, radius 12 px, `--call-bg` with the `--call-edge` ring; the cut-out frame is upstream's (`--call-person`).
- **AI voice notice (upstream cb74eb12, Konrad 27.11.2026, OpenRAIL-M):** the full call view shows `AI voice (machine-generated)` as its own line under the status (`.call-ai-voice`: 12/16 px, `--call-muted`, no margin); the mini window shows it as a third line under its status (`.call-mini-ai`: 11/14 px, `--call-muted`, one line with ellipsis). Always shown, never behind a condition.
- **Call row in the chat:** upstream's card (`.call-row-card`: 36 px mark, title 14/20 600, meta 12/16 `--muted`, end 14 px 600, live in `--success`) replaces ours; Autark-Plus adds "Hide transcript" wording and, while this device's view is minimized, a ghost "Open call" text button (`.call-row-open`, `arrows-out-simple` 14 px, 12 px `--secondary`, hover `--text`) right after the Transcript toggle on the same line.
- **Live bar (AF-004 on upstream's live bar):** a split part's line comes right under its agent's line, indented 22 px with a 1 px `--line` guide at 15 px (`.live-bar-line[data-part]`, live-bar.css); nothing else of the bar changes.
- **Feedback dock (AF-003):** the "Bug | Idea" segmented control (`.segmented.feedback-kind`, 28 px) is the first cell of the dock's attachments row, before the screenshot box; the field's placeholder follows the kind. The sent toast ("Feedback sent · No. …") has a "Copy" action.
- **Composer:** action row `[+] [Access mode] [spacer] [Model] [Mic] [Send]` – upstream removed the Ultra cell (B-083); our dictation countdown chip keeps its place over the spacer. The Send cell is Stop (AF-012) while agents work; each agent's own Stop also sits at its live-bar line (upstream F21).
- **Model menu:** upstream's order (Auto, models, Older versions) then Account (AF-021), upstream's Temperature row, and our effort slider in place of the effort buttons. The chip reads "Auto" + the routed model muted when nothing is suggested, then " · account" when an account is named.
- **Setup assistant (AF-002):** our four steps (About you, Connect an AI, Connect your tools, Your first agent) in one fixed card column under "Step n of 4" (first-run.css). Upstream's choice card (ChoiceCard.tsx, `.first-run-choice*`) has no rules: its "Connect to my other PC" is our first step's "Connect to my other device". Upstream's About-you additions live in our Profile step with upstream's looks: the PC access rows (a choice changes only the colour, both rows keep their size) and the public-library tick under them.
- **Spotlight tour (AF-002):** ours (Spotlight.tsx + spotlight.css: SVG mask with hole and ring, bubble with "n / N", Skip/Back/Next, first-visit hints) replaces upstream's B-085 T2 overlay; Settings › Feedback "Show the tour" starts ours. tour.css stays the feedback video's replay dialog.
- **Connectors (AF-005):** the own-server form (Name | Value rows in a 128 px box) and the pasted-JSON import (220 px text box, 92 px check list) keep their fixed heights (settings.css `.apps-rows`, `.apps-import-*`); upstream's `.apps-paste` form is not used. The row's ⋯ menu holds "Agents…" and "Open mcp.json" only where the connector files are editable (files.writePath + system.root).
- **Settings:** upstream's Security tab and settings search come in unchanged; our Appearance and Personality tabs keep their places in the section list.
- **Team (AF-017):** on the computer the directory ("All agents") opens first with "Org chart" one tab away; on the phone the chart first. The agent page shows AgentWhereabouts in place of upstream's lone "Show work" link.

## Scale (#30) – Settings › Appearance › Scale, `src/ui/styles/appearance.css`
- What: the whole app zoomed – `html { zoom: calc(var(--text-zoom) * var(--ui-scale)) }`; 80–150 %, 10 % steps, default 100 %. A theme's text size multiplies with it.
- Two values: `uiScale` (PCs) and `uiScalePhone` (the web app on a touch screen); each window uses its own kind.
- Layout: the phone layout starts when the zoomed room is under 720 px (`innerWidth / zoom`), so a PC window at 150 % switches below 1080 px.
- Control row (`.scale-control`, one line): small − icon button, range 200px (min 90), small + icon button, the value as a button back to 100 % (`.scale-value`: 56×28px, 12px `--secondary` tabular, right-aligned, `--hover` behind it on hover, disabled at 100 %); 6px gaps.
- Keys: Ctrl + (also Ctrl =), Ctrl −, Ctrl 0 outside a website tab; a short info toast names the new size. The chat-text zoom from upstream 0.3.16 (chat/text-zoom.ts) moved to Ctrl+Alt +/−/0 so the two never fire together.

## Scheduled person reminders (#34)
- My day reuses the standard HumanItem row, check widget, due-time meta and snooze menu.
- A source Schedule button sits beside the more menu, outside the expand button; it reuses `.text-button` theme color, font, focus and spacing without new assets or typography.
- Schedules history keeps its layout and shows In My day / Done / Snoozed / Skipped for person reminders.

## Agent profile hint containment (27 November 2026)
- The standalone hint below **From you** is a block within its section. It keeps the existing 12 px muted type, single line and ellipsis, but cannot widen the profile scroll area at narrow desktop widths (720 px window with sidebar) or on phones. No colors, spacing, fonts or other row hints change.

## Secure / Trust policy settings (upstream 0.3.22)
- UNC file links reuse existing file-link styling; only local-network backslash UNC hosts become clickable. Before first access, the standard confirm dialog names the host, explains Windows sign-in, and offers Cancel / Open. Existing dialog typography, theme colors, spacing and focus handling are unchanged; no new images or CSS.
- Security remains after Secrets; Plus Appearance and Personality sections remain unchanged.
- Uses existing settings rows, segmented controls, theme tokens and fonts; no new images or hardcoded colours.
- security.css owns sec-* rules: topic headings 14px, notes/lists 12px, confirmation 13px, plain px – the app-wide Scale zoom (appearance.css) scales them; no --ui-text token exists.
- Topic header minimum 30px; 8px gaps, 6px action gaps, 12px block padding; 112px minimum Edit/confirmation action width.
- Scoped folders, apps and sites use wrapping removable chips; inactive lists remain visible at .55 opacity (no layout shift).
- Mode and critical agreements require Edit, then Yes, change it. Mode hints reserve two lines. Requests remain at the page end.
- Setup preserves the Plus four-step assistant, replacing old access choices with Trust AI / Secure radio rows and retaining the library tick.
- Secure status notice and spotlight open Security settings rather than changing access in one click.

## Quests (#53)
- Work derives quests from top-level tasks with steps; no stored type or new schema.
- Quiet surface cards between For you and Your tasks: 1px `--line` border, `--r-xl` corners, 12px/14px padding, 10px gaps; selection uses `--selected`.
- Existing owner badge (24px), 15px semibold ellipsized title, non-shrinking 11px state pill on `--hover`; running state uses `--text`.
- Checklist uses 12px tabular text and a 4px progress track (`--field`, filled `--text`, maximum 160px wide), matching the existing task progress bar.
- Next step uses 13px text; owner, dated wait, creation age and next note use 12px `--muted`. Stuck text uses `--warn` and the shared stuck rule.
- Existing app fonts and bell icon; no new images. Meta text wraps, including long unbroken paths. Below 460px cards use 10px/12px padding and remove the body's 34px indent.


### Schedules: team routines and message history (backup parity, 28 Nov 2026)
- Agent job's existing Agent select gains ?Team - Autark picks the owner?; Reminder stays single-agent. No new color, font, spacing or asset: the existing select and schedule hint styles apply. Existing jobs keep their chosen owner; team jobs read Team in the detail subtitle.
- Successful message history rows gain ?Open chat? alongside the existing task-link behavior for routines/reminders. Only chats present in the session's visible chat map with chats.get capability get a link. Failed/skipped/ended rows have no chat link.
- Chat/task links share text-button styling, 12px font and auto left margin; the existing history flex-wrap, 4px/12px gaps and phone padding keep rows within 360px. Existing text/focus/theme tokens are unchanged.

## Task plan as a checklist (#53 wave B, upstream 42ff5394) – `src/ui/tasks/TaskPlan.tsx`, `src/ui/styles/tasks.css`
- The task detail's plan is a checklist: a 12px `--muted` tabular summary line ("☑ 1/3 · next point", one line, ellipsized), then one native checkbox per point. No new colour, font or image.
- Points: 8px gap between box and text, 2px row padding, text in `--secondary`, wraps anywhere (long paths). A done point is `--muted` and struck through.
- Touch (`pointer: coarse`): each row is at least 44px high, box centred. Finished tasks show the boxes disabled; the person only ticks – the agents add, remove and order points.
- Piece 2 (upstream 163e680d): a point handed over shows a pill after its text – 12px `--muted` text, 1px `--line` outline, fully rounded, 6px side padding: "<owner> · <state of its task>". It opens that task; hover lifts it to `--secondary`. While that task runs, the point's box is disabled ("Ticked when its task is done"). Touch: the pill is at least 32px high. No new colour, font or image.

## "Waiting on you" bundled cards (#53 wave B piece 2b, upstream 163e680d) – `src/ui/tasks/WaitingCard.tsx`, `src/ui/styles/task-center.css`
- Same shape as the For-you cards (1.5px `--warn` border, `--r-xl`, 5% warn tint): the question first (15px/600, `--text`), then the 12px `--secondary` meta line "owners · N tasks wait on this · since …".
- The tasks on it are pills (12px, 1px `--line`, fully rounded, ellipsized); hover or the open one takes the `--warn` border. A 2-row answer field (14px, `--line` border, `--surface`) and three buttons: primary "Reply", secondary "Yes, ready", ghost small "Later" (tomorrow 09:00).
- Cards put off with "Later" rest behind one 12px `--muted` line under the cards. Touch: pills ≥ 32px, buttons ≥ 44px. No new colour, font or image.

## Recent task activity (#53) — TaskHistory.tsx, tasks.css
- One collapsed text button below the result in Work and the task side pane. Use the existing UI font, a 1px `--line` divider and 8px top padding.
- Newest first. Each row has 6px vertical padding, a muted 12px date and author, a 2px gap and a 13px `--text` summary. Only linked chat previews are underlined (3px offset); Enter opens the source.
- Wrap long words inside the available width. Keep a 2px `--focus` outline with 2px offset and 44px minimum touch targets on coarse pointers. No new icons, assets or theme colors.
- Checklist links open within the current task surface, as the steps list does.

## Run again (#53) — RunAgain.tsx
- Use the standard secondary button below a finished task’s result, above Recent activity. Keep 16px below it and at least 44px height for touch.
- Use the existing confirmation dialog with its Cancel action first, danger action “Start new task” second. Show the risk of repeated external actions, owner and brief as text. Preserve line breaks and wrap long words inside the dialog. No custom colors or icons.

## Calendar and task actions (#53)
- Empty slot: the existing small list-checks icon button next to dictation opens the standard single-choice dialog. The accessible name is “Place an existing to-do”. No extra control while typing or recording.
- Use the existing slot row gap (4px), wrap on narrow week columns. Show the selected date, local time range and zone before “Place here”. The block menu’s “Open task” action uses the existing text menu.

## Team · Pause and Resume (#123)

Use the existing text-only menu section before Archive on desktop and phone. Show Paused first in the secondary team line, keeping role and report count. A running turn retains its live ring until it finishes; the status line distinguishes that from an idle pause. Reuse the existing pause dot, typography, spacing and theme colors.

A queued chat message gets a quiet status line naming only the paused recipients and the message number. Use the existing status typography and wrapping; no alert, badge, sound or copy of the message text.

## Phone · Waiting messages (#121)

Use the existing own-message bubble, clock and muted 12px status row; place Review and Delete beside the waiting reason. Memory-only text has an explicit loss warning. The sent bubble shows written and arrival times on a wrapping secondary line. For review use one native 500px dialog (viewport minus 32px on narrow screens), scrollable entries with 12px vertical padding, 6px grid spacing, themed dividers and wrapping message text. Show chat and date above each message, secondary Delete and Send buttons 8px apart, Delete all and Send all in the fixed footer. Closing never sends.

### Task discussions (#53)
Under the short reply, a standard text button opens the task card’s thread. Beside it the audience uses 12px muted text, wrapping with a 4px row gap and an 8px column gap. Standard focus token, 2px outline and offset; 44px minimum touch height. The chat side panel and phone sheet are unchanged. No extra badges or timeline copies.

The expanded original task card uses the same thread button, including compact cards. Append a muted reply count and last author only for one unambiguous matching audience. No count for other rosters, moved references or hidden rooms.
In the thread panel, show replies by posted time, then stable message ID for ties. The preview names the last completed, non-silent reply in this order, even after offline arrivals.
