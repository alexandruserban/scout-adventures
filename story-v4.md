# Scott's Journey Through the Domes: Story and Level Design (v4)

This version builds on [story-v3.md](story-v3.md): it keeps the fixed level layout, editor specs, and the Level 1 intro card untouched, sharpens Scott's voice and native banter across every dome, adds key in-level quest/boss event bubbles, and refines the Level 16 alien-table twist into the escalating absurdity of Levels 17–22.

---

## 1. Game-wide conventions

### Dialog and speech
- Whenever a character speaks, a **speech bubble** appears over their head.
- Lines in `[brackets]` describe how to say it or what happens on screen. They are not shown to the player.
- Talking to a native shows one of that dome's native lines, picked in turn or at random.
- **Dialog stays inside its own dome.** Speech bubbles (Scott's included) never mention another dome, its people, its bosses or what happened there. The natives of a dome know nothing about the other domes. (The full-screen start and end text cards are Scott's narration and may look back on the journey.)

### Level flow (every dome)
1. **Start text**: a full-screen text card that Scott narrates.
2. **Arrival line**: Scott's first speech bubble when the level starts.
3. **Play**: talk to natives, do the quest (optional), survive the impediment.
4. **Boss**: the arena shuts behind Scott and the boss drops in (no on-screen title).
5. **Portal**: it opens when the boss dies, and Scott walks in.
6. **End text**: a full-screen text card.
7. **World map**: the next dome is selected.

### Dome sign
- At the far left of every dome there is a **sign with the dome's name**.

### Boss sign
- Just before every boss arena there is a blinking red **"BOSS AHEAD!"** sign (it can be turned off for a level in the editor).

### Gate puzzles
- Up to Level 7 every dome has a **puzzle stretch** of 3 gate-and-crate puzzles (Level 1 has 2), and **no two domes have the same set**, each using a different colour (blue, green, yellow). They use **height as well as distance**: ledges, raised buttons and crates that have to be dropped from above.
- In low-gravity domes (Moon, Atlantis, Rift, Rising) the ledges and gates are taller, so you can't just jump over them.
- **From Level 8 on**, every dome has **one big puzzle of its own** (Level 15 has it after two smaller ones), built upwards as well as along, up to four floors high:
  - **8** three levers that spring back: throw the farthest first. **9** a lift past two floors: the lever half way up, then the crate to the top. **10** one lever opens the gate above and shuts the one below. **11** a timed race up a tower, and another down. **12** a crate is a step first and a weight after. **13** a crate over a chasm on a high ferry. **14** two lifts, one above the other. **15** levers on alternate ends of three decks. **16** a weight on one button, a climb to the other, a race to the gate. **17** two levers, four gates: walk it one way, then the other. **18** a tower of trampolines. **19** a crate tumbles down three shelves, left and right. **20** one long lift, solved from the top floor down. **21** crates pave the holes for the ones behind them. **22** a weight by lift, then the highest lever, the next one, and run.
- **Right after the big puzzle, Levels 8-22 have a gate relay: one crate opens every gate in it.** The crate holds a gate's button down; Scott goes through, throws the lever on the **inside** (the gate now stays open), goes back for the crate and takes it on to the next gate. A lost or smashed crate comes back at the start of the relay, and the gates behind stay open.
  - Its pieces: **plain** (button, gate, lever inside), **row** (one button opens 2 or 3 gates, one lever beyond the last), **high lever** (up two ledges inside), **shelf gate** (the same button also opens a gate up on the ledge, with the lever behind it), **step** (the crate is a step up to the lever first), **swap** (the button opens one gate and shuts the next until the crate is taken off), **closing behind** (the next button shuts the gate behind him; a lever between the two opens it again), **lift** (the crate rides up to a deck whose button opens the gates on both floors). The crate may start **up on a ledge** or on the **wrong side of its button**.
  - **8** plain, high lever. **9** plain, swap. **10** closing behind, plain. **11** ledge start, shelf gate, plain. **12** row of 3, plain. **13** step, closing behind. **14** wrong side, swap, high lever. **15** closing behind, shelf gate. **16** high lever, closing behind. **17** wrong side, lift, row of 2. **18** lift, shelf gate. **19** ledge start, step, swap. **20** step, row of 2, swap. **21** ledge start, shelf gate, step, plain. **22** step, closing behind, shelf gate, swap.
- The kinds of puzzle up to Level 7:
  1. **High lever.** Push the crate under a high ledge, climb on it, double jump up and throw the lever there.
  2. **Drop the crate.** The crate sits on a ledge. Jump up and push it off onto a button on a raised step.
  3. **Timed perch.** Like the high lever, but with a timed button: race down and through before the gate shuts.
  4. **Airlock.** A timed lever opens the first gate and closes the second (an *inverted* gate, open until its switch is on). Push the crate through before the first gate shuts. When the lever springs back, the second gate opens; push the crate on to the button that opens the exit. A small ledge lets you climb back out if you go in without the crate.
  5. **Lift up.** Push the crate onto a lift at the bottom of a well, ride up with it, and push it off at the top onto the button on a high ledge. Push too early or too late and it drops into the well.
  6. **Cascade.** A crate on a top ledge has to come down two drops: top ledge → middle ledge → onto a raised button.
  7. **Ferry.** Push the crate onto a ferry while it's docked, ride it over the pit, and drop the crate into the slot on the far side. The slot holds the button, and the crate then fills it as a bridge.
- In heat domes the puzzle ledges give shade, and in dark domes lamps light the way.
- Puzzle lifts and ferries **wait 3 seconds at each end**, so there's time to get the crate on. Push while the platform is away and the crate falls in the gap (smash it to get it back).

### Quests
- Every dome **except Level 1** has a quest.
- The editor can **add and configure a quest** for each level: its type, its targets, and which natives or items count toward it.
- If the quest is complete when the boss dies, the player gets **bonus points**.
- Some quests also **switch off the level's impediment** (Level 7, Level 12).
- **Quest natives talk once.** A native the quest needs (one to rescue, free or get a signature from) has lines of their own for that moment, not the dome's usual sayings. A sword swing (or a tap) next to them opens their dialog once; after that they say nothing more, and a swing near them is just an attack (handy with monsters about).
- **Natives standing together talk in one go.** Each has one saying of their own people; MORE passes from one to the next down the line, and after the last the button reads OK. Everyone heard loses their bubble and says nothing more, so a swing near them is just an attack.
- **Impediments replace the world's own hazard.** A dome with impediments of its own has no built-in wind or falling bombs on top of them (the Molten Core's fireball rain replaces the volcano's lava bombs, the Mech Keep's robot birds its plasma bombs, the Giant's Kitchen's spatula its peas).

### Level impediments
- Every dome except Level 1 can have **one impediment** that makes it harder.
- In the editor it is a per-level dropdown (none / gusts / darkness / heat / ice / lava / low gravity / reversed controls / air timer / ...) with 1–2 settings each (strength, interval, timer length).

### Player appearance and conditions
- Scott's look can change from level to level: **skin tone, runny nose (cold), helmets** and so on. All of these can be set per level in the editor.
- **Sneeze**: when Scott has a cold, pressing attack has a **20% chance** to make him sneeze. Instead of attacking, he moves **one tile backwards**.

### Lore
- Scott comes from **THE WHISPERING FOREST** dome. His people sent him away, expecting him to die.
- The god people swear by is **Bob** ("O great Bob!", "Bob damn sand!").
- Scott's **sword** is made of an ancient metal. Once it reaches a certain vibration and temperature, it tears holes in space-time, and that is what opens the portals.

### Guardians and mutants
- **Guardians are the bosses.** Every dome has one guardian (listed in the Boss column). Killing it opens the portal.
- **From Level 16 on**, only mutants and the dome's own monster live in a dome.
- **Portals are purple.** Only the one in Level 15 is green: it's the trap that leads to the Mothership. Nothing on screen says where a portal leads, or how many levels there are.
- **Mutants** are other named monsters that the natives talk about: **Malario** (Level 3), the **Big Inflation Monster** (Level 5) and the **Big Rat** (Level 9). They are in-level creatures, **not bosses**.
- Any other monster a native mentions is an in-level creature too. Only the guardian is ever the boss.

### The Faction Against The Void (FAT-V)
- A mysterious group Scott meets in the cutscene after Level 7.
- The Faction knows of **15 worlds** in the Void. The last **7 worlds (Levels 16–22)** are a surprise **even to the Faction**.
- The Faction knows what the metal of Scott's sword **does** (struck to exact resonance, it cuts through space-time), but **not where it came from** or who forged it. Its origin is only revealed in the Quantum Rift (Level 14).

---

## 2. Campaign overview

