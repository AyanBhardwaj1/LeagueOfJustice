<div align="center">

<img src="docs/readme/banner.svg" alt="League of Justice — nine cities swore an oath, someone broke it" width="100%"/>

<br/>

![status](https://img.shields.io/badge/status-pre--alpha%20%C2%B7%20in%20construction-f3b54a?style=for-the-badge&labelColor=14101f)
![engine](https://img.shields.io/badge/engine-plain%20WebGL2-ff7a3d?style=for-the-badge&labelColor=14101f)
![target](https://img.shields.io/badge/target-60%20fps%20on%20M1%20Air-7dd3fc?style=for-the-badge&labelColor=14101f)
![server](https://img.shields.io/badge/server-none%20needed-a78bfa?style=for-the-badge&labelColor=14101f)

**A cinematic 2.5D one-on-one superhero fighting game that runs in a browser tab.**<br/>
Weighty hits. Huge personalities. Deep mechanics. Stages that break apart.

[The fight](#-how-a-fight-works) · [The roster](#-the-roster) · [Stages](#-stages) · [Tech](#-built-for-a-fanless-laptop) · [Roadmap](#-roadmap) · [Run it](#-run-it)

</div>

---

> [!IMPORTANT]
> **League of Justice is being built right now.** This page describes the full game we are building and marks plainly what exists today and what does not. Nothing is called finished until it is tested — see [Done means tested](#-done-means-tested).

<br/>

## ✦ The story

> *Nine cities once swore an oath that kept their powers in balance.*
> *For three hundred years it held. Tonight, somebody broke it.*

The oath was more than words: it was a pull, a tide, a weight that kept every power in its place. With it broken, a rescue diver comes back from the deep carrying the sea. A quarry foreman's skin turns to slate. A session drummer hits so precisely that time itself keeps the beat. And at the top of it all sits **The Regent**, crowned in slow-turning satellites, the one who broke the first oath — and who now changes the rules of every fight.

Twelve chapters. Twelve heroes. Cutscenes run in the game engine and cut straight into the fights.

<br/>

## ⚔ How a fight works

<table>
<tr>
<td width="50%" valign="top">

### Seven buttons

| Input | What it does |
|:--|:--|
| **L · M · H** | Light, Medium, Heavy attacks |
| **T** | **Trait** — the one button nobody else has |
| **Throw** | Grabs; escapable on reaction |
| **Guard** | Hold back or press — high, low, overhead |
| **Interact** | Use the stage itself |

**8-frame input buffer**, 5-frame link window, forgiving motions, and at most **3 frames** from key press to the first visible reaction.

</td>
<td width="50%" valign="top">

### The Oath meter

```
 ┌──────┬──────┬──────┬──────┐
 │  ▰▰  │  ▰▰  │  ▰▰  │  ▰▰  │   OATH
 └──────┴──────┴──────┴──────┘
   1 bar  → strengthened special
   2 bars → break out of a combo
   4 bars → super move
```

**Vow** — once a match, both fighters stake meter in a short cinematic exchange. Whoever wins it regains health or deals damage.

**Perfect Guard** — tight timing, hands the turn back, never free.

</td>
</tr>
</table>

**The full toolkit:** high / low / overhead / unblockable · block stun, hit stun, pushback · counter hits and punishes · strings, special cancels, launchers · juggles with a gravity limit · wall splats and ground bounces · damage scaling · throws and throw escapes · wake-up options · dashes and air movement · best of three, 90-second rounds.

**Feel:** hit stop from 4 to 14 frames by strength, camera push, dust, sweat and debris, and impact sound layered from the hit, the cloth and the room. *A heavy hit must be felt with the sound off.*

**Data-driven:** every move of every fighter lives in one data file per fighter — startup, active, recovery, on hit, on block, damage, hit boxes, cancels. The game and training mode read the same files, so what training shows is what the game does.

<br/>

## ◈ The roster

Twenty-four original fighters, heights from 1.40 m to 2.30 m, every one recognisable from a black outline. No shared move sets. Each has 45+ normals and strings, 6 specials with stronger versions, 2 throws, a Trait, a super, an entrance, 2 victory poses, a finisher, 3 costumes and an ending.

| | Fighter | Who they are | How they fight |
|:-:|:--|:--|:--|
| 🌊 | **Meridian** · *Adaeze Okoro* | Rescue diver who came back carrying a tide | All-rounder; her Trait turns the pull of the stage toward her |
| 🪨 | **Gravel Saint** · *Tomás Arrieta* | Quarry foreman, skin layering into slate | Grappler; every blocked hit adds armour, throws spend it |
| 🚧 | **The Curfew** · *Ilse Brandt* | Engineer who designed a city's lockdown | Stage control; shutters close off parts of the floor |
| 🥁 | **Staccato** · *Jun Park* | Session drummer | Rushdown; hits on the beat gain speed and damage |
| 🔥 | **Kiln** · *Marisol Vega* | Glass artist | Two stances: molten (long reach) and cooled (shatters) |
| ⚡ | **Breaker Nine** · *Dev Raman* | High-voltage lineman | Zoner; stores charge in pylons and fires between them |
| 🍄 | **Understory** · *Ngaire Cole* | Forest ranger | Traps; plants spores and moves between them |
| 📜 | **Paper Tiger** · *Wen Liu* | Forger and escape artist | Trickster; folded doubles, feints, false projectiles |
| ⌚ | **Ninefold** · *Ravi Sethi* | Physicist out of step with time | An echo repeats what he did nine beats ago |
| ⚓ | **Drydock** · *Hanne Solberg* | Shipyard crane operator | Heavy; drags the opponent into range |
| 🎼 | **Sable Choir** · *Imani Frost* | Opera singer | Stacks notes into chords, each with its own effect |
| 🖋 | **Ledger** · *Cassius Roe* | Broker of impossible debts | Gambler; lends meter and collects with interest |
| 📐 | **Tangent** · *Noor Haddad* | Architect | Opens doors in the air; attacks from strange angles |
| 🪵 | **Caber** · *Fergus Muir* | Strongman and storyteller | Throws parts of the stage, breaks walls early |
| 🪽 | **Glasswing** · *Yara Monteiro* | Stunt flyer | Air fighter; can fade from view for a moment |
| 🥊 | **Velvet Hammer** · *Dolores Quinn* | Retired boxing champion, 58 | Counter puncher; reads are worth more than combos |
| 🔔 | **Tremolo** · *Kaito Mori* | Bridge inspector | Every heavy hit lands a second time, a moment later |
| ❄ | **Svalla** · *Svala Einarsdóttir* | Glacier scientist | Ice grows on the floor; slides and slippery footing |
| 🪞 | **Mirrorjack** · *Eli Strand* | Con man in polished steel scales | Borrows one special from the opponent each round |
| ⛪ | **Tin Prophet** | Church automaton that woke up | Swaps arms mid-fight, each with its own moves |
| 🕯 | **Ossuary** · *Mother Calla* | Keeper of a drowned crypt | Controls a puppet at the same time as herself |
| 🏁 | **Redline** · *Bea Castellano* | Street racer | Very fast; the hotter she runs, the more she risks |
| 🐕 | **Bramble & Burr** | A runaway girl and her scrap-built hound | A pair; either can act while the other recovers |
| 👑 | **The Regent** | Ruler who broke the first oath | Final boss; changes one rule of the match each round |

<br/>

## ▦ Stages

Twelve stages, each with life in the background, a mood of its own, three things to use, one wall or floor that breaks, and a **second area** below or behind it.

<table>
<tr>
<td align="center">🌙<br/><b>Tidal Lock</b><br/><sub>at night</sub></td>
<td align="center">⛈<br/><b>Slate Quarry</b><br/><sub>in a storm</sub></td>
<td align="center">🎭<br/><b>Opera House</b><br/><sub>on fire</sub></td>
<td align="center">🌲<br/><b>Forest of Glass</b><br/><sub>&nbsp;</sub></td>
<td align="center">🛰<br/><b>Orbital Elevator</b><br/><sub>&nbsp;</sub></td>
<td align="center">⚱<br/><b>Drowned Crypt</b><br/><sub>&nbsp;</sub></td>
</tr>
<tr>
<td align="center">🚂<br/><b>Neon Freight Yard</b><br/><sub>&nbsp;</sub></td>
<td align="center">🧊<br/><b>Glacier Station</b><br/><sub>&nbsp;</sub></td>
<td align="center">🏮<br/><b>Paper City</b><br/><sub>&nbsp;</sub></td>
<td align="center">🔔<br/><b>Bronze Cathedral</b><br/><sub>&nbsp;</sub></td>
<td align="center">🌉<br/><b>Highland Bridge</b><br/><sub>&nbsp;</sub></td>
<td align="center">👑<br/><b>The Regent's Court</b><br/><sub>&nbsp;</sub></td>
</tr>
</table>

<br/>

## ⏱ Built for a fanless laptop

Performance decides what is allowed in the game, and it is measured from the first build — not at the end.

<table>
<tr><th align="left">Budget</th><th align="left">Limit</th></tr>
<tr><td>Frame rate</td><td><b>steady 60 fps</b> on an M1 MacBook Air (8 GB, no fan), Chrome and Safari, for 20 minutes · never below 55 in a super</td></tr>
<tr><td>Frame time</td><td>script ≤ <b>4 ms</b> · graphics ≤ <b>10 ms</b></td></tr>
<tr><td>Resolution</td><td>starts at <b>0.9 MP</b>, climbs after 10 stable seconds, drops within 0.5 s · buffers allocated once</td></tr>
<tr><td>Geometry</td><td>fighter ≤ 45k tris near / 12k far · stage ≤ 200k · ≤ <b>90 draw calls</b> worst frame</td></tr>
<tr><td>Light</td><td>baked stages · one moving key light with shadow · one rim light per fighter · no screen effect over 1 ms</td></tr>
<tr><td>Memory</td><td>≤ <b>250 MB</b> GPU · only the two fighters and the stage loaded</td></tr>
<tr><td>Loading</td><td>first playable screen ≤ <b>8 s</b> · next match ≤ <b>3 s</b></td></tr>
<tr><td>Garbage</td><td><b>zero allocations</b> during a round — objects, arrays and effects are pooled</td></tr>
</table>

### Architecture

```mermaid
flowchart LR
  subgraph Input
    K[Keyboard / pads] --> B[8-frame buffer<br/>motion parser]
  end
  subgraph Sim["Simulation · fixed 60 Hz · deterministic"]
    B --> S[Fight state<br/>flat typed arrays]
    D[(Frame data<br/>one file per fighter)] --> S
    S --> SR[Save / restore &lt; 1 ms<br/>replays · rollback]
  end
  subgraph Render["Render · WebGL2 · decoupled"]
    S --> I[Interpolated pose]
    I --> R[Fighters · stage · FX]
    R --> P[Dynamic resolution<br/>post · UI]
  end
  S --> A[Audio mixer<br/>impact · cloth · room]
```

- **Simulation** runs at a fixed 60 steps a second, fully deterministic and separate from drawing. Same inputs, same result. The whole state saves and restores in under a millisecond, so replays and online rollback are possible.
- **Rendering** is plain WebGL2 and JavaScript modules: no heavy engine, no bundler required, no server. It runs as a web page.
- **Honest measuring:** a frame counter and a *Copy speed report* button live in settings from the very first build. Numbers from a machine without a real GPU are never presented as 60 fps.

<br/>

## ◎ Modes

| Mode | |
|:--|:--|
| **Story** | 12 chapters, about three hours, playing as 12 fighters |
| **Ladder** | an ending for each fighter |
| **Versus** | two players on one machine, or against the computer |
| **Training** | frame data on screen, hit boxes, dummy recording, input display, instant reset |
| **Lessons** | real fighting-game fundamentals, then 10 combo trials per fighter |
| **Weekly gauntlets** | changed rules each week |
| **Unlocks** | costumes and colours earned by playing — **no purchases, ever** |
| **Online** | only after everything above is done, and only with rollback |

**Computer opponents** come in six levels. They read the screen with a human reaction time and never read your inputs. Low levels make human mistakes; high levels adapt to your habits.

**Accessibility:** full keyboard and controller use, remappable everything, colour-blind options, reduced flashing, reduced camera shake, subtitles and larger text.

<br/>

## 🗺 Roadmap

| # | Milestone | State |
|:-:|:--|:--|
| 0 | Studio office live, one-page design and technical plan | ✅ done |
| 1 | **Grey-box fight** — two simple figures, full rules, 60 Hz sim, training mode. Must already be fun. | 🟡 playable, rules being tested |
| 2 | **Speed build** for measurement on a real M1 Air | 🟡 frame counter and speed report built, waiting on a real Mac |
| 3 | **Meridian and Gravel Saint** finished completely on one finished stage | ⚪ |
| 4 | 8 fighters · 4 stages · ladder · versus | ⚪ |
| 5 | 16 fighters · 8 stages · first half of story | ⚪ |
| 6 | All 24 · all 12 stages · full story · lessons · trials | ⚪ |
| 7 | Balance, polish, long tests, release | ⚪ |

Every step ends with a playable build. The game is never left broken overnight.

<br/>

## ✓ Done means tested

These are the bars the release has to clear. Each is checked by a script, not by eye.

- [ ] Every move of every fighter hits, blocks, whiffs and cancels exactly as its data says
- [ ] No infinite combos — a search over all links finds nothing above 55 % damage without meter
- [ ] All **276 pairings** played by the computer at least 100 times each; nobody wins under 42 % or over 58 %
- [ ] Same inputs give the same result over **10,000** random rounds
- [ ] A 60-minute run with no memory growth, no console errors, no graphics errors
- [ ] Speed limits measured in the worst frame of each super move, and confirmed on a real Mac
- [ ] Every menu works with mouse, keyboard and controller

Anything not yet tested is listed as not tested.

<br/>

## ▶ Run it

No install, no build step, no server-side code. Any static file server works:

```bash
git clone https://github.com/AyanBhardwaj1/LeagueOfJustice.git
```

```bash
cd LeagueOfJustice && python3 -m http.server 8080
```

Then open `http://localhost:8080` in Chrome or Safari.

> [!NOTE]
> The playable build is not in the repository yet. This section will point at it the moment the grey-box fight lands.

<br/>

## ✎ Originality

Every fighter, name, face, costume, emblem, colour scheme, stage, story beat, voice line, logo and piece of music in League of Justice is our own. We aim for the scale and star quality of a big comic-book universe, not for any existing character. If a stranger could look at an outline or a costume and name a known hero or villain, it gets redesigned. The same goes for move names, finishers, interface and announcer lines.

<br/>

<div align="center">

<sub>Built by a studio of AI agents, working in the open in a walkable 3D office.</sub><br/>
<sub><b>League of Justice</b> · original characters and world · no purchases, ever</sub>

</div>
