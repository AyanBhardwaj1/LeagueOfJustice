# League of Justice: story mode, 12 chapters

Owner: story. World and history: `bible.md`. Engine scene format: `format.md`. Chapter 1 as engine data: `data/story/chapter01.json`. Stage areas follow the stages desk (`docs/stages/`).

## How story mode plays

- **12 chapters, 12 fighters, about three hours.** Each chapter runs about 15 minutes: roughly 5 minutes of in-engine cutscenes and three fights (with retries).
- **Cutscenes run in the game engine** on the stage the next fight uses, with the fighters' own models. The last shot of a scene ends with both fighters in their start positions; the camera settles into the fight camera, the round card plays, and the fight begins. No loading screen, no cut to black.
- **After a fight** the camera pushes back in from the fight camera and the next scene starts where the fight ended. If the player loses, they retry from the fight card (the scene before it can be skipped).
- **Writ-bound** opponents have gold ink in the whites of their eyes (art) and a thin gold edge on their health bar (ui). No rules change.
- **Story modifiers** are rare and marked with ◆. They are suggestions for the modes desk; every one is optional.

### Camera shorthand
`WIDE` establishing · `MED` waist up · `CLOSE` face · `ECU` extreme close-up · `OTS` over the shoulder · `2-SHOT` both in frame · `LOW`/`HIGH` angle · `PUSH IN`/`PULL OUT` · `TRACK` follows · `ORBIT` circles · `CRANE UP`/`DOWN` · `HANDHELD` shaky, alive · `INSERT` a detail shot · `SNAP` a fast zoom or whip pan · `→ FIGHT CAM` the camera settles into the side-on fight camera.

Expressions in brackets after the speaker: *(grim)*, *(grinning)*. Lines are short on purpose: one breath each.

### The nine moons tracker
The Regent's Crown has nine iron moons, one per city. A moon burns bright when its city has signed a Writ **and** its strand is in the Crown. The court comes lower each time. Show the moons in the sky in each chapter's last shot (a ring of nine lights high in the sky, brightness per moon).

| After chapter | Bright moons | The court |
|---|---|---|
| 1 | none; all nine dim | a glint among the stars |
| 2 | Vellum, Cairnmoor | high |
| 3 | + Vesperine at half (strand stolen, not yet delivered) | high |
| 4 | Vesperine full (Eli has sold the strand to Ledger) | high |
| 6 | same three | a dark shape above the clouds |
| 7 | + Spindle (four) | its shadow falls on Spindle |
| 8 | Vesperine drops to half (Wen steals its strand back) | |
| 9 | + Orison at half (signed, strand hidden) | you can count its windows |
| 10 | Cairnmoor goes dark | |
| 11 | Vesperine goes dark | just above the Tether's top |
| 12 | Vellum, Spindle and Orison go dark; the Crown is let go | settles on the Tether |

### Who plays, who fights

| Ch | Title | Play as | Stage | Opponents |
|---|---|---|---|---|
| 1 | The Three-Hundredth Weighing | Meridian | Tidal lock | Velvet Hammer, Drydock, Mirrorjack |
| 2 | Slate and Storm | Gravel Saint | Slate quarry | Bramble & Burr, Caber, Ledger |
| 3 | Curtain Fire | Staccato | Opera house | Sable Choir, Mirrorjack, Carillon |
| 4 | The Glass Is Singing | Kiln | Forest of glass | Understory, Svalla, The Curfew |
| 5 | Red on the Rails | Redline | Neon freight yard | Breaker Nine, Carillon, Drydock (Writ-bound) |
| 6 | Whiteout | Svalla | Glacier station | Tin Prophet, The Curfew, The Curfew (second area) |
| 7 | Nine Beats Late | Ninefold | Orbital elevator | Tangent, Meridian, Ninefold (his own echo) |
| 8 | Fine Print | Paper Tiger | Paper city | Mirrorjack, Sable Choir (Writ-bound), Ledger |
| 9 | Every Bell in Orison | Tin Prophet | Drowned crypt, Bronze cathedral | Ossuary, Carillon (Writ-bound), The Regent |
| 10 | The Highland Bridge | Caber | Highland bridge | Tremolo (Writ-bound), Ledger, Gravel Saint (Writ-bound) |
| 11 | The Long Way Up | Bramble & Burr | Orbital elevator | Sable Choir (Writ-bound), Tangent (Writ-bound), Mirrorjack |
| 12 | The Court Above | Velvet Hammer | The Regent's court | Ledger, The Regent, The Regent (crown room) |

All 24 fighters appear. Every fighter but the Regent is played or fought at least once before chapter 12.

---

## Chapter 1: The Three-Hundredth Weighing
**Play as:** Meridian · **City:** Saltmarrow · **Stage:** Tidal lock (night) · **About 16 minutes**
**Opponents:** Velvet Hammer (area 1: the gate walk) · Drydock (area 1) · Mirrorjack (area 2: the drained lock chamber)
**Outcome:** the oath breaks. Adaeze keeps Saltmarrow's strand. The Corner opens.

### Beats
1. Cold open in Spindle: the Weighing, the ninth line read off a card, a gloved hand cuts the rope at the top of the Tether. Nine lights fall.
2. Adaeze, forty metres down at the sea face of the Tidal Lock's gate, cutting a trawler crew out of a net. A light falls into the water. She comes up carrying the sea.
3. Dolores Quinn, who came running with her dad's old maul and a storm behind her, sees something climb out of the sea onto the gate walk with water hanging off it. **Fight 1.**
4. Hanne Solberg's crane has fused to her body, its chain burning with green fire. It's walking, with a drifting ferry on its hook, towards the tide clock. **Fight 2.**
5. Eli Strand steals the strand off Adaeze's harness. The cracked deck splits under him and they drop into the drained lock chamber. **Fight 3.**
6. Adaeze gets it back. All over the harbour, people look at their hands. Dolores opens the club. Above Spindle, nine dim moons, and an old man opens his eyes.

### Scene 1.1: Weighing Night (cold open, ~70 s)
`EXT. SPINDLE, HALL OF WEIGHTS · NIGHT`
- CAM: WIDE, CRANE DOWN the Tether from the stars to the city. Fireworks. Brass band. Crowds with cider.
- CAM: MED on the stage: nine Oathholders in old robes. Two are checking their watches. One chair, Rimeholt's, is empty.
- **CLERK** *(nervous, reading a card)*: "And when we... forget. We will be. Reminded."
- *A thin clap. The band starts up too early.*
- CAM: SNAP to the top of the Tether, far above. Wind. A figure in a long coat, face and head never seen. INSERT: a gloved hand on a heavy cutting tool. INSERT: his sleeve: **nine small watch faces down the cuff**, all ticking out of time. (A clue for chapter 7.)
- **FIGURE** *(whisper)*: "Forgive me."
- CAM: ECU on the rope's nine twisted strands. The cutter bites. Silence.
- *The rope springs apart. Nine strands whip down out of the sky as nine burning threads of colour and fall away across the night towards the nine cities.*
- CAM: WIDE from the Hall: the crowd looks up, cider halfway to their mouths. The lights fall over the horizon one by one.
- CARD: **SALTMARROW. THE SAME MOMENT.**

### Scene 1.2: Forty Metres (~60 s)
`EXT./UNDERWATER. THE SEA FACE OF THE TIDAL LOCK GATE · NIGHT`
- CAM: UNDERWATER, CLOSE on Adaeze's mask, lit by her head torch. Behind her, the barnacled iron of the great sea gate. She cuts net with a knife. Behind her, two trawlermen tangled and kicking.
- **CHIDI** *(radio, from the launch above)*: "Daze, you're over time. Daze?"
- **ADAEZE** *(calm, to the trawlermen, muffled)*: "Nearly there. Breathe. Nearly there."
- *A sea-green light falls into the water above her, slow, like a sinking lantern. It touches her shoulder.*
- CAM: PUSH IN as the water around her turns. All of it. The sea leans towards her.
- CAM: SNAP to the surface, WIDE from the gate walk: the harbour water at the foot of the gate rises in a slow ring, and Adaeze comes up in the middle of it with a trawlerman under each arm. The water does not fall back. It lifts her, and them, up the face of the gate and sets them down on the timber walkway on top. It hangs around her shoulders in rings.
- *Along the gate walk, the lock crew and the people who came out to watch the Weighing fireworks scream.*
- **SOMEONE ON THE GATE WALK**: "Something's come up out of the sea!"
- CAM: LOW on a pair of old boxing boots hitting the wet timber at a run. TILT UP: **Dolores Quinn**, her old velvet ring robe thrown on over her nightclothes, carrying a long-hafted steam-piston maul, claret-violet lightning crawling up the haft by itself.
- **DOLORES** *(squinting into the spray)*: "Right. Whatever you are. Put those lads down."
- **ADAEZE** *(spitting out her regulator)*: "Coach, it's—"
- *Dolores can't hear her over the water. She raises the maul. Out over the sea, thunder answers.*
- CAM: → FIGHT CAM.

▶ **FIGHT 1.1 · Meridian vs Velvet Hammer · Tidal lock, area 1 (the gate walk)**
◆ Teaching fight: Velvet Hammer at CPU level 1. Optional on-screen hint the first time: "Trait: pull the tide to you."

### Scene 1.3: Hi, Coach (~50 s)
- CAM: MED, Dolores on one knee, the maul smoking on the timber beside her. Adaeze pulls off her mask.
- **DOLORES** *(blinking)*: "Daze?"
- **ADAEZE** *(sheepish)*: "Hi, Coach."
- **DOLORES**: "You're wet. More than usual."
- **ADAEZE**: "Something fell in the water. Now the water won't leave me alone."
- **DOLORES** *(looking at the maul crackling in her hands)*: "Same. This was in a box under the stairs for twenty years. It was my dad's."
- *A long metal groan from across the harbour.*
- CAM: SNAP, WIDE: at Solberg & Daughters, across the harbour, a dockside crane is **walking**, legs of girder stepping over a fence and down into the shallows. On its hook it drags a darkened ferry, drifting, people on its deck waving torches. It's heading straight for the sea gate.
- CAM: CLOSE, inside the crane's frame where the cab should be: **Hanne Solberg**, the crane's lattice mast folded onto her back, the jib over her shoulder, the hook's chain in her fist, fighting it. Cold green fire runs down the chain, like the lights sailors see on masts in a storm.
- **HANNE** *(shouting)*: "Get everybody off the gate! I can't stop it!"
- **ADAEZE** *(already running)*: "Hanne! Drop the hook!"
- **HANNE**: "If I drop it the ferry hits the gate! Get back, Daze!"
- *The crane wades up to the gate and climbs onto the walk, girders screeching on the iron. The burning hook swings round towards Adaeze. Hanne's face: terrified, sorry.*
- CAM: → FIGHT CAM.

▶ **FIGHT 1.2 · Meridian vs Drydock · Tidal lock, area 1 (the gate walk)**

### Scene 1.4: Finders Keepers (~60 s)
- CAM: WIDE: the crane sags to its knees. Below, the ferry bumps gently against the gate and stops; the lock crew throw lines and people climb up. Hanne slumps inside the steel, crying and laughing.
- **HANNE**: "My girls are on that ferry."
- **ADAEZE** *(helping her up)*: "And they're fine. Look. Waving."
- CAM: INSERT: a thread of sea-green light caught on Adaeze's harness clip, humming. She notices it for the first time.
- **ADAEZE** *(quiet)*: "What are you?"
- CAM: OTS from behind a stack of crates: a man in a suit of **polished steel scales** steps out. His scales ripple, reflecting her, the water, the light.
- **MIRRORJACK** *(delighted)*: "That, darling, is worth more than this harbour. Hold still."
- *He reaches out. The water around Adaeze lurches towards him instead of her. He's copied her pull. The strand whips off her clip into his hand.*
- **ADAEZE**: "Oi!"
- **MIRRORJACK**: "Lovely to meet you. Truly."
- *He steps back onto the middle of the deck, where the crane fight cracked it. The timber splits at the mitre joint with a bang, sea water spurting up through the seam, and he drops seven metres into the drained lock chamber below. Adaeze jumps after him. The spray comes with her.*
- CAM: TRACK down with her, past the barnacled inner face of the gate, to the wet stone floor. → FIGHT CAM.

▶ **FIGHT 1.3 · Meridian vs Mirrorjack · Tidal lock, area 2 (the drained lock chamber)**

### Scene 1.5: Kettle's On (chapter close, ~80 s)
- CAM: MED, the lock chamber floor. Eli on his back in a puddle. Adaeze takes the strand out of his hand.
- **MIRRORJACK** *(winded, charming)*: "Keep it warm for me."
- **ADAEZE**: "Get out of my harbour."
- *He bows from the floor, somehow, and is gone up a maintenance ladder before she can grab him.*
- CAM: CRANE UP from the lock chamber to the gate walk: Dolores; Hanne with her two daughters wrapped in foil blankets; Chidi with a first-aid bag. All along the harbour, people stand looking at their own hands. A boy's hands glow. An old fisherman is floating a hand's width off the ground and pretending not to be.
- **CHIDI** *(holding up a radio)*: "It's on every channel. Lights fell on all nine cities."
- **DOLORES** *(resting the maul on her shoulder)*: "Right. Everyone who's turned strange tonight, follow me. Club's open. Kettle's on."
- **ADAEZE**: "Coach, you can't take in the whole harbour."
- **DOLORES**: "Watch me."
- CAM: Adaeze looks at the strand in her palm. It pulses with the tide. Slowly, TILT UP into the sky, far past the clouds, towards Spindle on the horizon.
- CAM: WIDE of the night sky: **a ring of nine dim lights**, very high.
- CUT TO: `INT. THE REGENT'S COURT`. Darkness. Dust on a throne. CAM: ECU on an ageless, gaunt face with pale star-freckles. **His eyes open.** Around his head, nine small iron moons shiver, and begin, very slowly, to turn.
- **THE REGENT** *(softly, almost fond)*: "Three hundred years. And still not ready."
- CARD: **CHAPTER 1 COMPLETE. The Corner is open.**