| # | Dome | Boss | Natives | Natives look like | Quest | Impediment |
|---|---|---|---|---|---|---|
| 1 | THE WHISPERING FOREST | KING THUNDER JELLY | MOSSKIN | humans | none | none |
| 2 | THE CLOUD CANOPY | THE GLOOMWING QUEEN | CANOPY FOLK | bird people | rescue 5 natives | gusts, vanishing clouds |
| 3 | THE SUNKEN DUNGEON | THE CINDER GOLEM | GLOOMWARDS | bat people | rescue the queen | darkness |
| 4 | THE SCORCHING DUNES | THE DUNE THORNBACK | DUNE STRIDERS | lizard people | 8 spice bags | heat |
| 5 | THE FROZEN PEAKS | THE FROST BEHEMOTH | FROSTLINGS | four-armed yetis | 10 crypto coins | ice, worse cold |
| 6 | THE MOLTEN CORE | THE EMBER IMP OVERLORD | EMBERBORN | glowing eyes, devil tails | 8 contracts | fireballs, rising lava |
| 7 | THE SILENT MOON | THE STAR DEVOURER | LUNARI | hovering cyclopes | follow the rabbit, stop the hammer robot | low gravity, earthquakes |
| — | FAT-V (interlude world on the map, not a level) | — | FAT-V | eyes in the dark | — | — |
| 8 | THE HOLO FAE GARDEN | THE HOLO PIXIE QUEEN | GLIMMERFAE | four-armed insect folk | catch the pixie dust puffs the Pixie Queen drops | colour zaps |
| 9 | THE CIRCUIT CRYSTAL CAVES | THE SHARDBACK COLOSSUS | GEMKIN | four arms, third eye | collect the queen's 8 kisses | crystal spikes, slippery crystal floors |
| 10 | TECHNO-ATLANTIS | THE ABYSSAL JET SQUID | TIDEFOLK | fish people | catch 10 garbage pieces | underwater, air bubbles |
| 11 | NEON SPELL CITY | THE NEON WYRM | GLOWRUNNERS | cyborgs | kill no natives' creatures | hallucinations |
| 12 | THE CLOCKWORK SKY CITADEL | THE CLOCKWORK MOUSE KING | COGWRIGHTS | mechanical arms | stop the wind machine | wind blasts in both directions, metal grit storm |
| 13 | THE MECH DRAGON KEEP | THE DRAKELING WARLORD | IRONWARDENS | four-armed robots | gather 10 robot parts | thieving robot birds |
| 14 | THE QUANTUM RIFT | THE VOID KNIGHT | VOIDWALKERS | third eye, tentacle legs | free trapped natives | glitching platforms, time skips |
| 15 | THE STARWIZARD STATION | THE COSMIC ARCHMAGE | ORBITERS | big-headed aliens | gather 10 videos | air timer, camera spotlights |
| — | THE LAB (interlude world on the map, not a level) | — | GREYLINGS | only green eyes in the dark | — | — |
| 16 | THE ALIEN MOTHERSHIP | THE HIVE QUEEN | none (option only: GREYLINGS, big-eyed little greys) | none: survive | tractor beams, probe drones |
| 17 | THE SILENT FILM | THE PIE BANDIT KING | none (option only: SHADEFOLK, monochrome dapper silhouettes) | none: survive | B&W, no sound, flicker, jerky frames |
| 18 | THE RAINBOW OF WEBS | THE PRISM WIDOW | none (option only: PRISMLINGS, shimmering spider-silk sprites) | none: survive | color-coded sticky webs |
| 19 | THE GIANT'S KITCHEN | THE GREAT HOT PEPPER | none (option only: CRUMBLINGS, tiny biscuit folk) | none: survive | sweeping spatula, hot stovetop tiles |
| 20 | THE WORLD THAT FALLS UP | THE GRAVITY THIEF | none (option only: FLOODWATCHERS, upside-down umbrella folk) | none: survive | gravity flips |
| 21 | THE CANDY KINGDOM | THE GIANT TEDDY | none (option only: SUGARKIN, peppermint-striped villagers) | none: survive | sticky caramel floors, melting platforms |
| 22 | THE OCTOPUS ROCK CONCERT | THE TENTACLE KING OF ROCK | none (option only: ROCKLINGS, headbanging sea urchins) | none: survive | beat-synced platforms, bass-drop knockback |

---

## 3. Levels

### Level 1: THE WHISPERING FOREST

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| KING THUNDER JELLY | MOSSKIN (humans) | none (tutorial dome) | none |

**Start text** *(already in the game: `storyStart` in [campaignLevels.js](src/campaign/campaignLevels.js))*
> I have no memories of my real home.
>
> I like to think we used to live on real planets, spinning peacefully around real suns in real solar systems—but honestly, I'm guessing. All I know for sure is what we are now: museum clippings. Random samples of dead biospheres, scooped up and glued onto the fabric of The Void like someone's cosmic craft project.
>
> I hear how insane that sounds. Believe me, if there were a more dignified way to say *"we live inside a snow globe floating in nothingness,"* I'd use it.
>
> My people—yes, *my* people, though there aren't many of us left—call ourselves a tribe. We live on a torn scrap of Earth, sealed inside what we call a world dome. Half sanctuary, half prison. My grandmother used to tell me bedtime stories about the old Earth: endless blue skies, towering green forests, and *"sparkling oceans."* I still don't know what an ocean is, let alone why it would sparkle, but the way her voice broke when she said it made me miss it anyway.
>
> At first, there were only three domes hanging in the dark. Every two years or so, a new one would just... appear overnight, stitched into the black like a fresh patch on an old coat. By the time we hit seven, whatever was sewing the universe back together apparently got bored and stopped.
>
> We've never made voluntary contact with the other domes. There are no roads out there—just The Void. Every now and then, though, the fabric hiccups, and a stranger from another dome drops straight into ours for a few hours, or a couple of days, looking just as confused as we are. Before they blink back out, we trade rumors. Over the years, from those accidental guests, I pieced together something priceless: a map of The Void and all seven surviving worlds.
>
> Oh—did I mention I'm the warrior of my tribe?
>
> Yes. *The* warrior. Singular. Which comes with an absurd amount of responsibility, namely providing food and protection for everyone I love. Lately, I've been failing at both, and the tribe has been getting restless. Rations have been shrinking year after year until we hit rock bottom. Right now, our entire culinary civilization consists of red jello. We don't even know what flavor "red" is supposed to be. We just eat it and try not to cry.
>
> Did I also forget to mention that every dome has a Guardian? A towering, merciless entity that rules its little pocket of reality with an iron fist and zero sense of humor?
>
> Well, today is the day. Someone has to step outside the safety zone, march up to an unstoppable cosmic warden, and politely ask if he has anything in the pantry besides gelatin.
>
> To be clear, I did *not* volunteer for this noble quest. I was giving a very inspiring speech about caution and strategy when the rest of the tribe pushed me out the gate and bolted it from the inside.

**Arrival line**
> **Scott:** *(turning back toward the shut gate)* Great speech, Scott. Really moved the crowd. Right up until they locked the bolt.

**Events**
- **Scott walks left at the start of the level** (into the left edge):
  > **Scott:** Locked tight. Couldn't even slide a goodbye jello under the door?
- **King Thunder Jelly is defeated, and the portal opens:**
  > **Scott:** Well, the giant lightning jelly didn't drop groceries... just a screaming hole torn through reality. Better than red gelatin, I guess.
- **Scott enters the portal.** Wait a moment before anything else. During the pause a speech bubble comes **from the portal**:
  > **Scott** *(echoing)*: Hey—is this thing one-way?! Echo... echo... uh oh—

**End text**
> It felt like being grabbed by both ankles and stretched like a blade of grass between two giant fists. Somewhere in the dark, every bone in my spine filed a formal complaint. I would have called it "spaghettified," except I still don't know what spaghetti is, and judging by how my knees feel, I never want to meet one.

**Then:** the world map appears with Level 2 selected.

---

### Level 2: THE CLOUD CANOPY

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GLOOMWING QUEEN | CANOPY FOLK (wings, bird legs) | rescue 5 trapped natives | gusts, vanishing clouds |

**Start text**
> I hit the ground face-first. No welcome mat, no soft landing—just sky, gale-force wind, and gravity doing its absolute worst. Freezing air whipped my cheeks, thunder rattled my molars, and the entire atmosphere smelled aggressively of wet feathers.

**Arrival line**
> **Scott:** Am I dead? Is this the afterlife? Because if paradise smells like a wet crow, I'd like to file a complaint. Also—who are those schmucks?
> **Scott** *(squinting past them)*: Ooh, they have a nicer background than ours! Ours is just painted trees. You can still see the brush strokes.

**Natives say**
- "Never seen anything walk up here without wings. How do you even stay on the clouds? Pure stubbornness?"
- "Look at you—terribly bald! Where are your pinfeathers? Did you lose a fight with a molting season?"
- "Care for a fresh earthworm? Still kicking! Wait—why is your face turning green?"
- "Five of our flock got blown into the storm! Their feathers are soaked—help us bring them home!"
- "Don't trust the puffy ledges too long. They look solid right up until they remember they're mist."

**Quest: Rescue the lost**
- **Goal:** rescue **5 trapped natives**.
- **Editor:** mark which natives on the map count toward the quest.
- **When reached**, each lost native says their own lines (once):
  1. "You came for me? Without wings? My feathers are so soaked I couldn't even flap. Thank you!" / "Point me at the roost and I'll hop the whole way. Hop! Me! How embarrassing."
  2. "I've been clinging to this cloud since the last gust. It keeps going see-through under my feet!" / "Saved by a bald one. Nobody at the roost will believe it. Can I say you had a few feathers?"
  3. "Is the storm still out there? Then I'm staying right behind you. Lead the way, featherless hero!" / "My mother is going to preen me until I squeak. Worth it."
  4. "I thought I'd be up here until I molted. Thank you, thank you, thank you!" / "Tell the flock I'm coming. And tell them I wasn't crying. It's just rain."
  5. "Oh! A face that isn't a thundercloud! Is it safe to come out now?" / "Go on, I'll find my own way home. I know these clouds. Mostly."
- **Done:** every marked native has been reached or freed. Bonus points after the boss.

**Events**
- **All 5 trapped natives rescued:**
  > **Scott:** That's five! Try not to fly into a hurricane on the way home, guys!

