# Agent Office, version 2: what is being built and who owns what

Everything here is part of the `agentoffice` skill. It must work for any project, with any number of agents, on a computer and on a phone. Nothing in it may name a particular project. Whatever the founder (the user) asks for in the office is a change to this skill.

What the founder asked for: walking quicker; several floors; product managers, a chief software engineer, forward deployed engineers and so on, all doing real work; live screens that change while you watch, never something from long ago; talk to anyone by typing; give anyone a suggestion that really reaches them; make them work quicker, or slower with more thought, by doing something to them such as a pat on the back; attractive, natural, well-proportioned people who are animated well and never creepy; hands and actions in first person (wave and so on); a third person view; the founder's own body: a regular man with light brown skin.

## People, seats and floors
- A desk document is `agents/<id>`. The seven old ids stay. New ids are any short slug (`pm-search`, `fde-1`). Fields as in SKILL.md, and new: `job` (a key of ROLES in `office/roles.js`), `floor` (optional name), `pace` (`quick`, `normal`, `careful`).
- `office/seating.js` exports `seating(status)` -> `{ floors: [{ n, name, teams, ids, seats: { slot: id } }], where: { id: { floor, slot } } }`. Slots are the seven places in `assets/office.json` (`chief`, `iris`, ...). Up to 7 people share one floor. More people: floors by team, small teams share, the lead of a floor gets the glass room. The order is steady: nobody changes desk because somebody else finishes.
- `office/roles.js` exports `ROLES` (title, team, level, what they do, greeting lines, idle picture for the screen) and `persona(id, job)` -> `{ look, name, pitch, color, lines }`. `look` is a model in `assets/people`. There are more people than models, so a model can be used again with other clothes colours and another name, never twice on one floor.
- Only the floor you are on is loaded and drawn. The lift ride hides the loading.

Order of the building: floor 0 is the plaza and the lobby, the top floor is the chief's (chief, product managers, chief software engineer, people partner), and below it the teams by rank. The founder starts outside, walks in and takes the lift.
- `status.agents` holds everybody, `CAST[id]` and `ORDER` know every id before `onChange` runs (roles.js `adopt`). `everybody(status)` of seating.js is the steady list over all floors.

## Live feed
- One document `live/feed`: `{ at, people: { <id>: { at, kind, now, recent: [{ at, kind, text }], steps, files } }, ended: [ids] }`. `kind` is `edit`, `run`, `read`, `look`, `think`, `talk`, `wait` or `done`. `now` is a short plain line ("Editing search.js", "Running the tests").
- `scripts/office.py feed` makes it from what the agents of this session really do. A small helper agent, the front desk, sends it about every 45 seconds.
- In the page: `status.feed`, and `feedOf(status, id)` (with `age` and `quiet`). Older than 3 minutes counts as quiet and is shown with its age.
- `live/crew` gives a desk to every agent of the session, also to those who never reported anything.
- `status.inbox` holds the messages, `status.send(message)` writes one.

## Messages from the founder
- The page writes `inbox/<id>`: `{ to: <desk id> | 'everyone', kind: 'suggestion' | 'question' | 'pace' | 'pat', text, pace, at, state: 'new', by: 'founder' }`. The front desk passes it to the agent, then sets `state: 'passed'` and `passedAt`. The agent's own answer comes back as `state: 'answered'`, `reply`, `replyAt`.
- Typing to somebody: `sample` (Claude) answers at once in that person's voice, from their real record and live feed only. It may call the page function `pass_on` when the founder wants something changed. The page always shows the difference between that quick answer, "passed on" and the agent's own answer. Without `sample` the page says that the message goes to the agent and the answer will show here.
- Actions with a real effect: pat on the back or coffee (work quicker), "take your time" (slow down, think more, check twice), thumbs up and high five (that was good, keep it so). Each says in one line what it does before it is sent.
- A message can change the work. It can never grant permissions, spend money, delete, publish or send anything outside.

## Files and owners
| Files | Owner |
|---|---|
| index.html, office/main.js, monitor.js/css, audio.js, walk.js, prefs.js, search.js, store.js, news.js, report.js, touch, map, tour, list view | Comfort |
| office/chat.js, office/actions.js (buttons and effects of actions), live page of the monitor, live lines in paint.js and screens.js | Talk and live |
| office/seating.js, office/lift.js, scene.js (loading by floor), build/office_build.py, assets/floors | Floors |
| office/you.js (own body, hands, gestures, third person camera), assets/people/you.bin | Own body |
| office/arrival.js, build/arrival_build.py, assets/arrival (plaza, lobby, reception) | Arrival |
| office/city.js, office/skylines.js (real cities, time of day, weather) | City |
| build/head.py, sculpt.py, skin.py, hair.py, cast.py, clothes.py, assets/people/*.bin except you.bin | Faces |
| office/people.js (movement at the desk, turning, talking, gestures as an answer) | Movement |
| office/roles.js, status.js, org.js, cast.js, scripts/office.py, work.py, SKILL.md, this file | Main session |
Somebody else's file: tell the owner, or make one small exact edit and say so. Never rewrite another owner's file, never format it anew. `main.js` is touched by several: only small exact edits, read it again right before each one.

## Rules
- Plain ES modules and WebGL2, no packages, no bundler, nothing loaded from other sites except the Google fonts already used. `gl` error 0 at all times.
- Smooth on an M1 MacBook Air and on a recent phone. No new garbage per frame. Files as small as possible: a floor should not need more than about 10 MB.
- All text in plain, short, friendly words, sentence case, no emoji. Everything shown about work is real; if it is old, say how old.
- Look at your own pictures before you call something done. Tests print `ok name` or `FAIL name` and a last line `12 passed, 0 failed`, and live in `scripts/`.
- The computer is shared by about 30 agents on 4 cores: small windows, short runs, close every browser, stop only your own programs.
- Nobody commits or publishes except the main session.