---

## Chapter 2: Slate and Storm
**Play as:** Gravel Saint · **City:** Cairnmoor · **Stage:** Slate quarry (storm) · **About 15 minutes**
**Opponents:** Bramble & Burr (area 1) · Caber (area 1) · Ledger (area 2: the gallery below)
**Outcome:** Tomás wins every fight and loses the city. Cairnmoor signs. Tomás refuses to hand over Bramble and takes her to the Corner.

### Beats
1. Same night, in a storm. Tomás went down to check the pumps on his terrace. The Cairnmoor strand falls into the quarry, a slate face comes down, and he holds it up with his bare hands. His skin starts turning to stone.
2. The machine shed: a girl with a bow and a hawk made of bicycle parts, who think the stone giant has come to take them. (Ten minutes ago she was asleep under the Tether in Spindle. When the rope was cut, the Span threw her and her half-built hawk across the mountains, and the hawk woke up.) **Fight 1.**
3. Fergus Muir arrives with a lantern and a tree trunk, sees a monster looming over a child, and charges. **Fight 2.**
4. Morning: the town hall. Ledger arrives with a Writ and a frightened council. Tomás objects. Ledger, smiling, offers to settle it the Cairnmoor way. **Fight 3.**
5. Tomás wins. The council signed while they fought. The strand slides out of his hand into Ledger's case. Ledger notices Bramble. Tomás steps in front of her.

### Scene 2.1: Holding Up the Sky (~70 s)
`EXT. ARRIETA'S TERRACE, CAIRNMOOR · NIGHT · STORM`
- CAM: WIDE, HIGH: the quarry like a giant's stair going down into the rain. Lightning. A single lantern on the fourth terrace.
- CAM: MED: **Tomás** in an oilskin, checking a pump, grumbling to himself.
- **TOMÁS**: "Holiday. Big holiday. Nobody checks the pumps on a holiday."
- *A grey light falls out of the storm into the terrace above him. The rock face shudders. A sheet of slate the size of a house leans out over him.*
- CAM: LOW: Tomás looks up. He doesn't run. He puts both hands up.
- *The slab lands on his palms. And stops.*
- CAM: ECU on his hands: grey plates of slate spreading across his knuckles, his wrists, up his forearms, fine-edged like split stone.
- **TOMÁS** *(through gritted teeth, to the old night watchman cowering under the ledge)*: "Arturo. Out. Now. Walk, don't run."
- *Arturo runs. Tomás lets the slab down slowly, like setting down a sleeping child. He stares at his stone hands.*
- **TOMÁS**: "...Well."
- *From the machine shed behind him: a mechanical screech and a bicycle bell ringing angrily.*
- CAM: OTS into the shed: a headlamp eye glaring down from the rafters, and a skinny girl in a patchwork raincoat with a bow made from half a bicycle, an arrow drawn.
- **BRAMBLE** *(fierce, terrified)*: "Don't come any closer. He bites."
- **TOMÁS** *(gently)*: "Easy, mija. I'm the foreman. This is my shed."
- **BRAMBLE**: "You're made of rocks!"
- **TOMÁS** *(looking down at himself)*: "Since about a minute ago, yes."
- *Burr drops off the rafter, a hawk of frames and chain with wings of spokes, his bell jangling. Bramble looses an arrow right behind him.*
- CAM: → FIGHT CAM.

▶ **FIGHT 2.1 · Gravel Saint vs Bramble & Burr · Slate quarry, area 1**
◆ Bramble & Burr at CPU level 2: they are scared, not trying to win.