**Impediment: gusts and soft clouds**
- Every few seconds a gust pushes Scott sideways.
- Some cloud platforms sag and vanish **1–2 s** after Scott lands on them, and come back after a while.

**End text**
> Hold on. That wasn't just surviving—I actually crossed into another dome. Nobody in my tribe has ever done that on purpose. Wait till the guys hear about this!
>
> ...Actually, no. To dust with those guys. They bolted the gate behind me and probably split my jello ration before my footprints cooled.
>
> Still... standing at the rim of that second portal, something frozen inside my chest cracked open. Could this dizzy, terrifying warmth be... hope?

---

### Level 3: THE SUNKEN DUNGEON

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE CINDER GOLEM | GLOOMWARDS (bat people) | rescue the queen | darkness |

**Start text**
> *Swish-swash. Swish-swash.* Water drips somewhere in the black, slow as a nervous heartbeat. The air is thick, warm, and deeply damp—like breathing inside someone else's boot. Far down the tunnel, a faint yellowish brazier flickers against wet stone. Naturally, instead of turning around like anyone with survival instincts, I walk straight toward it.

**Arrival line**
> **Scott:** Ugh! Smells like wet rocks, bat guano, and... someone's very old grandfather!

**Natives say**
- "Gob save the Queen! Long live the fuzzy regime!"
- "Lower your voice, two-legs! Everything down here echoes, and our ears are bigger than your head!"
- "Our velvety, magnificent Queen was kidnapped! Do you know how awkward a bat colony gets without dramatic leadership?!"
- "The brute holding her calls himself Malario. Laugh at the name if you want—he still bites like a bear trap."
- "Hug the glowing braziers if you like your kneecaps. The floor ends wherever the darkness starts."

**Quest: Save the queen**
- **Goal:** find and free **one native, the Gloomward Queen**.
- **Editor:** place the queen (a single quest native). She is **hidden high up in the dark**, on a ledge of her own above the last lift before the arena, away from the braziers.
- **When reached**, the queen says (once): "Free at last! That brute Malario kept me up here in the dark without a single bat to fan me." / "You have the thanks of the whole colony, two-legs. Now do keep your voice down on the way out."
- **Done:** the queen is freed. Bonus points after the boss.
- **Malario** is a **mutant** that holds the queen. He is an in-level creature, not the boss (the boss is THE CINDER GOLEM).

**Events**
- **Queen is freed:**
  > **Gloomward Queen:** *"My hero! Try not to step on my cape—or the bats!"*
  > **Scott:** *"Sure thing, Your Fuzziness. Always happy to rescue royalty in the dark."*