### Scene 2.2: Get Away From Her (~50 s)
- CAM: MED: Burr crash-lands on a workbench, headlamp flickering, one spoke wing bent. Bramble drops the bow and stands in front of him, arms out, shaking.
- **BRAMBLE**: "Don't break him. He only woke up tonight."
- **TOMÁS** *(sitting down on an oil drum so he's her height)*: "Nobody's breaking anybody. When did you last eat?"
- *She doesn't answer. He takes a squashed sandwich out of his oilskin and holds it out. She snatches it.*
- **TOMÁS**: "Where've you come from, mija?"
- **BRAMBLE** *(mouth full, as if it's obvious)*: "Spindle. About ten minutes ago."
- *Tomás looks out at the storm, and the mountains between here and Spindle, and decides not to ask.*
- CAM: WIDE: a lantern swinging up the quarry road, and a huge man carrying a whole pine trunk over his shoulder like a fence post. **Fergus Muir**, soaked, kilt and tartan sash.
- **FERGUS** *(shouting over the rain)*: "Tomás? I heard the face come down, I've brought a prop for the—"
- *He sees a giant made of stone looming over a small child in the dark.*
- **FERGUS** *(dropping the lantern)*: "Get away from that wee girl, you great boulder!"
- **TOMÁS**: "Fergus, it's m—"
- *His face goes brick-red. The veins stand up on his arms. He is, somehow, bigger than he was a second ago. Fergus swings the pine trunk.*
- CAM: → FIGHT CAM.

▶ **FIGHT 2.2 · Gravel Saint vs Caber · Slate quarry, area 1**

### Scene 2.3: The Cairnmoor Way (~90 s)
- CAM: MED: Fergus flat on his back in the mud, rain in his beard, laughing.
- **FERGUS**: "Tomás. You've gone all geological."
- **TOMÁS**: "And you've gone big. Bigger."
- **FERGUS** *(sitting up, shrinking back to his own size, looking at the pine trunk, bent like a hairpin)*: "Aye. That'll be awkward at the games."
- CAM: INSERT: in the rubble, a thread of slate-grey light, humming. Tomás picks it up. It's heavy and warm.
- CUT TO: `INT. CAIRNMOOR TOWN HALL · MORNING`. Grey light through tall windows. A frightened council of seven around a long table. Townspeople packed in at the back: a farmer whose sheep are floating, a baker whose ovens light themselves.
- CAM: TRACK with polished shoes along the floorboards. TILT UP: **Ledger**, burgundy three-piece, a black cane topped with a steel pen nib, a slim leather case. On the backs of his hands, black ink moves under the skin like slow handwriting.
- **LEDGER** *(warm, reasonable)*: "Cairnmoor has had a terrible night. A collapse, a storm, neighbours you don't recognise. The Crown can make sure you never have another."
- *He lays a Writ on the table: heavy cream paper, gold edges, a seal of nine moons.*
- **COUNCILLOR ROSS** *(trembling)*: "And what does the Crown want?"
- **LEDGER**: "Only what fell into your quarry. It was never yours to carry alone."
- **TOMÁS** *(from the back, quietly; everyone turns)*: "No."
- *Tomás walks to the table. The floorboards complain. Pilar, his wife, is at the back with Bramble under her arm.*
- **TOMÁS**: "We don't sign Cairnmoor over to a man nobody's met."
- **LEDGER** *(delighted)*: "Mr Arrieta. The foreman. I read about the gallery collapse. Six men."
- **TOMÁS**: "Seven. You forgot the pony."
- **LEDGER**: "Cairnmoor settles its arguments the old way, I'm told. A contest. Shall we? If you win, I leave."
- *Murmurs. Fergus, at the door:* "He's right. That's the law."
- CUT TO: `THE GALLERY BELOW THE TERRACE`. Rain pouring through a collapsed roof. Ledger hangs his jacket on a pick handle and rolls his sleeves. His arms are covered in moving ink. He opens the slim case. It unfolds, and unfolds, with a sound like a vault opening, into a rounded square of riveted steel the size of a door, a brass dial at its centre. He slides it onto his arm.
- **LEDGER**: "I'll give you the first move. I always do."
- CAM: → FIGHT CAM.

▶ **FIGHT 2.3 · Gravel Saint vs Ledger · Slate quarry, area 2 (the gallery)**

### Scene 2.4: You Won the Fight (chapter close, ~70 s)
- CAM: MED: Ledger on one knee, a little blood on his lip, smiling.
- **LEDGER**: "Well fought. Truly."
- **TOMÁS**: "Then leave."
- **LEDGER** *(standing, putting his jacket back on)*: "Oh, I'm going. You won the fight, Mr Arrieta." *(A beat.)* "I won the vote."
- CAM: SNAP to the gallery entrance: Councillor Ross, pale, holding up the Writ. Seven signatures. Gold ink glittering in seven pairs of eyes.
- CAM: INSERT: the strand in Tomás's stone hand. It **slides out of his fingers** by itself, like a thread pulled through cloth, and floats across to Ledger's open case.
- **TOMÁS** *(grabbing for it)*: "No. No—"
- **LEDGER** *(closing the case gently)*: "It belongs to the city, and the city has chosen. I'm sorry. I mean that."
- *He turns to go and stops. He's seen Bramble, peeking from behind Pilar.*
- **LEDGER** *(curious)*: "And who's this? Aren't you the girl the Tether Foundling House is looking for?"
- *Tomás steps between them. He takes up the whole gallery.*
- **TOMÁS** *(very quiet)*: "Walk on."
- *Ledger looks at him a long moment. Taps his cane once on the stone. Walks on.*
- CAM: WIDE, EXT. the quarry rim in the rain. Ledger's car pulls away. In the sky above it, through a break in the storm, the ring of nine lights. **Two of them burn bright.**
- **PILAR** *(arms folded)*: "You can't just keep a child, Tomás."
- **TOMÁS** *(holding out his stone hand; after a moment, Bramble takes it)*: "Watch me." *(To Fergus.)* "That boxing club in Saltmarrow. On the radio. Where everyone's going."
- **FERGUS**: "Quinn's."
- **TOMÁS**: "Get the van."
- CARD: **CHAPTER 2 COMPLETE. Cairnmoor has signed.**

---

## Chapter 3: Curtain Fire
**Play as:** Staccato · **City:** Vesperine · **Stage:** Opera house (on fire) · **About 15 minutes**
**Opponents:** Sable Choir (area 1: the stage) · Mirrorjack (area 2: the trap room under the stage) · Carillon (area 2)
**Outcome:** Jun gets the audience out and loses the strand. Imani signs Vesperine away to put out the fire.

### Beats
1. Three nights after the break. The Grand Opera opens anyway with *The Ninth Lantern*, an opera about Wren. Jun Park is in the pit. Imani Frost is the star, as Princess Odalie. Eli Strand has a box seat and keeps looking at the dome, where Vesperine's strand has been caught in the painted sky for three days.
2. Imani's war cry cracks the dome, and her stage armour turns real. Chandeliers fall. Gas lamps burst. She can't stop singing; every note feeds the fire. Jun finds that when he plays, the world falls on his beat. **Fight 1.**
3. The audience gets out on Jun's count. The strand falls from the dome, straight through the burning stage, into the trap room below. Eli dives after it with Imani's voice copied in his scales. **Fight 2.**
4. Jun has him beaten, the strand in reach, when a woman swinging on a belled line drops through the hole in the stage and sees a thug standing over a fallen man. "Help! He's robbing me!" **Fight 3.**
5. Jun and Yara work it out too late. Eli's gone. On the steps of the burning opera house, Ledger offers Imani a pen.

### Scene 3.1: Opening Night (~80 s)
`INT. GRAND VESPERINE OPERA · NIGHT`
- CAM: CRANE DOWN from the painted dome (a night sky of gold stars, a thread of violet light caught among them) past chandeliers to a packed house in evening dress.
- CAM: MED in the orchestra pit: **Jun Park**, copper jacket, taped hands, chewing gum, spinning a chrome stick between his fingers, bored.
- **JUN** *(whisper, to the oboist)*: "Forty bars rest. I could make a sandwich."
- **OBOIST**: "Shh."
- CAM: SNAP to a box seat: **Eli Strand** in an evening suit, opera glasses aimed not at the stage but at the dome.
- CAM: WIDE on the stage: **Imani Frost** in painted stage armour with a plywood spear, playing Princess Odalie, who lays down her crown to climb with the Nine. She lifts the spear for the great Act Three war cry.
- **IMANI** *(singing; subtitle: "♪ Lay down the crown, and climb! ♪")*
- *Her war cry rises. And rises. The chandeliers begin to sway. The note keeps going, far past breath. Imani's eyes widen: she isn't doing this.*
- CAM: ECU on a crack running across the painted sky. The violet thread flares.
- *Chandeliers fall. Gas lamps burst along the balconies. Fire runs up the curtains. Screaming.*
- *Imani keeps singing. Every note throws sparks. She's crying. And her costume stops being costume: the painted tin rings as steel, the plywood spear grows a real leaf-shaped blade, the stage bracers harden into bronze.*
- CAM: CLOSE on Jun. A chandelier falls towards the pit. He flinches and hits the snare by reflex. *Crack.* The chandelier **lands on the beat**, a metre to his left, exactly where he wanted it.
- **JUN** *(staring at his sticks)*: "...Huh."
- *He hits the snare again. A falling beam lands on the next beat, clear of the aisle.*
- **JUN** *(climbing out of the pit, sticks up)*: "Okay. Okay okay okay. Everybody move on four! One! Two!"
- *He vaults onto the stage, rolls under a falling beam, springs off the proscenium. Imani turns towards him, spear first, still singing, and the sound hits him like a wall.*
- **JUN** *(shouting)*: "Miss Frost! Big fan! Please stop!"
- CAM: → FIGHT CAM.

▶ **FIGHT 3.1 · Staccato vs Sable Choir · Opera house, area 1 (the stage)**

### Scene 3.2: On Four (~55 s)
- CAM: MED: Imani on her knees, finally silent, coughing. Jun crouches beside her.
- **IMANI** *(hoarse)*: "Who are you?"
- **JUN**: "Jun. Percussion. Session guy. I'm usually behind a curtain."
- **IMANI**: "The curtain's on fire."
- **JUN**: "Yeah, that's why I came out."
- CAM: WIDE: Jun stands and drums a count on a burning stage rail. The audience moves on his beat, aisle by aisle, and every falling thing misses them. It's almost beautiful.
- CAM: SNAP up to the dome: the crack splits wide and the violet thread drops out of the painted sky, falls the full height of the house, and punches **straight through the burning stage** into the dark below.
- CAM: a silver figure vaults the orchestra rail and dives through the hole after it. Eli's scales ripple. As he falls he opens his mouth, and **Imani's note** comes out.
- **IMANI** *(appalled)*: "That's my voice."
- **JUN** *(running for the hole)*: "I'll get it back. Go out on four."
- CAM: TRACK down with Jun through the broken boards into the trap room: lifts, counterweights, ropes, smoke. → FIGHT CAM.

▶ **FIGHT 3.2 · Staccato vs Mirrorjack · Opera house, area 2 (the trap room)**

### Scene 3.3: Wrong Guy (~45 s)
- CAM: MED: among the stage machinery, Eli sprawls against a counterweight. A few feet away the violet strand lies on the boards, humming. Jun stands over Eli, breathing hard, sticks raised.
- *A line snaps down through the hole in the stage, a little brass bell on its end sticking to a beam with a ring, and down it swings a young woman in a cropped sea-green steeplejack's jacket and goggles: **Carillon.** She lands lightly.*
- **CARILLON**: "I've chased that light over three cities' roofs. Step away from him."
- **MIRRORJACK** *(instantly, pitifully)*: "Oh, thank goodness. Help me. He's robbing me."
- **JUN**: "He is— I am not—"
- **CARILLON** *(sizing Jun up)*: "You're holding weapons and he's on the floor."
- **JUN**: "These are drumsticks!"
- *She throws a line at the ceiling. The bell sticks and rings and she's gone, swinging over his head. She's behind him.*
- CAM: → FIGHT CAM.

▶ **FIGHT 3.3 · Staccato vs Carillon · Opera house, area 2 (the trap room)**

### Scene 3.4: The Pen (chapter close, ~75 s)
- CAM: 2-SHOT: Jun and Yara, both on the floor, panting. They look over. Where Eli was lying: nothing. Where the strand was: nothing.
- **CARILLON** *(slowly)*: "He was the thief."
- **JUN**: "He was the thief."
- **CARILLON**: "...Oh, he's good."
- CUT TO: `EXT. OPERA STEPS · NIGHT`. Lamplighter Row is catching fire, house by house. Imani stands on the steps in her ruined gown, the audience around her in shock.
- CAM: TRACK on polished shoes up the steps. **Ledger**, his pen-nib cane tapping each step, ash falling round him.
- **LEDGER** *(gently)*: "Miss Frost. You're Vesperine's Oathholder, aren't you?"
- **IMANI**: "I sing a line once a year. That's all it is."
- **LEDGER**: "Not tonight." *(He opens the case: a Writ, a pen.)* "The Crown can put it out. All of it. Right now."
- CAM: CLOSE on Imani. In the Writ's gold edge, a reflection of the street burning behind her.
- *She signs.*
- *The fire goes out. Every flame on Lamplighter Row at once, as if a hand closed over it. Silence, smoke, people weeping with relief.*
- CAM: ECU: gold ink rising in the whites of Imani's eyes.
- **JUN** *(running down the steps)*: "Imani, don't—"
- *She turns to him. She doesn't seem to know him.*
- **IMANI** *(polite, distant)*: "Thank you for coming. The house is closed."
- CAM: WIDE, HIGH over Vesperine. The ring of nine lights: two bright, a third flickering half-lit.
- **CARILLON** *(swinging down beside Jun)*: "There's a boxing club in Saltmarrow. People are saying everyone's going there."
- **JUN** *(not looking away from Imani)*: "I don't box."
- **CARILLON**: "You do now."
- CARD: **CHAPTER 3 COMPLETE. Vesperine has signed.**

---

## Chapter 4: The Glass Is Singing
**Play as:** Kiln · **City:** Hollowglass · **Stage:** Forest of glass · **About 15 minutes**
**Opponents:** Understory (area 1) · Svalla (area 1) · The Curfew (area 2: the roots below the glass floor)
**Outcome:** Hollowglass keeps its strand. Svala breaks with Ilse. Marisol and Svala go to the Corner.

### Beats
1. Five days after the break. The Forest of Glass has been singing since the lights fell and Hollowglass can't sleep. A crowd marches to cut down the Ringing Grove and sell the singing glass. Marisol Vega, who burns gold when she's happy and goes black when she wants something too much, goes with them: she wants that glass. Ngaire Cole, the ranger, stands in the path. **Fight 1.**
2. Marisol wins, then hears it: the forest is alive, and singing to heal itself. A column of Rimeholt shutter-trucks rolls up. Ilse Brandt has come to take the strand into "safekeeping." Her field scientist, Svala, goes ahead. **Fight 2.**
3. Svala listens to the glass and realises taking the strand would kill the forest. Ilse won't listen. She shutters off the grove. **Fight 3.**
4. Ilse loses and leaves, promising never to open her door. Svala stays. At the Corner, the map on the wall gets its bottle caps.

### Scene 4.1: Furnace Street (~70 s)
`EXT. HOLLOWGLASS, FURNACE STREET · DAY`
- CAM: TRACK down a street of glowing chimneys and coloured windows. Everyone has dark circles under their eyes. From the valley, a high, endless ringing.
- CAM: MED: **Marisol Vega**, apron of fused glass, scarred forearms, at an open furnace. Her blowpipe hangs from her shoulder, barely needed now: molten glass runs out of her bare hands and she shapes it in the air, swearing cheerfully.
- **MARISOL**: "Five days! Five days that forest has been singing and I've slept for six minutes!"
- **NEIGHBOUR** *(with an axe)*: "We're going up to cut the grove. You coming?"
- **MARISOL** *(the glass in her hands turning black and sharp)*: "Singing glass? Are you joking? I'd kill for a piece of that."
- CUT TO: `EXT. FOREST OF GLASS · THE RINGING GROVE`. Glass trees tall as houses, light running through their trunks like sap. Moss and pale fungus on every branch. The ringing is a chord here, huge.
- *The crowd stops. In the path stands **Ngaire Cole**, moss cloak, ranger's hat, a line of pale fungus glowing down her spine. Spores drift around her like slow snow.*
- **NGAIRE** *(calm)*: "No one cuts a living thing in my forest."
- **MARISOL**: "It's glass, Ngaire."
- **NGAIRE**: "So's your temper. And that's alive."
- *The crowd hesitates. Marisol rolls up her sleeves. Black glass cracks across her left side, collarbone to fingertips, and the light around her bends inward.*
- **MARISOL**: "Fine. I'll go first."
- CAM: → FIGHT CAM.

▶ **FIGHT 4.1 · Kiln vs Understory · Forest of glass, area 1**

### Scene 4.2: Safekeeping (~60 s)
- CAM: MED: Ngaire sitting against a glass trunk, moss torn. Marisol stands over her, the black glass on her arm, and stops. She tilts her head.
- **MARISOL** *(quietly)*: "...It's not one note."
- **NGAIRE**: "No."
- **MARISOL**: "It's a hundred. It's... healing. The old burn. It's singing the burn closed."
- **NGAIRE**: "Since the night the light fell in the grove. Took you long enough."
- *The black glass slides back down Marisol's arm and goes out. Gold light comes up through her instead. Her feet leave the moss.*
- *A deep engine noise. Everyone turns.*
- CAM: WIDE: a column of grey trucks rolls up the valley road, each loaded with folded steel walls. On the lead cab stands **Ilse Brandt**, long dark oilskin coat, round spectacles, a grapple launcher on one forearm and a folded steel shutter shield on the other. Beside her, **Svala Einarsdóttir**, rust parka with a fur ruff, frost in her auburn braid, holding a humming ice-core reader.
- **ILSE** *(through a loudhailer, precise)*: "People of Hollowglass. Your strand is a target. The Crown will come for it. Rimeholt will hold it in a sealed vault where no one, including you, can reach it. This is for your safety."
- **MARISOL**: "Who is this woman?"
- **NGAIRE**: "Rimeholt."
- **ILSE**: "It fell into the grove at nine minutes past midnight. The singing started at ten past. Svala. Locate it."
- *Svala jumps down, reading the frost forming on her instrument, and walks straight for the grove's heart.*
- **MARISOL** *(stepping into her path, glass running molten from her hands)*: "Hey. Snow queen. You're not taking anything out of my valley."
- **SVALA** *(dry)*: "Glaciologist. And I'm not asking."
- CAM: → FIGHT CAM.

▶ **FIGHT 4.2 · Kiln vs Svalla · Forest of glass, area 1**

### Scene 4.3: Listen (~60 s)
- CAM: MED: steam rising where fire and ice met. Svala on one knee, her instrument cracked. She puts her bare palm flat on the glass floor and goes still.
- **SVALA** *(to herself)*: "...Oh." *(Calling back.)* "Ilse. Stop. The forest is using it. It's grown round the strand. If we pull it out, the whole grove dies."
- **ILSE** *(not moving from the truck)*: "Then the grove dies. A dead forest can't be used against us."
- **SVALA**: "That's not what we came here to—"
- **ILSE**: "It's exactly what we came here to do. Shutters."
- *Steel walls unfold off the trucks and slam down around the grove in a ring, closing everyone inside. Ilse steps down into the ring. The shield on her arm snaps open with a sound like a city locking. She takes a smoke canister off her bandolier.*
- **ILSE** *(to Marisol)*: "Move."
- **MARISOL** *(grinning)*: "Lady. I make walls out of sand for a living."
- *Marisol slams a blazing gold fist into the glass floor. It melts. They drop through it, down into the glowing roots.*
- CAM: TRACK down with them. → FIGHT CAM.

▶ **FIGHT 4.3 · Kiln vs The Curfew · Forest of glass, area 2 (the roots)**

### Scene 4.4: Then Don't Come Home (chapter close, ~75 s)
- CAM: MED in the roots, lit by the strand's amber glow at the grove's heart. Ilse gets up slowly, folding her shield closed.
- **ILSE**: "You're all fools. When he comes for it, and he will, I won't open the door."
- **SVALA** *(standing beside Ngaire and Marisol)*: "I'm staying, Ilse."
- *Ilse stops. She doesn't turn round.*
- **ILSE** *(very level)*: "Then don't come home."
- *She climbs out. The steel ring around the grove folds itself up and rolls away down the valley with the trucks.*
- **MARISOL** *(to Svala, awkward)*: "Family?"
- **SVALA**: "She raised me."
- *Ngaire puts a hand on the strand-heart of the grove. It brightens. The singing changes key, softer.*
- **NGAIRE**: "It stays here. With me."
- CUT TO: `INT. THE CORNER (QUINN'S HARBOUR BOXING CLUB), SALTMARROW · NIGHT`. A crowded gym: Tomás asleep sitting up, Bramble asleep against him, Burr asleep on Tomás's knee with his head under a spoke wing; Hanne's daughters skipping rope; Jun drumming on a speed bag; Yara asleep upside down in a hammock of her own lines strung between the rafters. A map of the nine cities chalked on the wall.
- CAM: INSERT: Dolores pressing bottle caps onto the map with putty. **Green** on Saltmarrow. **Red** on Cairnmoor, Vellum, Vesperine. She holds a fifth cap and looks at Marisol and Svala in the doorway, snow and soot on them.
- **MARISOL**: "Hollowglass is holding."
- *Dolores presses a green cap onto Hollowglass.*
- **DOLORES**: "Tea or something stronger?"
- **MARISOL & SVALA** *(together)*: "Stronger."
- **DOLORES**: "Tea, then."
- CARD: **CHAPTER 4 COMPLETE. Hollowglass holds.**

---

## Chapter 5: Red on the Rails
**Play as:** Redline · **City:** Halogen · **Stage:** Neon freight yard · **About 15 minutes**
**Opponents:** Breaker Nine (area 1) · Carillon (area 1) · Drydock, Writ-bound (area 2: the roof of a moving freight train)
**Outcome:** Halogen holds. Hanne tears up her Writ and the team learns **Writs can be broken**. Ledger's train was a decoy.

### Beats
1. A week after the break. Bea Castellano is racing the Ring Road when Halogen's grid goes wild and a blackout rolls across the city. Her car dies; she's faster on foot, venting heat from her back. At the freight yard, rails tear up out of the ground and turn in the air round Dev Raman, lineman, with the whole grid's pull caught in him. Every time he tries to come out, the city surges. **Fight 1.**
2. Bea earths him. Dev comes down out of the storm of metal with Halogen's strand lodged in his chest; if he lets go, the grid goes. A sealed freight train with the nine-moon crest rolls out of the yard towards Vellum. Yara Monteiro swings in from the Corner: the rumour is that Ledger's strands are on that train. Two speed demons, one train. **Fight 2.**
3. On the roof of the moving train, the guard turns round: Hanne Solberg, crane mast, green fire and gold eyes. She signed a Writ when the Port Authority offered Crown protection for the shipyards and her girls. **Fight 3.**
4. Bea, who is terrible at speeches, tells Hanne her girls are safe at the Corner. Hanne looks at her Writ and tears it up. The gold drains from her eyes. The cargo crates are empty: a decoy, with a polite note. Dev holds Halogen's lights on by himself for a night.

### Scene 5.1: Blackout (~70 s)
`EXT. HALOGEN, THE RING ROAD · NIGHT`
- CAM: TRACK low alongside a battered red racer doing 200 under the neon. Inside, **Bea Castellano**, scorched racing leathers, grinning.
- **BEA** *(to herself)*: "Come on, come on, come on, you old—"
- *The engine coughs and dies. The car coasts. Bea looks at the dash: the needle's in the red, but it's not the engine that's hot. It's her. Heat shimmers off her back.*
- **BEA**: "...Oh, it's me. I'm the problem."
- *She kicks the door open and runs. She is faster than the car was. Red afterimages hang in the air behind her. Twin chrome exhaust stacks on her back glow red-hot and roar.*
- CAM: WIDE, HIGH over Halogen: block by block, the neon goes out. A wave of dark rolling towards the rail yard. Where it stops, a pylon blazes white.
- CUT TO: `EXT. NEON FREIGHT YARD`. Lightning jumps between pylons in a ring. Inside it, rails have torn up out of the ground and hang in the air, turning slowly with bolts, spikes and manhole covers round a man in hi-vis and a hard hat, a metre off the ground: **Dev Raman.**
- **DEV** *(voice buzzing like a transformer)*: "Bea! Bea, stay back! Every time I try to get out the whole city spikes!"
- **BEA** *(skidding to a stop)*: "Dev? You look terrible."
- **DEV**: "I'm a power cut! I'm having a bad night!"
- **BEA** *(cracking her knuckles; sparks)*: "Hold still. I've got an idea."
- **DEV**: "Your ideas are why I know your name!"
- CAM: → FIGHT CAM.

▶ **FIGHT 5.1 · Redline vs Breaker Nine · Neon freight yard, area 1**

### Scene 5.2: First to the Train (~60 s)
- CAM: MED: Dev, flat on his back in a puddle with smoke rising off him, rails crashing down round him. Bea standing on his chest with one boot.
- **DEV**: "Did you just earth me?"
- **BEA**: "You're welcome."
- *Dev sits up and clutches his chest. Under his hi-vis, something glows electric blue.*
- **DEV**: "It's in me. The light that fell. If I let go of it, everything goes dark again."
- **BEA**: "So don't let go."
- **DEV**: "Thanks, Bea. Very technical."
- *A long horn. Both turn.*
- CAM: WIDE: a sealed black freight train pulls out of the yard, every car stamped with a gold crest of nine moons.
- *Down out of the dark swings **Yara** on a belled line, its bell ringing off a pylon above.*
- **CARILLON**: "That's Ledger's train. The Corner thinks the stolen strands are on it."
- **BEA**: "Who are you?"
- **CARILLON**: "Faster than you. Stay here, racer, it'll be doing a hundred and twenty in a minute."
- **BEA** *(grinning, exhaust stacks flaring)*: "Then I'll do a hundred and twenty-one."
- **CARILLON**: "First one on the train."
- *They square up in the middle of the tracks as the train picks up speed behind them.*
- CAM: → FIGHT CAM.

▶ **FIGHT 5.2 · Redline vs Carillon · Neon freight yard, area 1**

### Scene 5.3: The Guard (~50 s)
- CAM: TRACK fast alongside the train: Bea running flat out, Yara swinging pylon to pylon, neither ahead. They land on the roof of the last car at the same moment.
- **BEA & CARILLON** *(together)*: "Me first."
- CAM: SNAP down the length of the roof: at the far end, a shape stands up against the wind. A woman with a lattice crane mast on her back, the jib over her shoulder, hook and chain swinging from her fist, the chain burning with cold green fire. **Hanne Solberg.** Gold ink in the whites of her eyes.
- **HANNE** *(flat, sad)*: "Turn round, love. I'm not supposed to let anyone on."
- **BEA**: "Who's she?"
- **CARILLON** *(quiet)*: "Hanne. From Saltmarrow. Her girls are at the Corner."
- **HANNE**: "The Crown keeps my girls safe. That's the deal. Turn round."
- *Yara steps forward. Bea puts an arm out.*
- **BEA**: "No. You came all this way. Let me."
- CAM: → FIGHT CAM.

▶ **FIGHT 5.3 · Redline vs Drydock (Writ-bound) · Neon freight yard, area 2 (the train roof)**

### Scene 5.4: Writs Break (chapter close, ~80 s)
- CAM: MED: Hanne sitting on the rattling roof, the crane mast slumped on her back, the green fire out. Bea crouches next to her, scuffing her boot, no idea what to say.
- **BEA**: "So. Um. Your girls are at that boxing club. In Saltmarrow. With the diver."
- **HANNE**: "Daze."
- **BEA**: "Yeah. They're fine. They're safe already. They're asking for you. One of them bit a man made of rope."
- *Hanne laughs, and it turns into a sob.*
- CAM: INSERT: Hanne takes a folded Writ out of her coat. Gold edges. Her own signature.
- **HANNE** *(quietly)*: "What was I thinking."
- *She tears it in half. Then again. The pieces whip away in the wind.*
- CAM: ECU: the gold drains out of her eyes like ink running out of a pen.
- **CARILLON** *(staring)*: "...It broke. You can break them."
- *Yara pulls open a cargo hatch. Empty. Every car: empty. Pinned to the last crate, a note on cream paper.*
- CAM: INSERT, the note, in perfect handwriting: *"With thanks for your interest. C.R."*
- **BEA**: "Oh, come ON."
- CAM: WIDE, HIGH over Halogen as the train slows: block by block, the city's lights come back on. In the middle of the yard Dev stands with one hand on a pylon, glowing, gritting his teeth, holding up the whole grid.
- **DEV** *(on the radio, buzzing)*: "Don't mind me. I'll just be the power station."
- CUT TO: `INT. THE CORNER · NIGHT`. Hanne's daughters crash into her. Dolores, at the blackboard, writes in big chalk letters: **WRITS BREAK.** She underlines it twice.
- **DOLORES** *(to the room)*: "Write that down."
- **JUN**: "You just did."
- **DOLORES**: "Write it down again."
- CARD: **CHAPTER 5 COMPLETE. Halogen holds.**

---

## Chapter 6: Whiteout
**Play as:** Svalla · **City:** Rimeholt · **Stage:** Glacier station · **About 15 minutes**
**Opponents:** Tin Prophet (area 1) · The Curfew (area 1) · The Curfew (area 2: the crevasse)
**Outcome:** Rimeholt stays locked. Ilse lets one stranger in, keeps the strand, and says the Regent's own words without noticing. The Tin Prophet joins the Corner.

### Beats
1. Ten days after the break. Svala skis home across the glacier with a message from the Corner: Rimeholt's strand is the Regent's next target. A paper blizzard is falling: Writs, thousands of them, drifting down out of the court onto every holdout city. Rimeholt is shuttered tight. At the door of the Glacier Station, a tall bronze figure stands in the whiteout ringing a bell. Svala takes it for one of the Regent's machines. **Fight 1.**
2. It's the Tin Prophet. It walked eleven days from Orison to remind Rimeholt of its line. Svala takes it in through the station's service tunnels. Ilse is waiting for them. She has been burning the Writs her people sign behind the shutters. **Fight 2.**
3. Beaten, Ilse throws the full lockdown. The station's shutters slam and the strain cracks the glacier open under them. They fall into the crevasse together. **Fight 3.**
4. Trapped in the blue ice in the storm, Ilse pinned, Svala exhausted, they're pulled out by a stranger: the Tin Prophet, lowering a bell rope. In the Shutter Hall Ilse lets Svala and the Prophet shelter, but keeps the city shut and the strand locked. "Not yet." Svala: "Do you hear yourself?"

### Scene 6.1: Paper Snow (~70 s)
`EXT. THE GLACIER ABOVE RIMEHOLT · DAY · STORM`
- CAM: WIDE: a lone skier on an endless white slope, the aurora faint through the storm. **Svala**, frost in her braid.
- *Something lands on her sleeve that isn't snow. She peels it off: cream paper, gold edges, a pen-sized space for a name. A Writ.*
- CAM: TILT UP: the snow is full of them. Thousands of Writs, drifting down out of the clouds like slow leaves.
- **SVALA** *(to herself)*: "He's posting them now."
- CAM: WIDE: below the glacier, Rimeholt: every street walled off by folded grey steel. Not a light, not a door.
- CUT TO: `EXT. GLACIER STATION`. Half-buried domes and masts. At the main door, a huge figure stands in the whiteout: bronze and enamel, a tall stained-glass window in its chest glowing amber and violet, swinging a hand bell.
- **TIN PROPHET** *(booming, steady)*: "People of Rimeholt. We open the door to the stranger in the storm. People of Rimeholt. We open the door to the—"
- **SVALA** *(planting her poles, ice crawling out from her boots)*: "Get away from my station."
- *The Prophet turns its smooth, faceless head. The sunburst halo behind it glows.*
- **TIN PROPHET**: "I am a stranger. There is a storm. You see the problem."
- **SVALA**: "I see the Regent's toy."
- CAM: → FIGHT CAM.

▶ **FIGHT 6.1 · Svalla vs Tin Prophet · Glacier station, area 1**

### Scene 6.2: Forty-One (~75 s)
- CAM: MED: the Prophet kneeling in the snow, frost on its enamel, unbothered.
- **TIN PROPHET**: "I am not his. I was built in Orison to ring the hours and say the oath. I said it forty thousand times. Eleven days ago, I heard it."
- **SVALA** *(lowering her hands)*: "...You walked from Orison?"
- **TIN PROPHET**: "I flew until my bellows froze. Then I walked. I do not get cold. I get slow."
- CUT TO: `INT. GLACIER STATION, CONTROL ROOM`. Banks of old switches, a map of Rimeholt's shutter sections glowing on a board. A stove with its door open. **Ilse** is feeding Writs into the fire, one at a time.
- **ILSE** *(without turning)*: "You came through the service tunnel. I knew you would. I designed it."
- **SVALA**: "Jun sends a message." *(She taps on the stove door: two short, one long.)*
- **ILSE** *(not turning)*: "Door open. He always did think that was the answer."
- **SVALA**: "The Regent is coming for the strand, Ilse. The Corner can protect it. We can—"
- **ILSE**: "The rope was cut at the top, on the ninth line, the slackest moment of the year. Somebody planned that for years. Until I know who, nobody comes in."
- **ILSE**: "Forty-one people in this city signed his paper last night. Forty-one. I burned every one."
- **SVALA**: "Did you ask them first?"
- *Ilse's hand stops over the stove.*
- **ILSE**: "I kept them alive. That is the job. That has always been the job."
- **TIN PROPHET** *(ducking in through the door)*: "Your line is about a door."
- **ILSE** *(turning, seeing it, the shutter shield snapping open on her arm)*: "And you brought that in here."
- CAM: → FIGHT CAM.

▶ **FIGHT 6.2 · Svalla vs The Curfew · Glacier station, area 1**

### Scene 6.3: Lockdown (~40 s)
- CAM: MED: Ilse on one knee by the control board. Svala reaches out a hand to help her up.
- *Ilse slaps her palm down on the big red switch instead.*
- **ILSE** *(on the station speakers)*: "Lockdown. All sections."
- *Every shutter in the station slams at once. The building groans. Under their feet, the glacier answers with a crack like a gunshot.*
- **SVALA**: "Ilse, the ice can't take the load—"
- *The floor splits. They both drop into a blue chasm.*
- CAM: TRACK down with them into the crevasse: walls of glowing blue ice, snow falling from far above. They land on a ledge. Ilse is already up, her shutter shield raised, a smoke canister in her other hand.
- **ILSE**: "You should have stayed in Hollowglass."
- CAM: → FIGHT CAM.

▶ **FIGHT 6.3 · Svalla vs The Curfew · Glacier station, area 2 (the crevasse)**

### Scene 6.4: Not Yet (chapter close, ~85 s)
- CAM: WIDE in the crevasse: ice falling. Ilse's leg pinned under a slab. Svala, too tired to lift it, holding the ice off with frost alone.
- **ILSE** *(through her teeth)*: "Go. Climb out. Go."
- **SVALA**: "I'm not leaving you in a storm. That's the whole line, Ilse."
- *A rope falls between them: a thick, frayed bell rope, a brass bell tied to its end, ringing.*
- CAM: LOW, looking up the crevasse: at the lip, the Tin Prophet's glowing halo and huge hands, braced, holding the rope.
- **TIN PROPHET**: "You are strangers in a storm. I am opening the door."
- CUT TO: `INT. THE SHUTTER HALL, RIMEHOLT · NIGHT`. A vast hall of switchboards and folded steel. Rimeholt's strand, a thread of white frost-light, hangs in a locked glass case at the centre. Ilse, wrapped in a blanket, leg bandaged. Svala and the Prophet by the stove. Behind the shutters, faint, the sound of a frightened city.
- **ILSE**: "You can stay the night. Both of you. The city stays closed."
- **SVALA**: "Give us the strand. Come to the Corner. Help us tie it back."
- **ILSE** *(looking at the strand)*: "Not yet."
- *Silence.*
- **SVALA** *(quietly)*: "Do you hear yourself? That's what he says. That's exactly what he says."
- *Ilse doesn't answer. CAM: CLOSE on her face. She heard it.*
- CUT TO: `EXT. GLACIER STATION · DAWN`. The storm has cleared. Svala and the Prophet set out south. CAM: WIDE, following their gaze: on the far horizon above Spindle, a **black palace hanging above the clouds**, three moons burning bright around a ring of dim ones.
- **TIN PROPHET**: "It is lower."
- CARD: **CHAPTER 6 COMPLETE. Rimeholt stays shut.**

---

## Chapter 7: Nine Beats Late
**Play as:** Ninefold · **City:** Spindle · **Stage:** Orbital elevator · **About 16 minutes**
**Opponents:** Tangent (area 1: the elevator car) · Meridian (area 1) · Ninefold, his own echo (area 2: Halfway platform, inside a memory of Weighing Night)
**Outcome:** the team finds the man who cut the oath, and learns his reason was forged. The League Council signs the Writ. Tangent is bound. Ravi joins the Corner.

### Beats
1. Two weeks after the break. Ravi Sethi has been hiding in an abandoned maintenance level of Halfway Station, his mind running nine beats ahead of him since the break: things float when he thinks about them, and a faint mind echo of him walks nine beats behind, still doing what he meant to do. Noor Haddad, his oldest friend, steps out of a doorway she's drawn in the air. She sees the cutter on his bench. He runs for the elevator car. **Fight 1.**
2. Ravi tells Noor everything. Then a second car arrives from below: Meridian, Tomás, Bramble and Burr. Bramble, who was sleeping under the Tether on Weighing Night, remembers a man riding up with watches down his sleeve. Meridian has spent two weeks pulling people out of the wreckage of that night. **Fight 2.**
3. Pinned, Ravi asks them to let him show them why. He stops holding his mind shut and lets them in: they're all standing inside his memory, on the Tether's top platform on Weighing Night, watching him get ready. Ravi tries to stop himself. **Fight 3.**
4. He can't change it. Back in the present he shows them his three years of survey plates. Noor reads them and goes cold: they aren't real. In the margin, a tiny watermark like a folded paper bird. Then the radio: the League Council has voted to sign the Writ. Noor's eyes turn gold mid-sentence. The court's shadow falls across Spindle.

### Scene 7.1: The Ninth Cup of Tea (~75 s)
`INT. HALFWAY STATION, MAINTENANCE LEVEL, THE TETHER · NIGHT`
- CAM: WIDE, slow PUSH IN: a cluttered service deck high on the Tether, the city's lights far below through the lattice. Nine cups of tea on a workbench, each half-drunk. A heavy cutting tool under a blanket.
- CAM: MED: **Ravi Sethi**, grey tailored suit, charcoal dastar, neat beard, nine watch faces down one sleeve, all ticking at different speeds. He glances at a cup. It floats up off the bench into his hand. A moment later a faint, see-through copy of him, his mind echo, reaches for the same cup, nine beats behind.
- **RAVI** *(to the echo, tired)*: "Yes. I know. I already did that."
- *A thin line of light draws itself in the air: a perfect rectangle, a door. It opens. **Noor Haddad** steps through: white geometric coat, structured white hijab, a set square floating at her shoulder.*
- **NOOR**: "You haven't answered your phone in fourteen days."
- **RAVI**: "I answered it. Nine beats early. You hadn't rung yet."
- *She sees the blanket. She lifts it. The cutter.*
- **NOOR** *(very quietly)*: "Ravi. Tell me it wasn't you."
- *He doesn't. His echo, nine beats behind, opens its mouth to say something and doesn't either.*
- *Ravi bolts for the open elevator car on the platform and slams the gate. It drops. Noor draws a door in the air and steps through it into the falling car beside him.*
- **NOOR**: "Don't you dare run from me."
- CAM: → FIGHT CAM.

▶ **FIGHT 7.1 · Ninefold vs Tangent · Orbital elevator, area 1 (the car)**

### Scene 7.2: The Man With the Watches (~75 s)
- CAM: MED: the car has stopped back at Halfway. Ravi sitting against the gate, Noor's set square at his throat. He talks without looking at her.
- **RAVI**: "Three years of plates, Noor. The court was falling. Faster every year. I took it to the Council. They made a subcommittee."
- **NOOR**: "So you cut the sky open."
- **RAVI**: "Two million people live under it."
- *A bell. Down the shaft, a second car rises into view.*
- CAM: OTS from Ravi: in the second car, **Adaeze**, water hanging around her shoulders; **Tomás**; **Bramble**, Burr hunched on her shoulder.
- **BRAMBLE** *(pointing, shaking)*: "That's him. That's the man on the lift. I was sleeping under the Base Station and he went up with watches all down his arm."
- CAM: INSERT: Ravi's sleeve. Nine watch faces. (The same as the cold open in chapter 1.)
- CAM: CLOSE on Adaeze. Two weeks with no sleep. Half a harbour still in her gym.
- **ADAEZE** *(quiet, dangerous)*: "You did this?"
- **RAVI** *(standing)*: "I did."
- **TOMÁS** *(a hand on her arm)*: "Daze."
- *She shakes him off and steps across the gap into Ravi's car. The water comes with her.*
- **ADAEZE**: "Do you know how many people I've pulled out since that night?"
- CAM: → FIGHT CAM.

▶ **FIGHT 7.2 · Ninefold vs Meridian · Orbital elevator, area 1 (the car)**

### Scene 7.3: Let Me Show You (~50 s)
- CAM: MED: Adaeze has Ravi pinned against the car's end gate. The gate is cracking.
- **ADAEZE**: "Why?"
- **RAVI** *(gasping)*: "Let me show you. Don't let go of me. Nobody let go."
- *He stops holding his mind shut. His echo walks up behind him and steps into him. Every watch on his sleeve stops. Every loose thing in the car lifts.*
- CAM: SNAP, the gate bursts outward and the world turns: everyone tumbles out onto a platform. Wind. Night. Fireworks far below. The rope, whole, humming, inside the lattice.
- **NOOR** *(looking around)*: "This is the Top. This is Weighing Night. We're in his head."
- CAM: WIDE: a figure in a long coat crouches over the cutter by the rope. Ravi, two weeks younger. The Ravi who is with them walks towards him.
- **RAVI** *(to himself)*: "Don't. Ravi. Don't."
- **RAVI, THE ECHO** *(without looking up)*: "Two million people."
- **RAVI**: "I know. I know. Put it down."
- *The echo stands, and turns, and they are the same man, nine beats apart.*
- CAM: → FIGHT CAM.

▶ **FIGHT 7.3 · Ninefold vs Ninefold (the echo) · Orbital elevator, area 2 (Halfway platform, lit as the Top on Weighing Night)**
◆ Mirror match. Optional render treatment: the opponent faintly translucent with a nine-frame afterimage. Optional lighting variant: fireworks below, night sky.

### Scene 7.4: Folded Bird (chapter close, ~100 s)
- CAM: MED: the echo is on its knees. Ravi stands over it. Far below, the clerk's voice drifts up: "...And when we... forget..."
- *The echo smiles sadly, lifts the cutter, and makes the cut anyway. The past doesn't change. Nine lights tear away into the sky.*
- CUT TO: `HALFWAY STATION · PRESENT`. Everyone on the platform, shaken. Ravi spreads a stack of glass survey plates on the floor.
- **RAVI**: "Three years. Look at the drift. It was falling."
- *Noor kneels. Looks. Picks one up. Holds it to the light.*
- **NOOR**: "Ravi. These aren't ours."
- **RAVI**: "They're Crown Watch plates, they've got our stamp—"
- **NOOR**: "The grain's wrong. The stamp's too clean. Somebody made these. Somebody very good."
- CAM: INSERT: in the corner of a plate's paper sleeve, a tiny watermark: **a folded paper bird.**
- **TOMÁS** *(rubbing the sleeve between stone fingers)*: "This paper takes a fold like cloth. That's Vellum paper."
- *A radio crackles on the bench.*
- **RADIO**: "...the League Council has voted seven to two to accept the Crown's Writ, to, quote, negotiate from a position of safety. All League officers and staff are bound by—"
- *Noor stands up mid-word. CAM: ECU: gold ink rising in the whites of her eyes.*
- **NOOR** *(her voice gone flat and polite)*: "I'm sorry, Ravi. I'm League staff. I have to report you."
- **RAVI**: "Noor—"
- *She draws a door in the air and walks through it. It closes. She's gone.*
- CAM: WIDE, through the lattice: a vast shadow slides across Spindle as the court comes lower. **Four moons** burn bright.
- *Ravi sits down on the platform. Adaeze looks at him for a long time. Then she holds out her hand.*
- **ADAEZE**: "You went in to save people. You got it wrong. Welcome to my job."
- **RAVI** *(taking it)*: "Where are we going?"
- **ADAEZE**: "My coach's gym. She'll make you tea. Then she'll shout at you."
- CUT TO: `INT. THE CORNER`. Dolores pins the forged plates to the wall under the map, next to **WRITS BREAK.** She taps the folded bird.
- **DOLORES**: "Who in Vellum folds paper like a bird?"
- *Nobody knows. CAM: PUSH IN on the little bird.*
- CARD: **CHAPTER 7 COMPLETE. The League has signed.**

---

## Chapter 8: Fine Print
**Play as:** Paper Tiger · **City:** Vellum · **Stage:** Paper city · **About 15 minutes**
**Opponents:** Mirrorjack (area 1) · Sable Choir, Writ-bound (area 1) · Ledger (area 2: the Roe vault)
**Outcome:** Wen learns who hired her and why. Ledger is called up to the court with two strands. Wen steals back Vesperine's. Eli turns. Both come to the Corner.

### Beats
1. Vellum. Wen Liu sees the forged plates on the front page of every paper the Corner could get to print them, and recognises her own watermark. Three years ago: an envelope, a fee, "a land job." She folds herself flat and slips across the paper roofs of Ledger Street towards the Counting House of Roe. Waiting on the roof is Eli Strand, her old partner, now Ledger's security. **Fight 1.**
2. Eli tells her where the vault is and begs her not to go. She goes. Outside the Great Press, Imani Frost, Writ-bound, is singing each new Writ off the press into binding. **Fight 2.**
3. In the vault, Ledger is waiting with tea. He tells her the truth: the House of Roe's three-hundred-year-old debt, written on his skin; the first marks on his daughter's wrist; the door the Roes owed. **Fight 3.**
4. Ledger, beaten, is pulled up through the skylight by the Regent's voice in his ink, with two strand cases. Wen grabs the third: Vesperine's. The paper stacks come down. Eli is at the skylight with his hand out. At the Corner, Wen tells them she made the plates. Ravi tells her he believed them.

### Scene 8.1: The Bird (~75 s)
`INT. WEN'S ROOM, VELLUM · NIGHT`
- CAM: WIDE: a tiny attic room filled, floor to ceiling, with folded paper animals. Lantern light through a paper window.
- CAM: INSERT: a newspaper on the table. Headline: **"WHO FAKED THE FALL? Crown Watch plates were forged, say Saltmarrow volunteers."** Photo: the plate sleeve, the folded paper bird.
- CAM: CLOSE: **Wen Liu**, ivory suit covered in fold lines, staring at it.
- **WEN** *(whisper)*: "Oh no. Oh, no no no."
- CUT TO: FLASHBACK, three years earlier, desaturated. A dead-drop envelope in a lantern-canal bridge. Inside: a fat stack of notes and a sample plate.
- **WEN, THREE YEARS AGO** *(cheerful, to herself)*: "Scare people off the Tether land, buy it cheap. Nobody gets hurt. Lovely."
- CUT BACK. Wen stands up. She presses her palms together and **folds**, flat as a letter, and slides out under her own door.
- CUT TO: `EXT. LEDGER STREET, THE PAPER ROOFS · NIGHT`. Streets roofed in drying paper sheets, lanterns below glowing through them. Wen unfolds on a rooftop, runs, leaps.
- *On the ridge of the Counting House of Roe, a figure in polished steel scales is sitting, waiting.*
- **MIRRORJACK** *(not getting up)*: "Wen. Go home."
- **WEN**: "Eli. Did you know? Did you know what it was for?"
- **MIRRORJACK**: "I never know what anything's for. That's the whole trick. You taught me that."
- **WEN**: "Then move."
- **MIRRORJACK** *(standing, sad)*: "The Fold and the Mirror. One more time, then."
- CAM: → FIGHT CAM.

▶ **FIGHT 8.1 · Paper Tiger vs Mirrorjack · Paper city, area 1**

### Scene 8.2: The Witness (~50 s)
- CAM: MED: Eli flat on the paper roof, which is sagging. Wen kneels on his chest.
- **MIRRORJACK** *(wincing)*: "Vault's under the Great Press. He sits down there at night with the strands like a man with a stamp collection. Don't go, Wen. He'll have a contract for you before you open your mouth."
- **WEN**: "I've forged better contracts than his."
- *She drops through the paper roof into the street below.*
- CAM: WIDE: Ledger Street. The Great Press thunders in an open hall, printing Writ after Writ. Each sheet floats out into the street and hangs in the air in front of a woman in black bronze armour, her spear grounded like a sentry's: **Imani Frost**, gold-eyed, singing one long note. Each Writ she sings to **glows, seals, and flies away** towards the sky.
- **WEN** *(horrified)*: "She's witnessing them. Her voice is the seal."
- *Imani's song stops. She turns.*
- **IMANI** *(polite, empty)*: "No one passes the press tonight."
- CAM: → FIGHT CAM.

▶ **FIGHT 8.2 · Paper Tiger vs Sable Choir (Writ-bound) · Paper city, area 1**

### Scene 8.3: The Door (~90 s)
- CAM: MED: Imani on her knees, breath gone. Wen goes past her, sorry, and slips through the crack under the vault door.
- CUT TO: `INT. THE ROE VAULT`. Paper stacked to a ceiling lost in shadow. A lamp, a desk, a pot of tea. On the desk, three slim cases, each glowing: slate-grey, violet, and the deep brown of old ink.
- *Behind the desk, sleeves rolled up: **Ledger.** The ink on his forearms moves slowly, like handwriting being written from underneath.*
- **LEDGER**: "Miss Liu. You found me faster than I'd estimated. Tea?"
- **WEN**: "You hired me."
- **LEDGER**: "Through four intermediaries. You do lovely work."
- **WEN**: "You used my work to break the world."
- **LEDGER**: "I paid you very well for it." *(He turns his arm to the light.)* "Do you know what this is? A debt. Three hundred years old. My ancestor signed it to save his family. One door, owed to the Crown. Every eldest Roe has carried it since. It grows."
- *He takes a small photograph from the desk: a girl of nine with his eyes, holding up her wrist. A single dark mark on it.*
- **LEDGER**: "It started on my daughter's birthday."
- **WEN** *(quiet)*: "So you opened the door."
- **LEDGER**: "I paid what we owed. I'm not asking you to forgive me, Miss Liu. I'm asking you to go home."
- **WEN** *(folding her hands into points of paper, sharp as blades)*: "I don't have one. I fold up small."
- **LEDGER** *(standing, sighing, opening the case; the Roe door unfolds onto his arm)*: "Then I'll give you the first move."
- CAM: → FIGHT CAM.

▶ **FIGHT 8.3 · Paper Tiger vs Ledger · Paper city, area 2 (the Roe vault)**

### Scene 8.4: For Old Times (chapter close, ~90 s)
- CAM: MED: Ledger against a toppling stack of paper, coughing. Wen reaches for the cases.
- *The ink on Ledger's arms suddenly writes very fast. A voice comes out of it: calm, old, fond.*
- **THE REGENT** *(from the ink)*: "Come home, Cassius."
- **LEDGER** *(eyes closing)*: "Yes."
- *The ink pulls him up, off his feet, towards the vault's skylight. He grabs two cases as he rises: slate-grey and ink-brown.*
- **WEN** *(lunging, catching the violet case)*: "No!"
- *The skylight shatters. Ledger is gone into the night sky. The stacks start to fall: a landslide of paper.*
- CAM: LOW: at the broken skylight, a silver hand reaches down.
- **MIRRORJACK**: "For old times."
- *Wen looks at the hand. Takes it. He hauls her out as the vault fills to the ceiling.*
- CUT TO: `INT. THE CORNER · DAWN`. The whole Corner looks up as the door opens. Wen in the doorway, dust and paper in her hair, the violet case under her arm. Eli behind her, trying to look like he isn't there.
- **WEN** *(to the room)*: "I'm the one who forged the plates."
- *Silence. Ravi stands up slowly from a bench.*
- **RAVI**: "I'm the one who believed them."
- *A long beat. Dolores puts two mugs down on the ring apron.*
- **DOLORES**: "Sit down, both of you. Tea's going cold."
- **MIRRORJACK** *(from the doorway)*: "...Is there tea for thieves?"
- **DOLORES**: "There's tea for anyone who comes through that door. Wipe your feet."
- CAM: INSERT: Dolores takes a green cap and presses it onto Vesperine on top of the red one, half covering it. *(Its strand is home; its Writ isn't broken yet.)*
- CARD: **CHAPTER 8 COMPLETE. The truth is out.**

---

## Chapter 9: Every Bell in Orison
**Play as:** Tin Prophet · **City:** Orison · **Stages:** Drowned crypt, then Bronze cathedral · **About 16 minutes**
**Opponents:** Ossuary (Drowned crypt, area 1) · Carillon, Writ-bound (Bronze cathedral, area 1: the bell frame) · The Regent (Bronze cathedral, area 2: the ringing chamber)
**Outcome:** the Regent comes down for the first time. Orison signs, but Calla hides its strand among the drowned. The Tin Prophet is broken.

### Beats
1. Three weeks after the break. The court is so low over Orison you can count its windows. A stair of light reaches down from it to the cathedral roof: the Regent is coming down in person. The city council waits on the cathedral steps with a Writ. The Tin Prophet comes home along the causeways, and for the first time we see what's in its glass chest: **Orison's strand**, coiled round its heart since the night the great bell rang by itself. It goes down to the crypt to hide it. Mother Calla, the Keeper, who has never trusted the clockwork, sends her diver Rui Ferreira to block the stair. **Fight 1.**
2. Calla takes the strand into the drowned and hides it among three hundred years of names. The Prophet climbs the tower. In the open bell frame, Yara Monteiro, Writ-bound, holds the great bell's rope, ready to ring it for the Regent. Her mother is on the council. **Fight 2.**
3. The Prophet reminds her who she is, name by name. She tears up her Writ. Then the Regent steps down off the stair of light onto the bell frame. The floor can't hold them both. **Fight 3.**
4. The Prophet wins the fight. It doesn't matter: the council signs. The Regent touches the Prophet's chest, the stained glass shatters, and it goes silent. The great bell rings for the Regent. Yara and Rui carry the Prophet to the Corner, where Marisol says she can fix glass.

### Scene 9.1: The Stair of Light (~80 s)
`EXT. ORISON · DAWN`
- CAM: WIDE: a city of canals and bell towers, mist on the water. Above it, **the court**: a black palace of stone, huge, so close that its galleries and windows are clear. Nine moons turn around a spire at its top. Three burn bright, a fourth at half.
- *A stair made of light unrolls from the court down to the roof of the Bronze Cathedral, step by step, without a sound. Every bell in Orison is silent.*
- CAM: MED: on the cathedral steps, the city council in their chains of office, holding a Writ. A woman at the end, **Councillor Monteiro**, keeps looking up at the bell tower.
- CAM: TRACK along a causeway: **the Tin Prophet**, frost still in its joints from Rimeholt, walking home. CAM: PUSH IN on its stained-glass chest. Behind the glass, coiled round a slow brass heart, a thread of pale gold light: **Orison's strand.**
- **TIN PROPHET** *(to itself)*: "Not on the steps. Somewhere he will not look. Somewhere with the dead."
- CUT TO: `INT. THE DROWNED CRYPT`. Flooded stairs. Candles floating on the black water. Names carved on every wall, thousands of them. A small boat; in it, a tiny old woman in a black lace mantilla on a tall comb, a candle-lit reliquary on her back: **Mother Calla**, the Keeper. Beside the boat, chest-deep in the black water, a big shaven-headed man in a diving suit rolled to the waist, a brass helmet collar round his neck: **Rui Ferreira.**
- **CALLA** *(not turning round)*: "Two hundred years you rang over my head. And not once did you come down."
- **TIN PROPHET**: "I did not know I could. I know now. I have something to hide."
- **CALLA**: "Everybody who comes down here does. Go back up, clockwork. The dead don't want your secrets."
- **RUI** *(wading up the stair, dripping)*: "You heard her. Back up the stairs, bell."
- *Bone blades slide out along both his forearms with a click.*
- CAM: → FIGHT CAM.

▶ **FIGHT 9.1 · Tin Prophet vs Ossuary · Drowned crypt, area 1**

### Scene 9.2: The Rope (~60 s)
- CAM: MED: Rui sitting in the shallows, the cuts on his arms closing as we watch. Calla, in her boat, laughing despite herself.
- **CALLA**: "Fine. Fine. Show me."
- *The Prophet opens its chest. The gold strand uncoils and floats out over the water.*
- **CALLA** *(softly)*: "Oh. Oh, that's ours." *(She takes it in both hands.)* "The dead keep secrets better than the living. Leave it with them."
- *She rows away into the dark between the walls of names, Rui wading beside the boat. The light goes with them.*
- CUT TO: `EXT. BRONZE CATHEDRAL, THE OPEN BELL FRAME · DAY`. The top of the tower, open to the sky, the city of canals far below. The great bell hangs in its frame, the size of a house. The court looms overhead. The stair of light ends a few metres above the frame.
- *The Prophet climbs up through the floor hatch. Standing on the bell's beam, holding its rope, her lines coiled at her hips: **Yara.** Gold in her eyes.*
- **CARILLON**: "Go back down. When he sets foot on the tower, I ring it."
- **TIN PROPHET**: "Yara Monteiro. Why?"
- **CARILLON**: "Mamãe signed. She asked me to. She said it would keep us safe." *(Her voice cracks.)* "Go back down."
- CAM: → FIGHT CAM.

▶ **FIGHT 9.2 · Tin Prophet vs Carillon (Writ-bound) · Bronze cathedral, area 1 (the bell frame)**

### Scene 9.3: Repeat After Me (~85 s)
- CAM: MED: Yara on her knees on the beam, the rope slack in her hand. The Prophet kneels to her height.
- **TIN PROPHET** *(gently, steadily, like reading names off a wall)*: "Yara Monteiro. You climbed the Seven Spires blind at sixteen and came last and laughed. Your grandfather's climbing irons hang in the north tower. You fell off this frame at nine, and I caught you, and you never told your mother. Remember who you are."
- *Yara stares at it. She takes the Writ out of her jacket and tears it in half. The gold runs out of her eyes.*
- **CARILLON** *(whisper)*: "You remember that?"
- **TIN PROPHET**: "I remember everything. I did not know that was the point."
- *A shadow falls over them both. Every candle in the city flickers.*
- CAM: LOW, looking up the stair of light: **the Regent** comes down the last steps. 230 centimetres tall, gaunt, ageless, long silver hair, a robe like a map of the night sky. Nine iron moons turn slowly round his head, three burning bright, a fourth at half. He steps onto the bell frame. The beam groans.
- **THE REGENT** *(warm, fond, like a grandfather)*: "Prophet. I remember your founders. Good bell-makers. They made you to repeat."
- **TIN PROPHET**: "They did."
- **THE REGENT**: "Then repeat after me. *Orison gives its strand to the Crown.*"
- **TIN PROPHET** *(standing)*: "I have repeated for two hundred years. Today, I am going to speak."
- *The bell frame floor gives way under their weight. They fall together into the ringing chamber below: stained glass, bell ropes, the Prophet's own alcove.*
- CAM: TRACK down with them. → FIGHT CAM.

▶ **FIGHT 9.3 · Tin Prophet vs The Regent · Bronze cathedral, area 2 (the ringing chamber)**
◆ The Regent's first appearance. Suggestion: he changes one rule for round 2 only ("In my tower, no one guards"), announced by him on screen. Lower his health or CPU level here: this fight should be winnable by a first-time player.

### Scene 9.4: Rounds Are What I Give You (chapter close, ~90 s)
- CAM: MED: the Regent on one knee among broken bell ropes. One of his moons wobbles in its orbit. The Prophet stands over him, cracked, steaming.
- *The Regent laughs. It's a pleasant laugh.*
- **THE REGENT**: "Very good. You won a round." *(He stands, easily.)* "Rounds are what I give you."
- CAM: SNAP through the stained-glass window to the steps far below: the council signing the Writ, one after another. Councillor Monteiro last, crying.
- *The Regent lays one hand flat on the Prophet's chest. Gently. The stained glass shatters outward in a burst of colour. The halo behind its head goes dark. It falls.*
- **CARILLON** *(screaming from the hatch above)*: "NO!"
- *Above them, by itself, the great bell begins to ring. Slow. For the Regent.*
- CAM: CLOSE on the Regent, turning his head as if listening to something under the city.
- **THE REGENT**: "A strand. Hidden with the dead." *(Amused.)* "Keep your secret, Keeper. I'll come back for it."
- *He walks up the stair of light. It rolls up behind him.*
- CAM: WIDE over Orison: three moons bright, and now two **half-lit**.
- CUT TO: `INT. THE CORNER · NIGHT`. The door bangs open. Yara, her lines frayed, and Rui, still dripping, carrying the Tin Prophet between them like a fallen bell. They lay it on the boxing ring.
- *Everyone stops. Bramble covers her mouth. Then Marisol pushes through, rolling up her sleeves.*
- **MARISOL**: "Bring it to my furnace. I can fix glass."
- CARD: **CHAPTER 9 COMPLETE. Orison has signed.**

---

## Chapter 10: The Highland Bridge
**Play as:** Caber · **City:** Cairnmoor · **Stage:** Highland bridge · **About 16 minutes**
**Opponents:** Tremolo, Writ-bound (area 1) · Ledger (area 1) · Gravel Saint, Writ-bound (area 1, the deck breaks to area 2: the gorge ledge)
**Outcome:** Cairnmoor tears up its Writ, the first city to do it. Its strand falls out of the Crown into Tomás's hands. Bramble tears up her own papers. Ledger leaves shaken.

### Beats
1. The Corner. Marisol has re-leaded the Tin Prophet's chest with new glass; it wakes. But Tomás is missing. Pilar rings from Cairnmoor: Ledger came to the house with Bramble's Foundling House papers, bought up as debt, and Tomás signed a Writ to make him leave her alone. Fergus: it's his town, and he knows a story they need to hear. Bramble goes with him.
2. The Highland Bridge, wind and sheep. Cairnmoor's people have gathered. The bridge is held by Kaito Mori, League bridge inspector, bound when the League signed. Fergus challenges him the old Cairnmoor way. **Fight 1.**
3. Kaito tears up his Writ. Ledger arrives with Tomás, gold-eyed, at his side. Fergus starts telling the crowd the old story of Ishbel Muir and Tobiah Roe. Ledger knows how it ends and attacks him to stop it. **Fight 2.**
4. Fergus finishes the story, loud. Ledger sends Tomás. **Fight 3.** The bridge deck breaks under two giants.
5. On the gorge ledge, Tomás won't tear up his Writ: it's what keeps Bramble's papers out of Ledger's hands. Bramble takes the papers herself and tears them up. Tomás's Writ crumbles. Up on the bridge, all of Cairnmoor tears up its Writ. A grey star falls out of the sky into Tomás's hands.

### Scene 10.1: New Glass (~85 s)
`INT. THE CORNER, MARISOL'S FURNACE (A FORGE SET UP IN THE GYM'S YARD) · NIGHT`
- CAM: CLOSE: molten glass flowing from Marisol's hands into lead lines across the Prophet's open chest. The new window: little figures in coloured glass. A diver, a stone man, a girl and a hawk, a woman with a hammer.
- **MARISOL** *(muttering)*: "Hold still. You're the worst client I've ever had."
- *The new glass cools and glows. The Prophet's halo flickers on.*
- **TIN PROPHET** *(slowly)*: "I was asleep. I dreamed of the hours. Somebody put you in my window."
- **MARISOL**: "You're welcome."
- CAM: PULL OUT to the gym: Bramble pacing by the door, Burr on her shoulder, shifting from foot to foot. Fergus on the phone, huge hand around a tiny handset.
- **FERGUS**: "Pilar, slow down. He what?"
- CUT TO: FLASHBACK, `INT. THE ARRIETA KITCHEN, CAIRNMOOR · TWO DAYS AGO`, desaturated. Ledger at the kitchen table, a folder in front of him.
- **LEDGER** *(apologetic)*: "The Tether Foundling House sold its debts last month. All of them. Its children's papers included. The girl is, in law, owed to me."
- **TOMÁS** *(standing over him, enormous)*: "She's not owed to anybody."
- **LEDGER**: "Then sign, and I'll put her papers in a drawer and forget them."
- *Tomás signs. CAM: ECU: gold rising in his eyes.*
- **TOMÁS** *(quiet)*: "Leave her be."
- CUT BACK. Fergus puts the phone down.
- **FERGUS**: "I'm going home. It's my town. And I know a story they need to hear."
- **BRAMBLE** *(already at the door with her coat on)*: "I'm coming."
- **FERGUS**: "You are not."
- *Burr's bell rings, once, firmly.*
- **FERGUS** *(sighing)*: "...You are."
- CUT TO: `EXT. THE HIGHLAND BRIDGE · DAY`. A long stone bridge over a gorge, wind, a river far below, sheep wandering the parapet. A crowd of Cairnmoor folk at the town end. At the middle of the bridge stands **Kaito Mori**, orange workwear, League inspector's badge, a tuning-fork staff humming in his hand. He is standing a metre above the deck, on nothing, the fork's note holding him up. Gold in his eyes.
- **KAITO**: "This bridge is closed by order of the Crown. I can hear every stone in it. Don't make me find the breaking one."
- **FERGUS** *(to the crowd, rolling up his sleeves)*: "Then I challenge the bridge-keeper. The old way. Who'll stand witness?"
- *Every hand in the crowd goes up.*
- CAM: → FIGHT CAM.

▶ **FIGHT 10.1 · Caber vs Tremolo (Writ-bound) · Highland bridge, area 1**

### Scene 10.2: The Story of the Door (~80 s)
- CAM: MED: Kaito sitting on the parapet, staff across his knees, crying quietly. A sheep leans on him.
- **KAITO**: "I could hear it breaking. The whole city. Every wall, every house. I thought the Writ would hold it together."
- **FERGUS** *(sitting down next to him)*: "That's not your job, son. Your job's to tell us where the crack is. We do the holding."
- *Kaito takes out his Writ. Tears it. The gold leaves his eyes.*
- CAM: WIDE: a dark car comes up the road. **Ledger** gets out. Beside him, filling the road, **Tomás**, silent, gold-eyed.
- **BRAMBLE** *(starting forward)*: "Tomás!" *(He doesn't look at her. Fergus catches her shoulder.)*
- **LEDGER** *(to the crowd)*: "Good people of Cairnmoor. Your city signed a lawful contract. I'm here to see it kept."
- **FERGUS** *(standing, turning to the crowd, big storyteller's voice)*: "Before you collect, Mr Roe, a story. You all know it. Ishbel Muir climbed the mountain with eight others to pull down the Regent. And in the court she saw the Vellum clerk, Tobiah Roe, sign something in secret. A little paper. In living ink."
- *Ledger's hands twitch. The ink on them speeds up.*
- **FERGUS**: "And Ishbel asked him, *Tobiah, what did you sign?* And he said—"
- **LEDGER** *(sharp, for the first time)*: "That's enough."
- **FERGUS** *(grinning)*: "Oh, no, Mr Roe. That's the good bit."
- *Ledger takes off his jacket.*
- CAM: → FIGHT CAM.

▶ **FIGHT 10.2 · Caber vs Ledger · Highland bridge, area 1**

### Scene 10.3: Collect (~60 s)
- CAM: MED: Ledger on his back on the stones. Fergus stands over him and finishes the story at the top of his voice, to the whole crowd.
- **FERGUS**: "And Tobiah said: *I owe the Crown one door.* And the Roes kept that debt three hundred years in their skin. And when the door was finally opened, it wasn't the Roes who paid. It was us." *(He looks at the crowd.)* "It was every one of us. And our line is *what we break, we mend.* We broke our word. We can mend it."
- *Murmurs. People looking at the Writs pinned to their own doors back in town, at their neighbours.*
- **LEDGER** *(getting up on one elbow, bitter)*: "Mr Arrieta. Collect."
- *Tomás steps forward. The bridge takes his weight with a groan.*
- **BRAMBLE**: "Tomás, don't!"
- **FERGUS** *(squaring up to his oldest friend, softly)*: "Nineteen wins to your none, Tomás. I'm still ahead on the caber."
- *Tomás doesn't smile. He raises his stone hands.*
- CAM: → FIGHT CAM.

▶ **FIGHT 10.3 · Caber vs Gravel Saint (Writ-bound) · Highland bridge, area 1**
◆ Suggestion: force the deck break at the start of round 2, so the fight finishes on the gorge ledge (area 2).

### Scene 10.4: Nobody Owns Me (chapter close, ~110 s)
- CAM: WIDE: a section of the bridge has fallen. On the gorge ledge below, among broken stone, Tomás and Fergus lie side by side, both wrecked. Tomás tries to stand and can't.
- **FERGUS**: "Tear it up, you great lump."
- **TOMÁS** *(gold in his eyes, pleading)*: "It's for her papers. If I tear it, they take her."
- CAM: HIGH: Bramble climbing down the broken bridge on a rope she's shot into the parapet, Burr diving ahead. Burr swoops past Ledger, who's leaning over the edge, and snatches the folder out of his case in his gear-wheel talons.
- **LEDGER**: "Give that—"
- *Bramble takes the folder from Burr. Inside: her papers. A photo of her at eight, scowling. She looks at it a long time.*
- **BRAMBLE** *(to Ledger, to the sky, to everyone)*: "Nobody owns me. Not them. Not you. Not him."
- *She tears them up. The pieces whirl away down the gorge.*
- CAM: ECU on Tomás: the gold drains from his eyes. In his coat pocket, his Writ crumbles to grey ash.
- **TOMÁS** *(hoarse)*: "...Mija."
- *She jumps the last metre into his arms.*
- CAM: CRANE UP to the bridge: Councillor Ross, at the front of the crowd, takes out Cairnmoor's Writ. Looks at Tomás and the girl. Tears it in half. Behind him, every person in the crowd pulls the copy off their door, out of their coat, and tears it. A blizzard of paper blows down into the gorge.
- CAM: WIDE of the sky: in the ring of nine moons, **Cairnmoor's moon goes dark.** A grey star breaks loose from the Crown and falls across the whole sky, slow, beautiful, down into the gorge, into **Tomás's open stone hands.**
- *On the bridge, Ledger watches Bramble. His own daughter's age, nearly. The ink on his hands has stopped moving. Then it starts again, pulling, calling. He goes to his car without a word.*
- **FERGUS** *(on his back, to the sky, satisfied)*: "And that's how the story goes."
- CUT TO: `EXT. THE HIGHLAND BRIDGE · NEXT MORNING`. The whole town mending the bridge. Kaito tapping each stone with his fork and listening. Kaito holds the keystone in the air on its note while Tomás sets it, with Bramble sitting on his shoulders telling him he's doing it wrong.
- CARD: **CHAPTER 10 COMPLETE. Cairnmoor is free.**

---

## Chapter 11: The Long Way Up
**Play as:** Bramble & Burr · **City:** Spindle · **Stage:** Orbital elevator · **About 16 minutes**
**Opponents:** Sable Choir, Writ-bound (area 1: the car) · Tangent, Writ-bound (area 2: Halfway platform) · Mirrorjack (area 2, at the Top)
**Outcome:** the team climbs the Tether with seven strands. Imani and Noor are freed; Vesperine goes dark. Ilse opens the door. Eli's con gets them to the gate, and the Regent lets them in.

### Beats
1. The Corner, a council of war. On the boxing ring, the strands: Saltmarrow, Cairnmoor, Hollowglass (Ngaire brings it now the grove has healed), Halogen (still in Dev's chest), Vesperine (in Wen's case), Orison (Calla's crypt boat comes up Saltmarrow harbour with it, Rui at the oars). Missing: Rimeholt, Vellum, and Spindle's, which is the cut end of the rope itself, at the top of the Tether. The new Knot has to be tied up there. Eli's plan: the Regent has been asking about the ninth-line girl. Eli brings Bramble in as his "prisoner," and the gate opens. Tomás says no. Bramble says yes.
2. The climb. On the car's roof, Imani, Writ-bound, sings the Tether's cables until they shake. **Fight 1.**
3. Jun drums her back to herself. Vesperine goes dark. At Halfway Station every door leads back to Halfway Station: Noor, Writ-bound, folding the Tether's doors in on themselves. Ravi can't lift a hand to her. Bramble can. **Fight 2.**
4. Ravi reminds Noor of a drawing she made. She tears up her Writ. Below them the shaft's lights go out, one by one: Ilse Brandt, climbing out of the dark on her grapple line, with Rimeholt's strand. She lets her shield fall, gives the strand to Bramble, and says sorry to Jun. At the Top, under the court's gate, Eli turns to Bramble: fight me like you mean it, they're watching. **Fight 3.**
5. It works too well. The gate opens anyway. The Regent wanted them all to come.

### Scene 11.1: Six Strands (~90 s)
`INT. THE CORNER · NIGHT`
- CAM: HIGH, looking straight down on the boxing ring: five threads of light laid out on the canvas (sea-green, slate-grey, amber, violet, gold) and a sixth, blue, glowing in Dev's chest where he sits on the ropes. The whole Corner crowded around.
- **RAVI** *(at the chalk map)*: "The cut end of the rope is at the top of the Tether. Spindle's strand. That's where it has to be tied. All nine strands, nine carriers, and they have to mean it."
- **WEN**: "Vellum's is in the Crown. Rimeholt won't open the door."
- **ADAEZE**: "Then we tie what we've got and argue for the rest."
- **DOLORES**: "So we go up."
- **MIRRORJACK** *(feet on a bench)*: "Here's the thing. Ledger's been asking after the girl. The one who was meant to say the last line. The old man wants her. So I walk in as one of his, with her as my prisoner, and they open the gate for me."
- *His scales ripple: for a moment he's a tall grey Crown guard. Then he's Eli again.*
- **TOMÁS** *(standing; the floor creaks)*: "No."
- **BRAMBLE**: "Yes."
- **TOMÁS**: "Mija—"
- **BRAMBLE**: "I ran away from saying it once. I'm not running again." *(Burr's bell rings.)* "And Burr says yes."
- CUT TO: `EXT. THE TETHER · NIGHT`. CAM: WIDE, CRANE UP alongside an open elevator car climbing the lattice. Spindle's towers falling away below. The court above, huge, blotting out stars.
- *A note shivers down the cables, high and sweet and wrong. The whole Tether hums. The car shakes.*
- CAM: TILT UP to the car's roof: **Imani**, war skirt whipping in the wind, spear planted in the roof, gold-eyed, singing, one hand on a cable.
- **JUN** *(gripping the rail)*: "Imani!"
- *Bramble's already climbing the ladder to the roof, bow on her back, Burr flying up ahead of her.*
- **BRAMBLE**: "I've got her. Hold the car steady."
- CAM: → FIGHT CAM.

▶ **FIGHT 11.1 · Bramble & Burr vs Sable Choir (Writ-bound) · Orbital elevator, area 1 (the car)**

### Scene 11.2: Halfway, Again (~80 s)
- CAM: MED: Imani kneeling on the car roof, out of breath. Jun climbs up beside her and starts drumming on the rail with his sticks: a slow pattern, then the big opening bars of *The Ninth Lantern.*
- *Imani's head comes up. Her lips move with the music before she knows it.*
- **IMANI** *(slowly)*: "Jun. The session drummer."
- **JUN**: "Hi."
- *She takes Vesperine's Writ out of her sleeve, and tears it. The gold leaves her eyes.*
- CAM: WIDE of the sky: **Vesperine's moon goes dark.**
- *The car bumps to a stop. The doors open onto a station platform: HALFWAY. The team steps out. Bramble opens the far door. It opens onto: HALFWAY. Same platform. Same team, seen from behind.*
- **RAVI** *(sick)*: "She's folding the doors."
- *A rectangle of light draws itself in the air. **Noor** steps out of it, gold-eyed, set square circling her.*
- **NOOR**: "Go home, Ravi. Every door on this Tether goes back to where it started now. You'll never reach the Top."
- **RAVI** *(he can't raise his hands)*: "Noor..."
- *Bramble steps in front of him. Burr's headlamp narrows.*
- **BRAMBLE**: "He can't hit you. I can."
- CAM: → FIGHT CAM.

▶ **FIGHT 11.2 · Bramble & Burr vs Tangent (Writ-bound) · Orbital elevator, area 2 (Halfway platform)**

### Scene 11.3: The Door in the Storm (~100 s)
- CAM: MED: Noor down on the platform, her set square fallen. Ravi kneels and unfolds a crumpled sheet of drafting paper from his coat.
- **RAVI**: "You drew this. The Top station. Look. A door on every floor. You wrote in the margin. *So nobody is ever stuck.*"
- CAM: INSERT: the drawing, and in neat handwriting: *so nobody is ever stuck.*
- *Noor looks at it. Takes her Writ from her coat. Tears it. The gold goes.*
- **NOOR** *(whisper)*: "Ravi. I reported you."
- **RAVI**: "I cut the sky. We're even."
- *Below them, a work light goes out. Then another. Then another, climbing. Everyone looks down the shaft.*
- CAM: HIGH, looking down the lattice into the dark. A grapple line hisses up out of it and bites into the platform rail. Up it, hand over hand, coat streaming: **Ilse Brandt.** A glass case strapped across her back. In it, a white thread of frost.
- *She swings over the rail onto the platform. She looks only at Bramble.*
- **ILSE**: "You're the child who's meant to say the last line."
- **BRAMBLE** *(chin up)*: "Yes."
- **ILSE**: "I came to see if you could." *(A long look.)* "Rimeholt has been shut for three weeks. Forty-one people signed his paper because they were frightened, and I burned their names, and I told myself that was shelter."
- *She unstraps the shutter shield from her arm and lets it go over the rail. It falls away down the shaft, a long ringing clang into the dark.*
- **ILSE** *(quiet)*: "We open the door to the stranger in the storm."
- *She holds out the case to Bramble.*
- **ILSE**: "I'm too old to be reminded and too stubborn to be told. You're neither. Carry it."
- *She turns to go. Jun is standing at the rail.*
- **JUN**: "Hi, boss."
- **ILSE** *(a long moment)*: "Jun." *(Then, the word she has never said.)* "Sorry."
- *She steps off the rail on her line and is gone into the dark. Jun stares after her. He taps the rail: two short, one long.*
- CUT TO: `EXT. THE TOP OF THE TETHER · NIGHT`. Wind. The cut end of the rope hangs, frayed, glowing faintly. Directly above, close enough to touch, **the court's gate**: huge black doors in the palace's underside, watched by tall figures in shadow.
- *Eli's scales ripple and settle: he's a tall grey Crown guard again.*
- **MIRRORJACK** *(low, to Bramble)*: "Right, kid. You're my prisoner. They're watching. Fight me like you mean it or they'll know."
- **BRAMBLE**: "Like I mean it?"
- **MIRRORJACK**: "Make it look real."
- **BRAMBLE** *(to Burr)*: "Burr. Make it look real."
- **MIRRORJACK**: "...Wait, not that real—"
- CAM: → FIGHT CAM.

▶ **FIGHT 11.3 · Bramble & Burr vs Mirrorjack · Orbital elevator, area 2 (the Top platform under the court)**

### Scene 11.4: Bring Them All In (chapter close, ~60 s)
- CAM: MED: Eli flat on the platform, back in his own face, Burr perched on his chest.
- **MIRRORJACK** *(muffled)*: "Ow. That was supposed to be pretend."
- **BRAMBLE**: "Burr didn't know."
- *The great black doors overhead groan. Light pours down out of them, cold and gold.*
- **THE REGENT** *(his voice everywhere, warm, amused)*: "Bring her in. Bring them all in. I've waited three hundred years to meet the people who'd climb up here."
- *A stair of light unrolls down to the platform.*
- **ADAEZE** *(to the team)*: "He wanted us to come."
- **DOLORES** *(hefting her father's maul; thunder rolls somewhere below)*: "Course he did. Everyone wants an audience." *(To Bramble.)* "Stay behind me, pet."
- **BRAMBLE**: "No."
- **DOLORES** *(a tiny smile)*: "Fair enough."
- CAM: Bramble pauses on the first step and looks down. CAM: HIGH, her POV: Spindle, tiny, a ring of lights, and somewhere down there the Foundling House.
- *She turns and climbs. They all climb. Into the light.*
- CARD: **CHAPTER 11 COMPLETE. The gate is open.**

---

## Chapter 12: The Court Above
**Play as:** Velvet Hammer · **Stage:** The Regent's court · **About 22 minutes**
**Opponents:** Ledger (area 1: the throne room) · The Regent (area 1) · The Regent, crown unbound (area 2: the crown room)
**Outcome:** Cassius gives the Vellum strand back. Dolores beats the Regent twice. Nine carriers tie a new Knot. The cities say the oath. The Regent says it too, and lets the Crown go. The Regent (fair) is unlocked.

### Beats
1. The court. The Regent's first rule: **in my court, no one stands together.** The team is pulled apart and pinned in gold light round the walls of the throne room. Only Dolores is left standing, because she isn't carrying a strand. Between her and the throne: Cassius Roe. **Fight 1.**
2. Dolores sits Cassius down like a fighter between rounds. "Who's in your corner?" He refuses the Regent, and gives her Vellum's strand. Vellum goes dark. The Regent stands. "Mrs Quinn. You aren't even carrying a strand." "No, love. I'm carrying them." **Fight 2.**
3. Beaten, the Regent stops being kind. The team falls free of the walls. The star-map wall behind the throne breaks into the crown room, open to the stars. **Fight 3**, with Dolores's whole team in her corner.
4. The Regent on one knee: *they'll forget.* Bramble: *and when we forget, we will be reminded.* Noor and Ravi patch the Tether's old Weighing broadcast through. Nine carriers tie the Knot, each with their city's line, while the people of all nine cities say it with them. Spindle and Orison tear up their Writs. Bramble says the ninth line. Dolores asks the Regent his name. He says the first line, and lets the Crown go.
5. Epilogue: the Corner, a week later. A chalked sign.

### Scene 12.1: No One Stands Together (~80 s)
`INT. THE REGENT'S COURT, THE THRONE ROOM`
- CAM: WIDE, slow PUSH IN: a vast hall of black stone. Long galleries open to the night. Behind the throne, a whole wall painted as a map of the stars. On the throne, **the Regent**, resting his chin on one hand. Around his head the moons turn: Vellum, Spindle and Orison (half) bright, six dim.
- *The team spreads out along the floor: Adaeze, Tomás, Bramble and Burr, Jun and Imani, Wen and Eli, Ravi and Noor, Marisol, Dev, Svala, the Tin Prophet, Dolores.*
- **THE REGENT** *(fond)*: "Look at you. A diver. A quarryman. A child. A drummer. Do you know, the last nine who came up here were exactly as ordinary?" *(He lifts one finger.)* "In my court, no one stands together."
- *Gold light. Every one of them slides backwards across the floor as if the hall had tilted, and is pinned flat against the walls, struggling. Strands glowing in their fists.*
- *Only one person is still standing in the middle of the floor: Dolores. Nobody pinned her. She isn't holding anything.*
- **THE REGENT** *(mildly surprised)*: "Ah. The one with no strand."
- *From the side of the throne, a figure steps down into her path. Burgundy three-piece. Ink crawling. The Roe door unfolding onto his arm. **Cassius.***
- **LEDGER** *(tired)*: "Go back, Mrs Quinn. He'll keep the girl and let the rest of you go home. That's the best deal anyone's going to get."
- **DOLORES** *(taping her hands as she walks, not slowing)*: "I've been in a lot of corners, son. You're in the wrong one."
- CAM: → FIGHT CAM.

▶ **FIGHT 12.1 · Velvet Hammer vs Ledger · The Regent's court, area 1 (the throne room)**

### Scene 12.2: Who's In Your Corner (~110 s)
- CAM: MED: Cassius on the floor. Dolores fetches the stool from the side of the throne room (it's a footstool of the Regent's; she doesn't ask), sits him on it, puts a towel round his neck, and holds a water flask to his mouth, exactly like a cornerman between rounds.
- **DOLORES**: "Breathe. In through the nose. Who's in your corner, Cassius?"
- **LEDGER** *(after a long time)*: "...Pip."
- **DOLORES**: "Then what are you doing up here? Go and be in hers."
- *Cassius looks at his hands. The ink is crawling, writing, calling. He looks up at the throne.*
- **LEDGER** *(standing, voice shaking, then steady)*: "The House of Roe owed you one door. I opened it." *(He takes the last slim case from his coat: deep brown light.)* "We're square."
- *The ink on his hands stops. For the first time in his life, it is perfectly still.*
- **THE REGENT** *(quietly)*: "Cassius."
- **LEDGER** *(not turning round, pressing the case into Dolores's taped hands)*: "*Our word is given, never sold.* I sold it. Give it back to them for me."
- CAM: WIDE of the Crown: **Vellum's moon goes dark.**
- *Cassius walks down the length of the throne room and out of the gate, and doesn't look back.*
- *The Regent stands. Two metres thirty. The moons turn faster.*
- **THE REGENT**: "Mrs Quinn. You aren't even carrying a strand. You've no share at all, have you? Your father's maul, a borrowed storm and a little knack for reading people."
- **DOLORES** *(nodding at the team pinned round the walls)*: "No, love. I'm carrying them."
- **THE REGENT**: "Then let us see what I allow."
- CAM: → FIGHT CAM.

▶ **FIGHT 12.2 · Velvet Hammer vs The Regent · The Regent's court, area 1 (the throne room)**
◆ The Regent changes one rule each round, announced on screen in his voice (combat's rule list). Team members visible pinned to the back walls of the stage.

### Scene 12.3: I'll Stop Being Kind (~50 s)
- CAM: MED: the Regent on one knee on the throne steps. Silence. Then, along every wall, the gold light flickers, and one by one the team drops free of it and lands on their feet.
- **ADAEZE** *(rubbing her wrists)*: "Rules break, then."
- **THE REGENT** *(standing, no longer warm)*: "Very well. I have been kind for three hundred years. I'll stop."
- *He raises both hands. The star-map wall behind the throne cracks top to bottom and falls away. Beyond it, the crown room, open to the real stars, and the cut end of the rope hanging through the floor. Two moons blaze. The Regent's robe fills with the night.*
- *Dolores rolls her shoulders. Behind her, without anyone saying a word, the team forms up: Adaeze with a towel, Tomás with the water, Bramble with the stool.*
- **DOLORES** *(not looking back)*: "Everyone's in my corner, then."
- **ADAEZE**: "Always were, Coach."
- CAM: → FIGHT CAM.

▶ **FIGHT 12.3 · Velvet Hammer vs The Regent (crown unbound) · The Regent's court, area 2 (the crown room)**
◆ The final fight: the Regent at full strength, a rule change every round. Between rounds, optional 3-second corner shot of the team.

### Scene 12.4: We Hold (finale, ~4 minutes)
- CAM: WIDE in the crown room: the Regent on one knee, the Crown slipping on his brow. Dolores stands over him, the maul crackling, swaying on her feet.
- **THE REGENT** *(not angry; tired, sure)*: "They'll forget. You know they will. Three hundred years and they forgot every word. I'm the only one who never forgets. That's why it has to be me."
- *A small figure steps out from behind Dolores.*
- **BRAMBLE**: "And when we forget, we will be reminded."
- *The Regent looks at her for a long time.*
- **RAVI** *(at the edge of the floor, by the hanging rope)*: "Noor. The old Weighing broadcast mast. Is it still wired?"
- **NOOR** *(drawing a door to the Tether's top and reaching through it into a junction box)*: "It is now."
- CAM: INSERT, quick cuts: radios crackle on in Saltmarrow, Cairnmoor, Vesperine, Vellum, Hollowglass, Halogen, Rimeholt, Orison, Spindle. Screens in bars. Speakers in squares.
- CAM: MED: the team gathers round the cut end of the rope. Each holds their strand.
- **EVERYONE** *(ragged, not together)*: "We hold, and do not keep."
- CAM: CLOSE, one by one, each carrier ties their strand into the rope's end as they speak. Between each line, a quick cut to the city listening.
- **ADAEZE**: "We leave no one in the water." *(Saltmarrow quay: Chidi, Hanne and her girls, the harbour rescue, saying it with her.)*
- **TOMÁS**: "What we break, we mend." *(The Highland Bridge: Pilar, Fergus, Kaito, the whole town.)*
- **IMANI** *(singing it, Jun keeping time on the rope's lattice)*: "We sing for those who cannot." *(Vesperine: the opera steps, crowded.)*
- **WEN**: "Our word is given, never sold." *(Vellum: on Ledger Street, Cassius stands in a doorway holding a small girl's hand. He says it too. CAM: INSERT: the mark on Pip's wrist fades.)*
- **MARISOL**: "We tend the fire and do not feed it." *(Hollowglass: Ngaire in the Ringing Grove, the glass singing along.)*
- **DEV** *(pulling the blue strand out of his own chest, gasping)*: "What runs through one runs through all." *(Halogen: Bea on a pylon, the city lights holding steady by themselves.)*
- **SVALA**: "We open the door to the stranger in the storm." *(Rimeholt: Ilse in the Shutter Hall, palm on the big switch. She pulls it. Every shutter in the city folds open. People step out into the snow.)*
- **TIN PROPHET**: "We remember those who came before." *(Orison: Calla in her boat among the drowned names, Rui holding the lamp; on the cathedral steps the council tears up its Writ. Orison's moon goes dark.)*
- *Ravi takes the cut end of Spindle's strand in both hands. He looks at Bramble.*
- *In Spindle, in the square in front of the Hall of Weights, thousands of people are watching the broadcast. Someone tears up a copy of the League's Writ. Then everyone does. Spindle's moon goes dark.*
- **BRAMBLE** *(clear, to the Regent's face)*: "And when we forget, we will be reminded."
- **EVERYONE, AND NINE CITIES** *(together, this time)*: "We hold, and do not keep."
- *Ravi ties the last knot.*
- CAM: WIDE, outside the court: light runs down the rope, and the nine strands don't pull back into a rope that binds the sky. They loop and tie into **a ring of nine knots** around the top of the Tether, burning gently. The League's emblem, made real. All over the nine cities, people look at their hands. The gifts are still there. They're theirs now. Held, not kept.
- CUT BACK: the crown room. The Regent kneels with an empty Crown; every moon dark. He looks very old, suddenly, and very small for someone so tall.
- *Dolores holds out a taped hand to help him up.*
- **DOLORES**: "What's your name, love?"
- *He hasn't said it in three hundred years.*
- **THE REGENT**: "...Anselm."
- **BRAMBLE**: "Say it with us, Anselm."
- **ANSELM** *(slowly)*: "We hold..." *(His voice breaks.)* "...and do not keep."
- *He lifts the Crown off his head with both hands and lets it go. The nine iron moons drift up out of the crown room, apart from each other, higher and higher, and become **nine new stars**, one over each city.*
- CAM: WIDE: the court settles, slow as a ship docking, onto the top of the Tether, and is still.
- CUT TO: `EXT. THE CORNER, SALTMARROW · A WEEK LATER · MORNING`. The gym's old sign: QUINN'S HARBOUR BOXING CLUB. Under it someone has chalked: **THE LEAGUE.**
- *Dolores comes out with a mug of tea, looks at it, sighs, and rubs it out with her sleeve. Then she takes the chalk and writes it again, neater, with nine little knots round it.*
- *Inside, through the window: a queue of new people with strange gifts, and Adaeze, Tomás and Bramble at a folding table taking names.*
- CARD: **THE END.**
- CARD: **Unlocked: The Regent (fair).** *"He's agreed to fight by the rules. He's still learning which ones."*

---

## Running time

| Ch | Cutscenes | Fights | With retries |
|---|---|---|---|
| 1 | 5:20 | 3 | ~16 min |
| 2 | 4:40 | 3 | ~15 min |
| 3 | 4:15 | 3 | ~15 min |
| 4 | 4:25 | 3 | ~15 min |
| 5 | 4:20 | 3 | ~15 min |
| 6 | 4:30 | 3 | ~15 min |
| 7 | 5:00 | 3 | ~16 min |
| 8 | 5:05 | 3 | ~15 min |
| 9 | 5:15 | 3 | ~16 min |
| 10 | 5:35 | 3 | ~16 min |
| 11 | 5:30 | 3 | ~16 min |
| 12 | 8:00 | 3 | ~22 min |
| **Total** | **about 62 min** | **36** | **about 3 hours 10 minutes** |

Fights estimated at 3 minutes each (best of three, 90-second rounds), plus a retry rate of about one in three for a new player.

## Open items
- The Regent's per-round rule list belongs to combat; chapter 12's scenes only need the rule's short on-screen name and one line from him per rule.
- Writ-bound look (gold in the eyes) needs art and chartech; health-bar gold edge needs ui.
- Moon brightness in the sky needs render/stages: nine lights, brightness 0, 0.5 or 1 per moon, set per chapter.