**Impediment: darkness**
- The screen is dark except for a **circle of light around Scott** and the **glowing braziers** (the dungeon's own, placed in the editor with the Lamp tool).
- Bats swoop at Scott out of the dark.

**End text**
> Two domes down, four left on my map. Assuming the remaining four aren't just progressively worse basements. I pulled out my charcoal stub and inked their real names into the margins—if I'm going to die in The Void, at least my cartography will be museum-grade.

---

### Level 4: THE SCORCHING DUNES

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE DUNE THORNBACK | DUNE STRIDERS (lizard people with tails) | find 8 spice bags | heat |

**Start text**
> My mouth tastes like a gravel pit. I am sweating from parts of my body I didn't realize had plumbing. And it isn't even dirt—it's sand. Fine, unforgiving sand. Sand in my boots, sand behind my ears, sand in places no hero's outfit should ever grant entry to. Every gust of wind feels like an angry oven door swinging straight into my face.

**Arrival line**
> **Scott:** *Pfft-ptuh! Ptuuh!* Bob-damn sand! Why is the *air* crunchy?!

**Natives say**
- "Greetings, smooth-skin. You're about four minutes from becoming dried jerky."
- "Welcome to Abbabis! Advice from a local: stop breathing through your teeth."
- "Our caravans got scattered by the wind! Bring back 8 spice bags before the dunes swallow them!"
- "Without spice, food is just... red. Sad, flavorless red. You couldn't possibly imagine how bleak that is." *(Scott blinks slowly.)*
- "Keep those boots moving! Stand still on soft sand and it'll eat you ankles-first."

**Quest: The lost spice**
- **Goal:** collect **8 spice bags** spread around the level.
- **Editor:** place the spice bags.
- **Done:** 8/8 collected. Bonus points after the boss.

**Impediment: heatstroke**
- A **heat meter** fills while Scott stands in the sun and drains in the shade. When it's full, Scott moves slower.
- **Only some ledges give shade** (ticked "shade" in the editor). Each one has a **striped awning** and a **patch of shadow** down to the floor, so it's plain where the cool spots are.
- **The heat stays on in the boss fight** (ticked "stays on in the boss fight" in the editor). Two of the arena's ledges, one at each end, give shade.
- (The sinking-sand impediment and the desert's own sandstorm wind were dropped: heat alone is enough. The dome still has its quicksand traps.)

**Player look:** optionally darken Scott's skin tone at the end of the level ("I got a good tan").

**End text**
> If I never swallow another grain of sand as long as I live, it'll still be too soon. On the bright side, I outran quicksand, chopped down a giant thorny desert monster, and—catching my reflection in the portal—honestly? I got a really good tan.

---

### Level 5: THE FROZEN PEAKS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE FROST BEHEMOTH | FROSTLINGS (four-armed yetis) | collect 10 crypto coins | ice, worse cold |

**Start text**
> Straight out of the frying pan and into a bucket of ice water. My teeth are rattling so hard I'm genuinely worried I'll chip my own chin. The whole dome is buried under blinding white powder. White sand? Freezing, soggy, miserable white sand! Who is building these places?!

**Arrival line** *(stuffy nose)*
> **Scott:** *Achoooo! Snff—* Superb. Just superb. I hab a cold.

**Player look:** **runny nose** on, **sneeze** active.

**Natives say**
- "Whoa, furless! Your face is dripping! Want us to pack a snowball in there?"
- "Only two arms? How do you carry groceries, swing a sword, *and* refresh the market charts?!"
- "Our entire retirement fund—10 shiny digital coins—exploded across the mountain when the Big Inflation Monster arrived!"
- "Yesterday we were rich, today our savings are sitting on an icicle. Classic dip."
- "Careful on the blue ice! Once you start sliding, your dignity stops way before you do."

**Quest: Recover the crypto**
- **Goal:** collect the **coin symbols** (Bitcoin-like) spread across the map.
- **Editor:** place the coins. **10 coins** are placed, and all 10 are needed.
- **Done:** 10/10 coins collected. Bonus points after the boss.
- The **Big Inflation Monster** is a **mutant**, an in-level creature, not the boss (the boss is THE FROST BEHEMOTH).

**Impediment: ice and the cold**
- **Ice tiles** are slippery, so Scott keeps sliding after you let go.
- The cold raises the **sneeze chance from 20% to 40%** in this dome. He never sneezes **twice in a row**: the swing after a sneeze is always a real attack.

**End text**
> My nose is raw, my toes feel like frozen carrots, and I just risked frostbite and sneeze-induced cliff diving to rescue coins you can't hold, can't bite, and can't trade for jello—for a bunch of four-armed furballs. Somehow I feel deeply, inexplicably dirty after all that, and I don't even know why.

---

### Level 6: THE MOLTEN CORE

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE EMBER IMP OVERLORD | EMBERBORN (glowing eyes, devil tails) | get 8 contracts signed | fireballs, rising lava |

**Start text**
> Good news: my nose finally thawed out. Bad news: the air smells like a million rotten eggs on fire, and the basement appears to be made of angry soup.

**Arrival line** *(nervously)*
> **Scott:** Cool, cool, cool. Everything is totally fine. Just a cozy, apocalyptic lava pit. Let me go chat with those nice devils holding clipboards.

**Natives say**
- "Welcome to the Core! Sign here on the dotted line—don't read the small print, it's mostly fire clauses!"
- "Our volcano, Glob, is furious because we missed our Tuesday sales target. See those falling rocks? That's middle management."
- "Please! Get 8 of our folks to sign their life insurance policies! Nobody signs unless lava is literally licking their shoes!"
- "Mind the soot! Sign here, initial twice, and jump before the magma reaches your kneecaps!"
- "Tell Blob we're hitting Q4 numbers! Wait—did we name him Glob or Blob? Whatever, *duck!*"

**Quest: The quota**
- **Goal:** get **8 natives** to sign life insurance contracts.
- **Editor:** choose **which natives will sign**. Only those natives can sign. Put them in danger (near lava or fireballs) so that it makes sense for them to sign.
- **Each signer agrees in their own way** (said once, as they sign; after that they say nothing more):
  - "Life insurance? With THIS volcano? ...Give me that pen before I change my mind!"
  - "I'll sign with my tail. Hands are for holding on to things that are on fire."
  - "No pen? No problem. *sizzle* There, I branded my initials into it. Legally binding."
  - "Does it cover falling boulders? And falling middle managers? ...Both? SOLD!"
  - "Fine, but I'm reading the small print. 'Not valid in volcanoes.' ...Ha! Good one. Signing."
  - "My grandma signed one of these and now she's a very well-insured pile of ash. Family tradition!"
  - "I'm only signing so you'll stop following me. Here. X marks the spot. Now shoo."
  - "Last one before the big guy? Put me down for the deluxe plan. With the extra fireproof clause. Twice."
- **Done:** 8 contracts signed. Bonus points after the boss.

**Impediment: fireball rain and rising lava**
- Glob is angry, so **fireballs** fall at random. Each one casts a **shadow** on the ground a moment before it lands.
- In sections marked in the editor, **lava rises slowly**, so Scott has to keep climbing.

**End text**
> The horned guys sprinted off waving their signed policies at the sky, yelling about deductibles and grace periods. Blob—or Glob—didn't even acknowledge them, just kept chucking flaming boulders like a toddler with an anger issue. Still, if their furious sky-furnace ever chills out, I hope they invite me back for a barbecue. Somewhere with chairs.

**Note:** the volcano is called both **Glob** and **Blob**. The two names are used interchangeably.

---

### Level 7: THE SILENT MOON

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE STAR DEVOURER | LUNARI (hovering cyclopes) | follow the white rabbit, stop the hammer robot | low gravity, earthquakes |

**Start text**
> The second I stepped out of the portal, my ears popped and my boots barely agreed to stay on the ground. Grey dust everywhere, and a ceiling painted solid black, as if whoever decorated this dome ran out of blue. One careless step and I'm drifting off like a sneeze in slow motion. The good news is that I can breathe just fine. The bad news is that I look ridiculous doing everything else.

**Player look:** Scott's usual look, **no helmet**.

**Arrival line**
> **Scott** *(squinting at the sky)*: Hello? Can anyone hear me? Great, even my voice sounds like it's floating away.

**Natives say**
- "Whoa! A double-cyclops! Two eyes right next to each other! Is it painful?"
- "Follow the white rabbit, two-eyes. Don't ask why a moon has a rabbit—it's the only creature here with keys to the sky garden."
- "Our digging robot went haywire! It pounds the ground with its giant hammer and the whole moon shakes!"
- "Jump gently, visitor. Up here, gravity is more of a vague rumor."

**Quest: Down the rabbit hole... up**
- **Goal:** follow the **white rabbit**. He leads Scott to a **garden up in the sky**, where Scott **strikes the hammer robot** with his sword.
- **Editor:** set the rabbit's path and place the robot.
- **Done:** the robot is stopped. **The earthquakes stop**, and bonus points after the boss.

**Events**
- **Hammer robot stopped:**
  > **Scott:** One giant off-switch, flipped! Good job, weird space-bunny.

**Impediment: low gravity and earthquakes**
- Jumps are **higher and floatier**, and harder to control.
- A giant **hammer robot** pounds the ground about every 12 seconds. A rumble warns first, then the whole world shakes.
- Each blow **knocks Scott back** a step, on the ground, on ledges or in mid-air (no damage). On his feet he also **staggers**, and he is never thrown from his feet into a pit.

**End text**
> Seven domes. That's the edge of my map—every scrap of world my tribe even dreamed existed.
>
> Staring into this seventh portal feels heavier than the others. What if there's nothing on the other side? What if The Void just spits me into the cold dark forever? I'm not ready to freeze into a floating statue. I have so much left to live for. I've never even tasted an apple... and I've never kissed a girl.
>
> Well. No one back home is coming to check on me. Here goes nothing.

---

### Interlude world: FAT-V (The Faction Against The Void)

**Not a level.** In the main story this is a world of its own, not a dome and not a level: it has no number, and the count stays at 22 domes. On the map of the void it appears once the Silent Moon (dome 7) is free, as a small dark orb with an 👁 floating in the void between dome 7 and dome 8, with the path leading to it. Until it has been visited, only domes 1 to 7 are on the map; after it, the next ring of domes rises out of the void, from dome 8. Choosing it shows a title card (**INTERLUDE · THE FACTION**, "Somewhere in the dark between the domes"), then the scene below plays and the map comes back with dome 8 open. Once visited, it can be watched again from the map. (Set in the level editor on the Silent Moon level: the interlude title, subtitle and scene lines.)

**Setting**
- Everything is **black**. Many pairs of **eyes** glow in the dark, in different colors and shapes: tiny far-off dots, slits and squares, and a few big round eyes with pupils that look about. The red scanning beam comes from one of the big pairs.
- **Music:** dramatic but subtle: a low, slowly breathing drone, faint minor chords swelling in and out (Am, F, Dm, E), a distant deep boom now and then and a thin high shimmer.
- Seen from afar: Scott and the lamp are small in the middle of the dark. When he raises the sword he holds it up in both hands.
- Scott stands in the middle under a **yellow light** hanging from somewhere above. He **can't move**.
- The faction members question him.

**Script**
> **Scary glowing eyes** *(deep, metallic voice echoing from all sides)*: Identify yourself, anomaly. How did you breach this chamber?
>
> **Scott** *(teeth chattering)*: I—I'm Scott! From THE WHISPERING FOREST dome! I swear I didn't break anything—I opened a portal by accident and walked in!
>
> **Scary glowing eyes:** A portal. *You* opened a portal? How fascinating. By what arcane mechanism did a forest dweller tear open the Void?
>
> **Scott** *(shrinking slightly)*: Nothing arcane, sir. Mostly I just hit giant lightning jellies, moth queens, or thorny beetles with my sword until they explode, and a glowing door shows up.
>
> **Scary glowing eyes** *(leaning closer; a dozen pairs of glowing eyes blink at once)*: Hold on. *Mostly*? You have opened portals... *plural*?
>
> **Scott** *(a tiny bit prouder)*: Six, actually! Seven if you count the moon one. I've been hopping from dome to dome looking for real food. Back home we only had red jello, and nobody even knows what flavor "red" is, so—
>
> **Scary glowing eyes:** Spare us the culinary tragedy. Raise your blade. Let us examine it.
>
> **Scott:** Uh... sure?

**[Scott raises his sword and holds it aloft for 20 agonizing seconds. A thin beam of red light slowly scans him from boots to blade tip and back down again. Around second 12, Scott's arm trembles, he switches hands, notices the eyes staring, and awkwardly switches back.]**

> **Scary glowing eyes** *(hushed, reverent)*: Remarkable. This is no ordinary iron. Where it was mined, and who forged it, not even we can say. But we know what it does. When struck hard enough to reach exact resonance—the critical vibration and heat—it slices straight through space-time.
>
> **Scott:** Oh. Well, I *have* been whacking pretty much everything in sight with it.
>
> **Scary glowing eyes:** ...Yes. That would achieve the resonance.
>
> **Scott** *(blinking)*: Wait a second. Are you telling me I didn't have to fight lightning jellies, fire demons, or a star-eating moon monster? I could've stood in my backyard and beaten a boulder with this sword for twenty minutes?!
>
> **Scary glowing eyes** *(clearing a metallic throat)*: In theory, yes, though it is a *delicate* metallurgical procedure and we officially discourage rock-whacking. More importantly, mortal: we require your blade. Continue your pilgrimage. Carve a road linking every world in this Void.
>
> **Scott:** Oh! Great news then—I'm already done! All seven domes, linked up. You're welcome. Can I go home now?
>
> **Scary glowing eyes** *(every pair of eyes narrows; a chorus of metallic laughter shakes the dark)*: Seven?! *Haaaa-ha-ha-ha!* Seven is a bathtub, little warrior! There are **fifteen** worlds in this Void!
>
> **Scott** *(voice cracking an octave)*: *FIFTEEN?!* Oh, great Bob! I didn't even bring clean socks!
>
> **Scary glowing eyes:** Go forth, Scott of the Forest! Forge the path that unites us all!
>
> **Scott:** Wait—who even *are* you people?! Why do you have meetings in the dark?!
>
> **Scary glowing eyes** *(fading away)*: You don't know? We are **the Faction Against The Void**... the *FAT-V*...

**[A deafening swoosh rips the yellow spotlight away. Cut straight to the Level 8 start text.]**

**Note:** the Faction only knows of **15 worlds**. The campaign has **22**, and the last 7 (Levels 16–22) will be a surprise even to the Faction.

---

### Level 8: THE HOLO FAE GARDEN

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE HOLO PIXIE QUEEN | GLIMMERFAE (four-armed insect folk with wings) | catch the Pixie Queen's dust | colour zaps |

**Start text**
> Fifteen worlds. Fifteen! That's it, I resign. I don't want to be a chosen warrior anymore. I want my miserable dome, my lumpy cot, and my sad little bowl of red jello—
>
> Hold on. Are those... lanterns floating all by themselves? Everything here glows neon pink and electric lime, the flowers hum like a lullaby, and the mushrooms are taller than my whole dome. This garden is enchanted! Fine. I'll resign tomorrow.

**Arrival line**
> **Scott:** Whoa! Shimmering wings, four arms, great big eyes... Hello there! Did I just walk into a fairy tale?

**Natives say**
- "Welcome to the Enchanted Garden! Every petal here glows with old magic."
- "Life is pure magic here, darling, except... our greedy Queen has hoarded every last speck of pixie dust!"
- "She flutters by way up high to show off her hoard! Catch the pixie dust puffs she drops before they burst on the ground!"
- "Watch out for her wand! One zap and the whole garden goes technicolor—try not to stare!"

**Quest: Catch the Queen's pixie dust puffs**
- **Look:** the Pixie Queen is **royalty**: a gold crown with jewels, a purple gown with an ermine collar and a gold hem, and butterfly wings that beat as she flies.
- **Goal:** every so often she **flies in from off the screen**, hovers **high above** Scott, **lets a white, round, fluffy puff of pixie dust fall** and flies off the screen again. Scott has to **catch it in the air**: one that touches the ground **bursts** and is lost. **10 puffs** are needed. She stays away about 13 seconds between visits (set in the editor), and **does not come while Scott stays on one spot**.
- **Events:** every few visits she **zaps Scott with her wand**. The level's colors turn **very vivid** for a few seconds, then go back to normal. His controls are **not** changed.
- **End:** she stops coming once the quest is done, or as Scott nears the boss arena.
- **Done:** 10 pixie dust puffs caught. Bonus points after the boss.

**End text**
> The Queen's hoard is wide open and the whole garden is glowing brighter than ever. Enchanted places are lovely—right up until someone starts hogging all the magic.

---

### Level 9: THE CIRCUIT CRYSTAL CAVES

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE SHARDBACK COLOSSUS | GEMKIN (four arms, third eye) | collect all the queen's kisses | crystal spikes, slippery crystal floors |

**Start text**
> A high, glassy note rings through the cavern, humming straight inside my ribcage like a tuning fork. It's strangely soothing—right up until I lean against a wall and slice my sleeve wide open. Apparently, the architecture here is made of razor blades.

**Arrival line**
> **Scott:** Note to self: everything in this cave is either singing at me or trying to stab me.

**Natives say**
- "Gasp! Look at this poor maimed creature—only *two* arms and *two* eyes! Who did this to you?!"
- "Our home was once called The Mine. We serve the Crystal Queen—four arms, three luminous eyes, utterly breathtaking."
- "A colossal Big Rat dragged our Queen into the depths! Our zappers bounced right off its fur!"
- "She left eight red kiss marks up on the ledges. Collect every last one: without them she won't come out!"
- "Mind the polished floors! The crystal is slicker than a fresh-cut gem—once you start gliding, you don't stop!"

**Quest: Collect the Queen's kisses**
- **Goal:** collect **all 8** of the red lip-shaped **kisses** she left on high ledges, then find her. She can't be saved with even one missing (unlike the queen in Level 3, who only has to be reached).
- **Every kiss** turns the screen pinker, and more big hearts float up over it.
- **Reached too early**, she says: "You came! But my heart is still scattered all over the caves, and I can't leave without it." / "(how many) of my kisses still missing! Bring me every one, and I shall give you a real one."
- **With all of them**, she says: "My champion! You carried all my kisses, all the way down here." / "That dreadful Big Rat dragged me into this hole. Two arms, two eyes... and still you found me!"
- **Done:** she gives Scott **one real kiss** (a "mwah!" is heard), and he falls in love. No kiss marks on his face. Bonus points after the boss.
- The **Big Rat** is a **mutant** that carried the queen away. It is an in-level creature, not the boss (the boss is THE SHARDBACK COLOSSUS).

**Events**
- **Scott reaches the Crystal Queen:**
  > **Crystal Queen:** *"You found every last one, my fearless two-armed champion! Come here. Mwah!"*
  > **Scott** *(dreamy)*: *"Oh. Oh no. I think I'm in love."*

**Impediment: sharp crystals and slippery floors**
- **Crystal spikes** cost a heart when touched.
- The polished crystal floors are **slippery**: Scott glides like on ice. (Not platforms shattering on a beat: the crumbling ledges already do that.)

**End text**
> Well... I have been kissed now. Once. By a four-armed, three-eyed crystal monarch who smelled faintly of quartz dust and royal perfume. And I think I'm in love. My knees have stopped working, and for once it isn't the slippery floor. Not quite how I pictured my first romance back on the Moon—plus somehow I smell like the inside of a hedgehog. I badly need a bath.

---

### Level 10: TECHNO-ATLANTIS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE ABYSSAL JET SQUID | TIDEFOLK (fish people) | catch 10 falling garbage pieces | underwater, air bubbles |

**Start text**
> *Bloob...* No air—freezing water rushing straight up my nose—*bloo-bloo—*

**Player look:** Scott starts the level with a **bubble bowl** on his head that lets him breathe.

**Arrival line**
> **Scott** *(gasping inside his glass bowl)*: Oh, thank Bob, oxygen! Wait—why does my breath taste like salty mackerel?!

**Natives say**
- "You materialized flailing like a panicked sea-cucumber, so we slapped an emergency bubble-face apparatus over your head. Don't mention it."
- "No gills, no scales... honestly, how do land-dwellers survive a light drizzle?"
- "That bowl only holds so much! Catch the big air bubbles, or you'll be breathing ocean!"
- "Trash is raining from the upper currents! Catch 10 pieces before they hit our streets!"

**Quest: Catch the garbage**
- **Goal:** **10 pieces** of garbage fall from the sky, **spread evenly over the whole level** (each one falls as Scott reaches its stretch). Catch **all 10**: a missed one falls again a little later.
- The garbage is **all sorts**: bin bags, soda cans, bottles, fishbones, old boots, tires, plastic bags, banana peels, cups.
- Garbage that hits the ground **just disappears**.
- **Done:** 10 or more caught. Bonus points after the boss.

**Impediment: underwater physics and limited air**
- Slower movement, and floaty, swimming jumps.
- The **air meter** holds 20 seconds. Big **air bubbles** rise from the floor near Scott; each one caught gives back 10 seconds.
- Out of air, he loses a heart, then another every 8 seconds until he catches a bubble.

**End text**
> Good news: I finally got that bath. Bad news: it lasted half an hour inside a stuffy fishbowl while I caught soggy tin cans and fought a jet-propelled squid. I feel sparkling clean and deeply polluted at the same time. Next dome, please: normal air, solid ground, mild weather. I'm begging.

---

### Level 11: NEON SPELL CITY

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE NEON WYRM | GLOWRUNNERS (cyborgs) | pacifist run | hallucinations |

**Start text**
> Before I can even find my footing, somebody in a chrome trench coat drops a glowing, heart-shaped pill into my hand. I haven't eaten real food since the red jello, so I swallow it without thinking. Immediately, the alleyways detonate into electric neon. If I just died and went to Bob's nightclub in the sky, at least the beat goes hard. Sounds like two robotic frogs arguing about philosophy.

**Arrival line**
> **Scott:** Whoa. Are those skyscrapers... breathing? And why did that lamppost just wink at me?!

**Natives say**
- "Easy, analog traveler! Do *not* hurt our precious glitch cats—they keep the city's frequency aligned."
- "We're a peace-loving cyber-commune. Make love, not war, friend. Well—except that giant neon wyrm at the end of the avenue, wreck *that* guy."
- "Heads up: half these platforms aren't actually solid. They're just your optic nerve improvising."
- "Whoa, your pupils are bigger than hubcaps. Just breathe through the wobble!"

**Quest: Make love, not war**
- **Goal:** don't kill any of the **glitch cats**, the neon alley cats that roam this dome (the boss doesn't count).
- **Done:** zero glitch cats killed when the boss dies. Bonus points.

**Impediment: pill hallucinations**
- The screen **wobbles**. The colors are the real ones about half the time, then **drift slowly** away and back (every 24 seconds).
- Some platforms are **fake**, and Scott falls through them.

**End text**
> My mouth tastes like copper pennies, my eyeballs feel sunburned, and I just tiptoed past forty holographic alley cats while half the floor didn't exist. Lesson learned: never accept mystery snacks in a cyber-alley. Probably.

**Note:** the "lovely cats" are the **glitch cats**, the dome's creatures, not the natives. The Glowrunners are cyborgs.

---

### Level 12: THE CLOCKWORK SKY CITADEL

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE CLOCKWORK MOUSE KING | COGWRIGHTS (humans with mechanical arms) | stop the wind machine | wind blasts in both directions, metal grit storm |

**Start text**
> Hang on—did the portal glitch and throw me back to the desert? Roaring gales? Sharp grit stinging my cheeks? Whoever's running these domes must be recycling themes. Wait... no. That isn't sand bouncing off my forehead. It's tiny, razor-sharp shavings of brass and iron. Somehow, that's *much* worse.

**Arrival line**
> **Scott:** Ow! Ow! Metal filings in the pants should be illegal!

**Natives say**
- "Lean into the wind, flesh-arm! The Great Wind Engine is jammed at max RPM!"
- "This metal grit carves right through our brass plating—and don't ask what it does to eyeballs!"
- "Everything tastes like licking an old spoon! Shut off the giant fan up ahead before we're all ground into confetti!"
- "Whoa—is that a *wooden* hilt on your sword? Keep it away from the gears!"

**Quest: Stop the wind**
- **Goal:** switch off the **wind machine**, placed about **two thirds of the way** to the boss.
- **Done:** the wind stops in the whole dome. **The impediment ends**, and bonus points after the boss.

**Events**
- **Wind machine switched off:**
  > **Scott** *(wiping his goggles)*: Silence! Sweet, non-metallic silence!

**Impediment: wind in both directions and metal grit storm**
- The wind comes in **blasts** (about 4–5 seconds of hard wind, then a few seconds of just a breeze) and **turns round after every blast**: first against Scott, then with him, and so on. It slows him when he walks against it, hurries him along when he walks with it, and carries him in the air.
- **Blowing metal grit** hides parts of the screen.

**End text**
> My eyelids feel sandblasted, my boots clank when I walk, and I'm pretty sure I just dueled a giant clockwork mouse wearing a crown of sprockets. Time to leave before I rust.

**Note:** the wind machine is a **giant clockwork fan** inside the citadel, and it blows **metal grit**, not sand.

---

### Level 13: THE MECH DRAGON KEEP

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE DRAKELING WARLORD | IRONWARDENS (four-armed robots) | gather robot parts | thieving robot birds |

**Start text**
> Red warning strobes blink across towering steel battlements. Every breath tastes like hot motor oil and scorched copper. I cough hard enough to rattle my ribs.

**Arrival line**
> **Scott:** *(coughing)* Beep. Boop. Just blending in with the locals. Please don't weld me.

**Natives say**
- "SCAN COMPLETE: SQUISHY ORGANIC DETECTED. THREAT LEVEL: MILDLY CONFUSED. PROCEED."
- "WE BUILT AUTOMATED ROBO-BIRDS TO PATROL THE KEEP. UNFORTUNATELY, SOMEONE DOWNLOADED MAGPIE.EXE INTO THEIR BRAINS."
- "NOW THE BIRDS SWOOP DOWN AND MUG US FOR SPARE PARTS. RECOVER 10 COMPONENTS, PLEASE."
- "IF A BIRD SNATCHES SOMETHING FROM YOUR POCKETS, SMACK IT BEFORE IT FLIES OFF SCREEN! DO NOT LET IT ESCAPE WITH OUR KNEECAPS!"

**Quest: Spare parts**
- **Goal:** collect the **parts of a broken robot** scattered around the level. Each part looks like a real robot piece (gear, head, arm, battery, spring, nut, leg, chip), drawn bigger with a **glowing outline** so it stands out.
- **Editor:** place the parts. **10 robot parts** are placed, and all 10 are needed.
- **Done:** 10/10 parts collected. Bonus points after the boss.

**Impediment: thieving robot birds**
- Robot birds **dive and steal** a collected item (a coin or a robot part). Each bird **swoops twice in big arcs**, from one side and then back from the other: jump or change pace to dodge it. If it catches nothing, it **disappears** after the second swoop.
- The bird flies off with the item **dangling from its claws**. Hit it before it's off screen and it **drops the item**, which falls to the floor for Scott to pick up again (one that falls into a pit is lost).

**End text**
> One more hour in that steel fortress and I'd have started apologizing in binary and oiling my elbows. Also, I have developed a deep, permanent hatred of mechanical pigeons.

---

### Level 14: THE QUANTUM RIFT

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE VOID KNIGHT | VOIDWALKERS (third eye, glowing eyes, tentacle legs) | free the trapped natives | glitching platforms, time skips |

**Start text**
> My vision blurs at the edges, like the whole world was painted on wet glass. Stepping into this dome doesn't feel like arriving—it feels like a mistake. I am standing here, and not standing here, in the exact same breath.
>
> And then I feel it at my hip. My sword is shaking. Not from fear—from recognition. The deeper I walk, the louder it hums, vibrating like a struck bell. It knows this place.

**Arrival line**
> **Scott** *(staring down at his humming blade)*: Easy, girl... why are you singing? We haven't hit anything yet.

**Natives say** *(each line trails off, as if sliced out of a longer memory)*
- "...we dug up a strange metal ore... the moment we pointed our examination laser at it, big and tiny rifts tore open everywhere..."
- "...the rifts sucked people right off the street... and dropped them straight inside solid earth and stone..."
- "...whole planets vanished through the big tears... dumped inside their own suns..."
- "...and the metal ore itself disappeared into the rift... gone without a trace..."
- "...strange... your blade hums the same note the ore sang... the night the laser fired..."

**Note:** this ties together the Rift's catastrophe, why natives are trapped in solid earth blocks, where Scott's sword came from, and FAT-V's earlier red laser scan. The Voidwalkers aimed an advanced laser at the strange ore; the laser triggered the space-time resonance, opening rifts that trapped people and planets inside solid matter while the ore itself vanished (eventually ending up forged into Scott's sword in the Whispering Forest). Optionally, the sword can jitter visibly while Scott is in this dome, and shake harder near the boss.

**Quest: Break them out**
- **Goal:** free the natives **trapped inside blocks of earth**. They work like crates, but they **don't come back** once broken. Scott breaks them with his sword.
- **Editor:** place the trapped natives (earth block + native).
- **Each hit:** the earth block flickers white and shakes, and clumps of dirt fly off it, away from the blade. On the last hit it bursts in a shower of dirt.
- **Who is inside:** the rifts grabbed people from all over, so the trapped natives come from different domes, not only the Rift. Each one only knows their own home and has no idea where they've landed:
  - **ZAHRI** (DUNE STRIDERS): "Pfah! Dirt! In my mouth, in my ears, in my boots! I was crossing the dunes a moment ago. Then the sky ripped open, and everything went dark and crumbly." / "Thank you, stranger. Where is this place? The sand here is purple, and it hums."
  - **NUKKA** (FROSTLINGS): "Warm dirt! Horrible, warm, crumbly dirt! I was ice-fishing, I swear. Then a crack opened in the air and swallowed me whole." / "Is everything here so soft? I'd give anything for one good snowdrift."
  - **VEYRA** (VOIDWALKERS): "...free? The stone held me so long, I forgot which way was up." / "Thank you, little two-eyes. Mind the flickering ground. It swallowed me once already."
- Each freed prisoner talks once (their lines above); after that they say nothing more.
  - **CORALIE** (TIDEFOLK): "Air?! Ugh, so dry. One second I was swimming home, the next I was packed in mud like a clam in a pie." / "A tear opened in the water and pulled me through. You wouldn't happen to know where the nearest puddle is?"
- **Done:** all trapped natives freed. Bonus points after the boss.

**Events**
- **All trapped natives freed (Scott puts the story together):**
  > **Scott** *(looking from the freed prisoners to his blade)*: Wait—a *laser* made my sword's metal tear rifts everywhere?! And I've been swinging it around like a stick this whole time!
- **Entering the Void Knight's arena (sword shaking harder):**
  > **Scott:** *(gripping his vibrating hilt)* Whoa—you really recognize this place, don't you?

**Impediment: glitching platforms and time skips**
- Some platforms **flicker in and out**.
- Every so often Scott is **snapped back** to where he was **2–3 seconds ago** (only to ground that is still there). Sometimes the rift gets the height wrong: it drops him from **way above the ground** ("WHY AM I UP HERE?!", never near the puzzle gate), or leaves him **stuck in the ground** up to his chest until three blows of the sword dig him out (never beside a trap, a pit's edge or a monster). The picture looks like a tape being rewound (violet, with torn bands), unlike the Neon City's drifting colors and the Pixie Queen's sweep of rainbow light.

**End text**
> So *that's* what my sword is. Not an heirloom, not a lucky stick—it's a runaway chunk of space-time metal that blinked out of a Voidwalker laser lab, skipped across The Void, and landed in my forest. And every time I swung it at a giant mushroom or a thunder jelly, I wasn't just fighting—I was finishing whatever their laser started.
>
> Honestly, I'm just relieved FAT-V's red scanner didn't vaporize the dark room with me inside it. One last dome on their list, and then someone finally owes me answers—and dinner.

---

### Level 15: THE STARWIZARD STATION

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE COSMIC ARCHMAGE | ORBITERS (big-headed aliens) | gather the videos | air timer, camera spotlights |

**Start text**
> Ever get that prickly itch on the back of your neck—like a thousand invisible eyes are watching you trip over your own shoelaces? That's the air in this dome. Cold, sterile, and buzzing with hidden security lenses.

**Arrival line**
> **Scott** *(waving stiffly at a blinking ceiling camera)*: Hi, Mom? Please don't air the blooper reel.

**Natives say**
- "Psst! Hero! Please gather and delete the 10 security tapes scattered across this deck!"
- "The Archmage records *everything* on this station! Even the bathroom hallways!"
- "Last week he played the time I tripped over my robe and pooped my space-pants on the main jumbotron! *In slow motion, with commentary!*"
- "Duck out of the spotlights! If a camera catches you, it prints a holographic clone of you whose only hobby is punching your teeth!"
- "Oh, and station oxygen runs out in under four minutes. Good luck!"
- "I see you don't have a helmet. Well, you have about *X* seconds of air left. Good luck." (*X* is the air he really has left at that moment; written `{air}` in the editor)

**Quest: Delete the footage**
- **Goal:** collect the **videos** scattered around the level.
- **Editor:** place the video pickups. **10 videos** are placed, and all 10 are needed.
- **Done:** 10/10 videos collected. Bonus points after the boss.

**Impediment 1: air timer**
- Scott's air runs out over time. If he doesn't reach the boss in time, he **loses one heart per minute**.
- **Air supply: 280 seconds** (starting value, settable in the editor). After it runs out, Scott loses one heart per minute. Adjust it after a playtest shows how long the level takes.

**Impediment 2: camera spotlights**
- If a camera's spotlight catches Scott, it **"replays" him**: a **clone of Scott** drops in and attacks.
- About every 10 seconds (settable in the editor) a camera slides along the top of the screen with a beam straight down; each one can catch him once. None in the boss arena.
- The clone is Scott himself drawn in shades of one hologram blue, see-through and flickering. It walks after him, jumps when he jumps, and when it's close it raises his sword behind its head for a moment, then swings it down like he does. It takes 3 hits (one less on easy). It isn't in the scrapbook and doesn't count for the "every monster" bonus.

**End text**
> Fifteen worlds. Fifteen guardians. Fifteen creative new ways to die, and somehow I survived them all—including getting jumped by a holographic replay of myself on live space television.
>
> That's it. All fifteen domes linked, just like FAT-V wanted. I step into the final portal, ready for my medal, my answers, and a hot meal—
>
> Wait. Why is this portal *green*? All the others were purple. Why does my head feel like it's stuffed with cotton? Everything's going blinding white...

---

## 4. Levels 16–22: Beyond the Faction's Map

These seven domes lie beyond the fifteen worlds FAT-V knew about. They use the same layout and conventions as Levels 2–15, with one big difference:

**From the Mothership (Level 16) to the end, there are no people.** No natives, no quests: Scott just has to survive. Only mutants and monsters live there (every one of these levels has the Monster Forge mutants among its own monsters). Level 17, the first dome after the ship, makes this obvious: its start text and Scott's arrival lines say there's nobody there.

Each of these worlds still has its own people in the game (their look, names and sayings, below under "Natives (option only)"), so the level editor's Native tool can place them. The campaign levels just don't use them, and the quest ideas below are kept only as ideas.

---

### Interlude world: THE LAB

**Not a level.** Like FAT-V, a world of its own on the map of the void: no number, not counted among the 22 domes. It appears between dome 15 (Starwizard Station) and dome 16 (Alien Mothership) once the Station is free, as a dark orb with a 🛸, and dome 16 stays locked until it has been visited. Choosing it shows a title card (**INTERLUDE · THE LAB**, "Cold steel, poor light, and straps"), then the scene plays. It **leads straight into Level 16**: when Scott breaks the straps, the level begins (the first time; watched again later, it goes back to the map). It *is* Level 16's start, so Level 16 has no start text of its own. (Set in the level editor on the Station level: interlude setting "the lab", "leads straight into the next level".)

**Setting**
- Everything is in **poor light**. Scott lies **face up, strapped down on a metal table**, a single **dim lamp** hanging right over his body.
- A thin probe arm whirs over his ribs, a red light blinking at its tip.
- The watchers are never seen: only pairs of **green eyes** in the dark, and a glowing **chart floating** beside one pair.
- He strains against the straps until they **snap**, springs up onto the table and **jumps down** beside it; the green eyes (and their chart) **run away** into the dark.
- Then his last line, a flash, and the level begins.
- **Music:** machine chimes: an electrical hum, metallic bell chimes ticking out a mechanical pattern through an echo, little computer blips and the odd servo whir.
- In this scene the lines show in one box centred under the table (not at the sides). The title card shows no gameplay tip (no interlude card does).

**Script**
> *[Poor light. Scott lies face up, strapped down on a table, a dim lamp over his body]*
>
> **Scott** *(groggy)*: Freezing steel under my spine. One dim lamp hangs right over me. I can't sit up—something thin and cold is whirring inches from my ribs, and green eyes are watching me from the dark.
>
> **Scott** *(whispering)*: I am strapped to an alien medical table. Being *probed*.
>
> **Scott:** Then it hits me. The domes, the Void... none of it was a prophecy. It's an *experiment*, and I'm the lab rat. Not for long.
>
> *[Scott strains against the straps until they snap; the green eyes run off into the dark]*
>
> **Scott** *(jumping off the table)*: Whoever you are, prepare to get *whacked*!
>
> *[A flash, and the fight begins]*

---

### Level 16: THE ALIEN MOTHERSHIP

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE HIVE QUEEN | none (option only: GREYLINGS, big-eyed little greys) | none: survive | tractor beams, probe drones |

**Start text:** none. The Lab interlude (above) is this level's start: it leads straight in.

**Arrival line** *(Scott snaps the table straps and rolls onto the floor as a mechanical probe sparks behind him)*
> **Scott:** Hands off the merchandise! Wait—was the ENTIRE Void just an alien lab test?! Fine! One last boss and I'm going home!

**Natives (option only, not in the campaign) say**
- "Code seven! The specimen just kicked the probe off Exam Table 4! Who forgot to double the anesthesia?!"
- "Hey, don't glare at us—we're unpaid interns! The Hive Queen makes us log the poking!"
- "Mind the green tractor beams! Auto-retrieval still thinks you're supposed to be lying down!"
- "Smash 6 probe beacons along the deck! Scramble the ship's vitals grid so we can all pretend you escaped!"
- "Look at him—*two* nostrils and *zero* antennae. Like an angry, hairless space-pug."

**Quest idea (not in the campaign): Scramble the signal**
- **Goal:** smash **6 probe beacons** placed around the mothership corridors.
- **Editor:** place the 6 destructible beacon objects.
- **Done:** 6/6 beacons smashed. Bonus points after the boss.

**Events**
- **Hive Queen is defeated, and the bridge portal opens:**
  > **Scott** *(catching his breath)*: That's it! I beat the aliens! I beat the experiment! Home sweet home, here I come!

**Impediment: tractor beams and probe drones**
- **Tractor beams** sweep or pulse from above, pulling Scott upward toward ceiling hazards when caught.
- **Probe drones** spawn and chase Scott down.

**End text**
> The Hive Queen went down screeching, the red ship alarms are howling, and an exit portal just tore open across the bridge.
>
> I did it. I escaped the medical table. I survived the experiment. Take a deep breath, Scott—real grass, blue skies, and home are waiting right on the other side...

---

### Level 17: THE SILENT FILM

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE PIE BANDIT KING | none (option only: SHADEFOLK, monochrome dapper silhouettes) | none: survive | black & white, no sound, film flicker, jerky frames |

**Start text**
> Spoiler alert: it is *not* home.
>
> Every drop of color drains out of my clothes in half a second. The world goes dead silent. Even my footsteps make zero sound—just crisp, grainy black-and-white silhouettes hopping across flickering cardboard rooftops while frantic ragtime piano plays entirely inside my skull. If the aliens were running the experiment... *who* programmed a 1920s slapstick movie?!
>
> And something else is missing: people. Back in the domes, someone was always waiting near the gate—waving, warning me, begging for help. On that ship there was nobody but me and the experiments, and I blamed the aliens. But here the streets are empty cardboard sets too. No villagers. No one to talk to, no one to save, no errands to run. Just mutants twitching in the flicker and monsters lurching out of the frames. The job just got very simple: survive.

**Arrival line** *(rendered like a silent-film title card)*
> **Scott:** *[ "HOLD ON! WHERE DID ALL THE COLOR GO?! WHY AM I IN BLACK AND WHITE?!" ]*
>
> **Scott** *(peering down the empty street)*: *[ "Hello? Anybody? ...Nobody. Not a single soul. Just me and the monsters." ]*

**Natives (option only, not in the campaign) say** *(also styled like silent-film intertitles)*
- *"HELP! THE PIE BANDIT KING HAS ABSCONDED WITH ALL EIGHT OF OUR FINEST CREAM PIES!"*
- *"MIND THE FLICKER! WHEN THE PROJECTOR BLINKS BLACK, WATCH YOUR BOOTS!"*
- *"CEASE SPEAKING IN FULL COLOR! IT IS TERRIBLY VULGAR!"*
- *"CURSES! MY DERBY HAT HAS BLOWN AWAY AT TWELVE FRAMES PER SECOND!"*

**Quest idea (not in the campaign): The Great Pie Caper**
- **Goal:** recover **8 stolen cream pies** scattered across the film set.
- **Editor:** place the 8 pie pickups.
- **Done:** 8/8 pies recovered. Bonus points after the boss.

**Impediment: silent-film projector**
- Everything renders in **black and white** with **no sound**.
- The screen **flickers black** briefly every few seconds, and enemies move in **jerky, low-framerate steps**.

**End text**
> Taking a monochrome custard pie straight to the bridge of the nose shouldn't hurt this badly, yet here I am, sneezing grey meringue. I swore the alien mothership was the grand finale—instead, reality has stopped following its own script and started improvising. Whatever's waiting past this portal, please just behave like a normal place.

---

### Level 18: THE RAINBOW OF WEBS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE PRISM WIDOW | none (option only: PRISMLINGS, shimmering spider-silk sprites) | none: survive | color-coded sticky webs |

**Start text**
> So much for normal. Color slams back into the world—not politely, but like someone dumped seven buckets of glowing paint directly onto my optic nerves. The air shimmers like a soap bubble stretched between colossal, glittering spiderwebs. After surviving a pie fight in a silent movie, I genuinely thought reality had peaked. Then my boot glued itself to a neon cobweb thicker than my arm.

**Arrival line**
> **Scott:** Oh, lovely! I'm stuck in a giant neon spiderweb! Who decorates like this?!

**Natives (option only, not in the campaign) say**
- "Careful where you stomp, heavy-foot! Every color of silk spins a different kind of misery!"
- "Red webs burn, blue webs freeze, yellow webs bounce, and the white ones won't let go unless you hack yourself loose!"
- "The Prism Widow stole one gleaming strand from each of the seven colors! Gather all 7 before the sky goes grey!"
- "Quit squirming—she's only got eight eyes. That's barely enough to watch all seven colors at once!"

**Quest idea (not in the campaign): Reweave the spectrum**
- **Goal:** collect **7 prism strands** (one in each color of the rainbow) hung across the upper and lower webs.
- **Editor:** place the 7 colored strand pickups.
- **Done:** 7/7 strands collected. Bonus points after the boss.

**Impediment: rainbow webs**
- Webs slow Scott or **stick him in place until the player mashes attack** to cut free.
- **Each web color has a different effect** (slow, burn, bounce, snare).

**End text**
> Half my sword is still wrapped in iridescent cobwebs, and I'm fairly certain that giant eight-legged spider cursed my bloodline as she popped. Two domes past what I thought was the ending, and the universe isn't slowing down—it's getting stranger on purpose.

---

### Level 19: THE GIANT'S KITCHEN

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GREAT HOT PEPPER | none (option only: CRUMBLINGS, tiny biscuit folk) | none: survive | sweeping giant hand/spatula, hot stovetop tiles |

**Start text**
> My boots touch down on polished marble—and towering overhead is a wooden spoon the size of a redwood tree. Everything smells like browned butter, cinnamon, and bad odds. Either the domes got twenty times bigger, or I shrank to the size of a peppercorn.

**Arrival line**
> **Scott:** Nobody panic! I'm two inches tall, that skillet is an ocean, and nothing in this kitchen makes sense!

**Natives (option only, not in the campaign) say**
- "Duck! When the Giant reaches for the spatula, hit the tiles or get flipped like a pancake!"
- "Stay off the glowing red stove coils! We lost Uncle Brioche to medium-high heat last Tuesday!"
- "Please, tall-little-stranger! Gather 10 golden pantry crumbs before the Giant sweeps the counter! One good muffin feeds our village for a month!"
- "The Great Hot Pepper is furious by the spice rack! Watch out for his sneezes!"

**Quest idea (not in the campaign): Midnight snack**
- **Goal:** collect **10 pantry crumbs** scattered across counters, bowls, and shelves.
- **Editor:** place the 10 crumb pickups.
- **Done:** 10/10 crumbs gathered. Bonus points after the boss.

**Impediment: giant kitchen hazards**
- Periodically, a **giant hand or spatula** sweeps across the level, forcing Scott to jump or duck into cover.
- **Hot stovetop tiles** glow red and burn Scott if he stands on them.

**End text**
> I just slew a roaring, sentient chili pepper the size of a barn while dodging a skyscraper-sized frying spatula. Nobody back home will believe ten seconds of this—unless I haul back a muffin crumb the size of a sofa cushion. Which, now that I think about it, completely solves the red-jello crisis.

---

### Level 20: THE WORLD THAT FALLS UP

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GRAVITY THIEF | none (option only: FLOODWATCHERS, upside-down umbrella folk) | none: survive | gravity flips |

**Start text**
> I only ever asked one thing of the ground: stay down there. So of course, before my heels can touch the grass here, the grass decides *up* is the new *down*. Pebbles drift past my ears like lazy rain. Oak trees grow straight down from a sky-floor far overhead. My stomach executes a crisp backflip and hands in its resignation.

**Arrival line**
> **Scott** *(clinging to nothing by pure panic)*: Up is down! Down is up! Sure! Why not?!

**Natives (option only, not in the campaign) say**
- "Grab your hat—and your ankles! The Gravity Thief snapped the horizon again!"
- "When the air hums violet, gravity flips! Duck under a solid overhang before it turns, unless you'd like to fall into outer space!"
- "Tether 6 gravity anchors before our whole neighborhood floats into orbit! My cousin's porch is already circling a cloud!"
- "Don't sneeze while upside down. Terrible manners."

**Quest idea (not in the campaign): Nail down the sky**
- **Goal:** hit or activate **6 gravity anchors** placed across floor and ceiling routes.
- **Editor:** place the 6 anchor switches/targets.
- **Done:** 6/6 anchors tethered. Bonus points after the boss.

**Impediment: gravity flips**
- **Gravity flips** at set trigger points or via switches, sending Scott walking along ceilings and reversing jumps.

**End text**
> Leaving a dome where gravity changes its mind every ten seconds makes you deeply suspicious of floors. I caught myself gripping the bottom of the portal with both hands just to be certain.

---

### Level 21: THE CANDY KINGDOM

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GIANT TEDDY | none (option only: SUGARKIN, peppermint-striped villagers) | none: survive | sticky caramel floors, melting candy platforms |

**Start text**
> The air hits me like opening an oven baked out of pure frosting. Pastel gumdrop hills, licorice bridges, and slow rivers of warm caramel stretch to the horizon. Either I'm still asleep on my lumpy cot back home and this is the best dream I've ever had... or the Void itself just started hitting shuffle.

**Arrival line**
> **Scott:** Wait... is the *floor* made of dessert?! Nobody tell my tribe—they'd chew through the walls before lunch.

**Natives (option only, not in the campaign) say**
- "Sweet greetings, sugar-free traveler! Watch the caramel puddles—they'll glue your boots down so hard you can't jump!"
- "Those peppermint ledges taste amazing, right up until they melt out from under your heels!"
- "Find 10 sour-lemon drops, please! Everything here is so aggressively sweet we've all forgotten what normal food tastes like!"
- "Don't let the Giant Teddy's button eyes fool you! He hugs at three thousand pounds per square inch!"

**Quest idea (not in the campaign): Cut the sweetness**
- **Goal:** collect **10 sour-lemon drops** hidden across the caramel traps and melting ledges.
- **Editor:** place the 10 drop pickups.
- **Done:** 10/10 drops collected. Bonus points after the boss.

**Monsters:** gummies, mushrooms and nutlings, plus 8 Monster Forge mutants (added so that, like every dome from here on, mutants roam it).

**Impediment: caramel and melting sugar**
- **Sticky caramel floors** prevent Scott from jumping while standing in them.
- **Melting candy platforms** dissolve a short time after Scott lands on them.

**End text**
> Turns out you *can* have too much sugar. My molars are humming, my cape is sticky enough to trap passing birds, and I just fought an enormous murderous teddy bear to the death. Still—popping one of those sour-lemon drops into my pocket feels like carrying a tiny piece of sunlight. Almost as good as I imagine an apple would taste.

---

### Level 22: THE OCTOPUS ROCK CONCERT

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE TENTACLE KING OF ROCK | none (option only: ROCKLINGS, headbanging sea urchins) | none: survive | beat-synced platforms, bass-drop knockback |

**Start text**
> If you'd told me back when I was rationing red jello that one day I would be staring up at an eighty-foot octopus shredding four double-neck electric guitars in unison, I would have politely asked what was in your jello. The twenty-second dome doesn't greet me—it *ambushes* me with a wall of distortion loud enough to part my hair. Past the edge of every map, past the end of reason itself, the universe decided to throw one final encore.

**Arrival line**
> **Scott** *(screaming over the amps)*: AN OCTOPUS ROCK CONCERT?! FINE! SURE! I DON'T EVEN QUESTION IT ANYMORE!

**Natives (option only, not in the campaign) say**
- "WELCOME TO THE MAIN STAGE, LITTLE DUDE! FEEL THE BASS IN YOUR RIBS!"
- "JUMP ON THE BEAT! ONE-TWO-THREE-HOP! WATCH THE BASS DROP OR IT'LL LAUNCH YOU INTO THE CHEAP SEATS!"
- "THE TENTACLE KING FLUNG 8 GOLDEN GUITAR PICKS INTO THE RIGGING! SNAG 'EM BEFORE THE ROADIES DO!"
- "THIS IS THE FINAL ENCORE OF THE VOID, HERO! SHRED IT TO PIECES!"

**Quest idea (not in the campaign): Backstage pass**
- **Goal:** collect **8 golden guitar picks** scattered across the concert rigging and speaker towers.
- **Editor:** place the 8 pick pickups.
- **Done:** 8/8 picks collected. Bonus points after the boss.

**Impediment: rhythm stage and bass drops**
- **Platforms move to the beat** of the music.
- Periodic **bass drops** send out shockwaves that throw Scott backward or forward, at random (never forward into a pit). In the air he's safe.

**Events**
- **The Tentacle King of Rock is defeated, and the final portal opens:**
  > **Scott** *(panting, grinning through the ringing in his ears)*: Shredded the shredder! My ears will be ringing for a week.

### Final scene: a planet like Earth (or so Scott thinks)

The last portal opens on what Scott takes for a planet much like the old Earth. It is really one more dome, a whole sphere this time, and he never finds out. Scott sits on a hill under an apple tree, looking out over forests, lakes and more hills in the distance. No dome, no number, nothing to fight.

**Text that opens the scene**
> When the last portal spat me out, there were no surgical spotlights. No glowing eyes in the dark. No snow-globe glass walls. Just cool, real grass under my boots, a wide blue sky overhead, and a breeze that didn't taste like sand, sulfur, or mackerel.
>
> Somewhere behind me, twenty-two impossible worlds sit stitched together like a glowing quilt across The Void—linked now, trading air and music and stories instead of starving alone in the dark. Even the weird ones. *Especially* the weird ones.
>
> As for my tribe? They probably still think I died three feet outside the gate. Maybe I'll go back and knock someday, carrying a giant kitchen crumb, a pocketful of sour-lemon drops, and a story nobody here on Earth would believe.
>
> Right after I find out what an apple tastes like.

*(An apple drops into the grass beside him. He picks it up, looks at it, and takes a bite.)*

> **Scott** *(savoring)*: Sweet. Crunchy. A little sour. So that's an apple.
>
> *[The birds fly off and the light turns red: a **red portal** opens in front of him]*
>
> **Scott** *(confused)*: A portal? But I didn't hit anything with my sword...
>
> **Scott** *(uneasy)*: And why is it red?
>
> **Scott** *(thoughtful)*: I could stay. I have grass. I have a sky. I have a whole tree of these.
>
> *[The portal hums. He looks at the apple, then at the portal]*
>
> **Scott** *(sighing)*: ...Oh, great Bob.

*(He gets up, the apple in one hand and his sword in the other, and takes one step towards it. The view pulls back until glass closes round the sky: his planet is a sphere floating in the Void, among the domes he linked, with a small red light blinking inside. THE END, and a moment later a "?". Whether he goes in is never shown.)*

**Music:** the warm music-box tune of the opening plays on through the portal and his last lines. When the view pulls back it fades into the same music box in minor, with swelling strings and a slow heartbeat, which plays on under THE END ? until the scene is left.

(These lines are Level 22's "Final scene" box in the level editor.)
