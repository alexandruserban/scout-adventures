# Scott's Journey Through the Domes: Story and Level Design (v2)

This version rewrites [story-with-impediments.md](story-with-impediments.md) with a fixed layout for every level, cleaned-up dialog and the in-level events in order. Places where the old text left something unclear are marked **TODO**.

---

## 1. Game-wide conventions

### Dialog and speech
- Whenever a character speaks, a **speech bubble** appears over their head.
- Lines in `[brackets]` describe how to say it or what happens on screen. They are not shown to the player.
- Talking to a native shows one of that dome's native lines, picked in turn or at random.

### Level flow (every dome)
1. **Start text**: a full-screen text card that Scott narrates.
2. **Arrival line**: Scott's first speech bubble when the level starts.
3. **Play**: talk to natives, do the quest (optional), survive the impediment.
4. **Boss fight**.
5. **Portal**: it opens when the boss dies, and Scott walks in.
6. **End text**: a full-screen text card.
7. **World map**: the next dome is selected.

### Dome sign
- At the far left of every dome there is a **sign with the dome's name**.

### Quests
- Every dome **except Level 1** has a quest.
- The editor can **add and configure a quest** for each level: its type, its targets, and which natives or items count toward it.
- If the quest is complete when the boss dies, the player gets **bonus points**.
- Some quests also **switch off the level's impediment** (Level 7, Level 12).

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
- **Mutants** are other named monsters that the natives talk about: **Malario** (Level 3), the **Big Inflation Monster** (Level 5) and the **Big Rat** (Level 9). They are in-level creatures, **not bosses**.
- Any other monster a native mentions is an in-level creature too. Only the guardian is ever the boss.

### The Faction Against The Void (FAT-V)
- A mysterious group Scott meets in the cutscene after Level 7.
- The Faction knows of **15 worlds** in the Void. The last **7 worlds (Levels 16–22)** are a surprise **even to the Faction**.

---

## 2. Campaign overview

| # | Dome | Boss | Natives | Natives look like | Quest | Impediment |
|---|---|---|---|---|---|---|
| 1 | THE WHISPERING FOREST | KING THUNDER JELLY | MOSSKIN | humans | none | none |
| 2 | THE CLOUD CANOPY | THE GLOOMWING QUEEN | CANOPY FOLK | bird people | rescue 5 natives | gusts, vanishing clouds |
| 3 | THE SUNKEN DUNGEON | THE CINDER GOLEM | GLOOMWARDS | bat people | rescue the queen | darkness |
| 4 | THE SCORCHING DUNES | THE DUNE THORNBACK | DUNE STRIDERS | lizard people | 8 spice bags | heat, sinking sand |
| 5 | THE FROZEN PEAKS | THE FROST BEHEMOTH | FROSTLINGS | four-armed yetis | 15 crypto coins | ice, worse cold |
| 6 | THE MOLTEN CORE | THE EMBER IMP OVERLORD | EMBERBORN | glowing eyes, devil tails | 8 contracts | fireballs, rising lava |
| 7 | THE SILENT MOON | THE STAR DEVOURER | LUNARI | hovering cyclopes | follow the rabbit, stop the machine | low gravity, asteroids |
| — | FAT-V (cutscene) | — | FAT-V | eyes in the dark | — | — |
| 8 | THE HOLO FAE GARDEN | THE HOLO PIXIE QUEEN | GLIMMERFAE | four-armed insect folk | chase the Pixie Queen, pick up her stash | reversed controls |
| 9 | THE CIRCUIT CRYSTAL CAVES | THE SHARDBACK COLOSSUS | GEMKIN | four arms, third eye | follow the kisses | crystal spikes, shattering platforms |
| 10 | TECHNO-ATLANTIS | THE ABYSSAL JET SQUID | TIDEFOLK | fish people | catch 10 of 20 garbage pieces | underwater, cracking bowl |
| 11 | NEON SPELL CITY | THE NEON WYRM | GLOWRUNNERS | cyborgs | kill no natives' creatures | hallucinations |
| 12 | THE CLOCKWORK SKY CITADEL | THE CLOCKWORK MOUSE KING | COGWRIGHTS | mechanical arms | stop the wind machine | headwind, metal grit storm |
| 13 | THE MECH DRAGON KEEP | THE DRAKELING WARLORD | IRONWARDENS | four-armed robots | gather 15 robot parts | thieving robot birds |
| 14 | THE QUANTUM RIFT | THE VOID KNIGHT | VOIDWALKERS | third eye, tentacle legs | free trapped natives | glitching platforms, time skips |
| 15 | THE STARWIZARD STATION | THE COSMIC ARCHMAGE | ORBITERS | big-headed aliens | gather 15 videos | air timer, camera spotlights |
| 16–22 | see section 4 | | | | | |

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

**Events**
- **Scott walks left at the start of the level** (into the left edge):
  > **Scott:** I can't go back.
- **King Thunder Jelly is defeated, and the portal opens:**
  > **Scott:** I might as well go into the portal now.
- **Scott enters the portal.** Wait a moment before anything else. During the pause a speech bubble comes **from the portal**:
  > **Scott** *(echoing)*: It's dark in here. Echo... echo!

**End text**
> I felt a strange sensation, like being stretched to the limit, like a blade of grass torn apart by two huge hands. I would have said "spaghettified", but I don't know what spaghetti is, remember?

**Then:** the world map appears with Level 2 selected.

---

### Level 2: THE CLOUD CANOPY

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GLOOMWING QUEEN | CANOPY FOLK (wings, bird legs) | rescue 5 trapped natives | gusts, vanishing clouds |

**Start text**
> I fell to the ground. The wind blew in my face, cold to the touch. Thunder filled the air, and the smell of bird poop filled my nostrils.

**Arrival line**
> **Scott:** Am I dead? Is this what the afterlife looks like? A little disappointing. Look at those schmucks over there.

**Natives say**
- "Never seen the likes of you around here."
- "Where are your wings?"
- "Would you like a worm?"
- "Save our people! They are trapped in the danger zone."

**Quest: Rescue the lost**
- **Goal:** rescue **5 trapped natives**.
- **Editor:** mark which natives on the map count toward the quest.
- **Done:** every marked native has been reached or freed. Bonus points after the boss.

**Impediment: gusts and soft clouds**
- Every few seconds a gust pushes Scott sideways.
- Some cloud platforms sag and vanish **1–2 s** after Scott lands on them, and come back after a while.

**End text**
> Now I know the other domes can be reached. Wait till the guys hear about this. Oh wait. To dust with those guys, they sent me to die. Anyway... I feel something I've never felt before. Can this be... hope?

---

### Level 3: THE SUNKEN DUNGEON

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE CINDER GOLEM | GLOOMWARDS (bat people) | rescue the queen | darkness |

**Start text**
> Swish swash! Swish swash! I keep hearing it. The air is damp and warm. I think I see a yellowish light... I go to see where it leads.

**Arrival line**
> **Scott:** Smells like old people in here!

**Natives say**
- "Gob save the queen! The fuzzy regime!"
- "Help us save our beautiful queen."
- "She is held by an evil monster called Malario."

**Quest: Save the queen**
- **Goal:** find and free **one native, the Gloomward Queen**.
- **Editor:** place the queen (a single quest native).
- **Done:** the queen is freed. Bonus points after the boss.
- **Malario** is a **mutant** that holds the queen. He is an in-level creature, not the boss (the boss is THE CINDER GOLEM).

**Impediment: darkness**
- The screen is dark except for a **circle of light around Scott** and the **yellowish light sources** (lamps placed in the editor).
- Bats swoop at Scott out of the dark.

**End text**
> Two down, four to go. I'd better update my map with the right names for the domes I visit.
---

### Level 4: THE SCORCHING DUNES

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE DUNE THORNBACK | DUNE STRIDERS (lizard people with tails) | find 8 spice bags | heat, sinking sand |

**Start text**
> I'm spitting dirt. My body is sweating like I never knew it could. It's not dirt, it's... sand. Sand in my mouth, sand in my eyes, sand in my pants... Oh, and the wind. The hot, dry wind just makes it all worse.

**Arrival line**
> **Scott:** Pfft-ptuh! Ptuuh! Bob damn sand!

**Natives say**
- "Hello, warm blood!"
- "Welcome to Abbabis."
- "Help us collect our spice."
- "Without spice, food is just red. No taste."

**Quest: The lost spice**
- **Goal:** collect **8 spice bags** spread around the level.
- **Editor:** place the spice bags.
- **Done:** 8/8 collected. Bonus points after the boss.

**Impediment: heatstroke and sinking sand**
- A **heat meter** fills while Scott stands in the sun and drains in the shade (under rocks or awnings). When it's full, Scott moves slower.
- **Sinking sand** tiles slowly swallow Scott if he stands still on them.

**Player look:** optionally darken Scott's skin tone at the end of the level ("I got a good tan").

**End text**
> I'm glad that's over. Also, I got a good tan.

---

### Level 5: THE FROZEN PEAKS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE FROST BEHEMOTH | FROSTLINGS (four-armed yetis) | collect 15 crypto coins | ice, worse cold |

**Start text**
> I am freezing. Out of the frying pan and into the ice-water bucket. The world around me is covered in something white. White sand? Cold white sand! Horrible.

**Arrival line** *(stuffy nose)*
> **Scott:** Achoooo! Achoooo! Great... I hab a cold.

**Player look:** **runny nose** on, **sneeze** active.

**Natives say**
- "Your face is dripping!"
- "You are very strange. Only two arms."
- "How do you read a book and do pull-ups at the same time?"
- "Help us! We have lost our crypto profits."
- "Yes! The Big Inflation Monster scattered them around."

**Quest: Recover the crypto**
- **Goal:** collect the **coin symbols** (Bitcoin-like) spread across the map.
- **Editor:** place the coins. **15 coins** are needed.
- **Done:** 15/15 coins collected. Bonus points after the boss.
- The **Big Inflation Monster** is a **mutant**, an in-level creature, not the boss (the boss is THE FROST BEHEMOTH).

**Impediment: ice and the cold**
- **Ice tiles** are slippery, so Scott keeps sliding after you let go.
- The cold raises the **sneeze chance from 20% to 40%** in this dome.

**End text**
> I feel a little dirty after all this, and I don't know why.

---

### Level 6: THE MOLTEN CORE

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE EMBER IMP OVERLORD | EMBERBORN (glowing eyes, devil tails) | get 8 contracts signed | fireballs, rising lava |

**Start text**
> My face is defrosting... I smell something burning. The smell of rotten eggs fills the air.

**Arrival line** *(nervously)*
> **Scott:** Cool, cool, cool... this is fine. Just a little chaotic and scary. Let me talk to those fine gentlemen over there.

**Natives say**
- "Welcome, stranger! Please sign on the dotted line."
- "Our volcano Glob is angry because we didn't sign enough life insurance contracts this week."
- "We need 8 contracts to reach our target."

**Quest: The quota**
- **Goal:** get **8 natives** to sign life insurance contracts.
- **Editor:** choose **which natives will sign**. Only those natives can sign. Put them in danger (near lava or fireballs) so that it makes sense for them to sign.
- **Done:** 8 contracts signed. Bonus points after the boss.

**Impediment: fireball rain and rising lava**
- Glob is angry, so **fireballs** fall at random. Each one casts a **shadow** on the ground a moment before it lands.
- In sections marked in the editor, **lava rises slowly**, so Scott has to keep climbing.

**End text**
> The red-tailed people told their Blob about me and the signatures, but it didn't care. Fireballs lit up the sky as I stepped into the portal. I hope they invite me to a barbecue once their cruel Glob calms down.

**Note:** the volcano is called both **Glob** and **Blob**. The two names are used interchangeably.

---

### Level 7: THE SILENT MOON

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE STAR DEVOURER | LUNARI (hovering cyclopes) | follow the white rabbit, stop the asteroid machine | low gravity, asteroids |

**Start text**
> I feel the air being sucked out of me, and then a giant bowl is put over my head. I feel like a sad clown.

**Player look:** Scott starts the level wearing a **space helmet**.

**Arrival line:** **TODO.** Suggestion:
> **Scott** *(muffled)*: Hello? Can anyone hear me in here?

**Natives say**
- "Follow the white rabbit."
- "Wow! Never seen a double cyclops before. Must be a gene mutation."
- "Help us, double-eye! The asteroid machine has gone haywire."

**Quest: Down the rabbit hole... up**
- **Goal:** follow the **white rabbit**. He leads Scott to a **garden up in the sky**, where Scott **switches off the asteroid machine**.
- **Editor:** set the rabbit's path and place the machine.
- **Done:** the machine is off. **The asteroids stop falling**, and bonus points after the boss.

**Impediment: low gravity and asteroids**
- Jumps are **higher and floatier**, and harder to control.
- **Asteroids** fall until the machine is switched off.

**End text**
> This is the last world on my map. I hope this last portal doesn't throw me into outer space. Not that I don't like the idea of freezing to death, but I have so much to live for. I still have dreams. I've never tasted an apple, and I've never kissed a girl.

---

### Cutscene: FAT-V (The Faction Against The Void)

**Start text:** none.

**Setting**
- Everything is **black**. Pairs of **eyes** glow in the dark, in different colors and shapes.
- Scott stands in the middle under a **yellow light** hanging from somewhere above. He **can't move**.
- The faction members question him.

**Script**
> **FAT-V** *(deep, metallic voice)*: Who are you, and how did you find this place?
>
> **Scott** *(very scared)*: My name is Scott, and I come from THE WHISPERING FOREST dome... I just stepped into a portal.
>
> **FAT-V:** A portal, you say? Oh, how peculiar. And how did you manage to conceive such a portal?
>
> **Scott** *(shy)*: I didn't, sir. I just killed a guardian with my sword, and one opened up.
>
> **FAT-V** *(impressed)*: There are more portals?
>
> **Scott** *(less shy)*: Yes, sir. I opened six in total, coming from my dome to this place. Whatever this place is.
>
> **FAT-V:** May we see your sword for a moment?
>
> **Scott:** Sure.

**[Scott raises his sword and holds it up for 20 seconds. A beam of red light sweeps over him and the sword.]**

> **FAT-V:** This metal is an ancient metal, found only in a very, very distant part of our galaxy. Once it reaches a certain vibration and temperature, it has the power to tear holes in the fabric of space-time.
>
> **Scott:** Well, I've been hitting all sorts of stuff with it.
>
> **FAT-V:** That would do it, I suppose.
>
> **Scott:** Wait... you mean I don't have to kill monsters to open a portal? I could just whack a rock with it a bunch of times and it would do the trick?
>
> **FAT-V:** I suppose that would work as well, but I don't guarantee it, or recommend it. It is a very delicate procedure. Nevertheless, we at the Faction Against The Void, or FAT-V, would like you to continue what you are doing, and weave a path that links all the worlds in this particular Void.
>
> **Scott:** I have to tell you, I've already made the path you're talking about. I've opened a portal to all seven domes.
>
> **FAT-V** *(laughs metallically)*: Seven!? Haaaa! Here in this Void we have **fifteen** worlds!
>
> **Scott** *(very, very surprised)*: Fifteen?! Oh, great Bob!
>
> **FAT-V:** Now go, and carve the road that will unite us all!
>
> **Scott:** Wait. Who are you?

**[Before anyone answers, a loud swoosh. Cut straight to the Level 8 start text.]**

**Note:** the Faction only knows of **15 worlds**. The campaign has **22**, and the last 7 (Levels 16–22) will be a surprise even to the Faction.

---

### Level 8: THE HOLO FAE GARDEN

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE HOLO PIXIE QUEEN | GLIMMERFAE (four-armed insect folk with wings) | catch the Pixie Queen | reversed controls |

**Start text**
> I don't want to be here anymore. It's too much. I want to go home to my peeps. Wait a second... I suddenly feel kind of lighthearted. Do I smell something sweet? Oh joy, what a glittering marvel this new dome is! I am drunk with life!

**Arrival line**
> **Scott:** What beautiful bug-eyed creatures!

**Natives say**
- "Everything is just wonderful here in our realm!"
- "Most glamorous life we have here."
- "We are very content... except Queen Dealer has stopped our supply of pixie dust."
- "Find the Queen, take her stash and share it with the world."

**Quest: Catch the Pixie Queen**
- **Goal:** chase the **Pixie Queen**. She stays **ahead of Scott** through the level. While she flees she **drops her stash** of pixie dust, and Scott has to **pick it up**.
- **Events:** from time to time she **zaps Scott with her wand**. The level's colors turn **very vivid** for a few seconds, then go back to normal.
- **End of the chase:** at the end of the level, just before the boss arena, the Pixie Queen **disappears**.
- **Done:** Scott picked up the stash. Bonus points after the boss.

**Impediment: reversed controls**
- Each zap also **swaps left and right for 5 seconds**.

**End text**
> Glad to be out of that mess.

---

### Level 9: THE CIRCUIT CRYSTAL CAVES

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE SHARDBACK COLOSSUS | GEMKIN (four arms, third eye) | follow the queen's kisses | crystal spikes, shattering platforms |

**Start text**
> What is this sublime music? So high-pitched, and so in sync with my whole body. Ouch! I cut myself on something sharp.

**Arrival line:** **TODO.** Suggestion:
> **Scott:** Everything in here is either shiny or stabby.

**Natives say**
- "This creature has been mutilated. Yes, you!"
- "Our planet was called The Mine. We are followers of the Crystal Queen."
- "The most beautiful queen in the whole universe. A four-armed, three-eyed, scrumptious thing."
- "She was carried away by a Big Rat that our zappers could not destroy."

**Quest: Follow the kisses**
- **Goal:** find the queen by following clues: **red lip-shaped kisses** she has left on different platforms.
- **Editor:** place the kiss markers along a path.
- **Done:** Scott reaches the queen. She **covers him in kisses**, and he finishes the level with kiss marks on his face (player look). Bonus points after the boss.
- The **Big Rat** is a **mutant** that carried the queen away. It is an in-level creature, not the boss (the boss is THE SHARDBACK COLOSSUS).

**Impediment: sharp crystals and resonance**
- **Crystal spikes** cost a heart when touched.
- The high-pitched music **shatters some crystal platforms on a rhythm**, so the player has to learn the beat.

**End text**
> I smell like the inside of a hedgehog. I need a bath...

---

### Level 10: TECHNO-ATLANTIS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE ABYSSAL JET SQUID | TIDEFOLK (fish people) | catch 10 of 20 falling garbage pieces | underwater, cracking bowl |

**Start text**
> Bloob... I can't breathe... I'm suffocating... bloo bloo...

**Player look:** Scott starts the level with a **bubble bowl** on his head that lets him breathe.

**Arrival line:** **TODO.** Suggestion:
> **Scott:** *(gasp)* Oh... I can breathe! Why does everything taste like fish?

**Natives say**
- "You made funny bubbles when you appeared. We put an oxygen bowl on your head."
- "You have no gills. You need the bubble-face apparatus to breathe."
- "Garbage everywhere! Catch the falling garbage so it doesn't pollute our land."

**Quest: Catch the garbage**
- **Goal:** **20 pieces** of garbage fall from the sky over the course of the level. Catch **at least 10**.
- Garbage that hits the ground **bursts into fragments**.
- **Done:** 10 or more caught. Bonus points after the boss.

**Impediment: underwater physics and a cracking bowl**
- Slower movement, and floaty, swimming jumps.
- Every hit **cracks the bowl**. After **3 cracks**, Scott starts **losing air** (like Level 15).

**End text**
> I feel clean and dirty at the same time. Please, let the next one not be too hot, too cold or too humid.

---

### Level 11: NEON SPELL CITY

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE NEON WYRM | GLOWRUNNERS (cyborgs) | pacifist run | hallucinations |

**Start text**
> Someone puts a heart-shaped pill in my hand. I'm so hungry. I swallow it. Everything lights up... I must have died and gone to that Bob in the sky. The music's not that bad either. Like two frogs arguing.

**Arrival line:** **TODO.** Suggestion:
> **Scott:** Whoa. Everything is... sparkly. And breathing.

**Natives say**
- "Do not hurt our lovely cats."
- "We are a peace-loving community here."
- "Instead of killing... love."

**Quest: Make love, not war**
- **Goal:** don't kill any of the **glitch cats**, the neon alley cats that roam this dome (the boss doesn't count).
- **Done:** zero glitch cats killed when the boss dies. Bonus points.

**Impediment: pill hallucinations**
- The screen **wobbles** and slowly **shifts colors**.
- Some platforms are **fake**, and Scott falls through them.

**End text**
> My mouth is so dry, and my thoughts are all over the place.

**Note:** the "lovely cats" are the **glitch cats**, the dome's creatures, not the natives. The Glowrunners are cyborgs.

---

### Level 12: THE CLOCKWORK SKY CITADEL

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE CLOCKWORK MOUSE KING | COGWRIGHTS (humans with mechanical arms) | stop the wind machine | headwind, metal grit storm |

**Start text**
> Wait, I was here before, right? Sand and wind? They must have had a budget limit on creativity for these domes. Hmm... no. This isn't sand. It's grit, tiny shavings of metal. Even worse.

**Arrival line:** **TODO.** Suggestion:
> **Scott:** Oh no. Not the pants again.

**Natives say**
- "Please help us stop the wind machine."
- "The wind and the grit cut into our bodies."
- "Everything tastes of metal here."

**Quest: Stop the wind**
- **Goal:** switch off the **wind machine**, placed about **two thirds of the way** to the boss.
- **Done:** the wind stops in the whole dome. **The impediment ends**, and bonus points after the boss.

**Impediment: headwind and metal grit storm**
- A **constant headwind** slows Scott when he walks against it.
- **Blowing metal grit** hides parts of the screen.

**End text**
> I have itchy pants and metal grit in my eyelids. Let's go.

**Note:** the wind machine is a **giant clockwork fan** inside the citadel, and it blows **metal grit**, not sand.

---

### Level 13: THE MECH DRAGON KEEP

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE DRAKELING WARLORD | IRONWARDENS (four-armed robots) | gather robot parts | thieving robot birds |

**Start text**
> I see red lights blinking in the distance. The strong smell of iron fills my lungs. I cough.

**Arrival line:** **TODO.** Suggestion:
> **Scott:** *(cough)* Beep boop. Just practicing.

**Natives say**
- "We created robot birds, and it backfired."
- "Now the birds steal our components."
- "Gather the robot components for us, please."

**Quest: Spare parts**
- **Goal:** collect the **parts of a broken robot** scattered around the level.
- **Editor:** place the parts. **15 robot parts** are needed.
- **Done:** 15/15 parts collected. Bonus points after the boss.

**Impediment: thieving robot birds**
- Robot birds **dive and steal** a collected item (a coin or a robot part).
- Hit the bird to get the item back before it flies off screen.

**End text**
> One more day in here and I would have been talking in blips and beeps.

---

### Level 14: THE QUANTUM RIFT

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE VOID KNIGHT | VOIDWALKERS (third eye, glowing eyes, tentacle legs) | free the trapped natives | glitching platforms, time skips |

**Start text**
> My sight is blurry. My being in this dome feels like a coincidence. I am here and not here at the same time. And my sword... it's vibrating. More and more, the deeper I go, like it's humming along with this place. Like it knows where it is.

**Arrival line:** **TODO.**

**Natives say** *(each line trails off, as if cut out of a longer sentence)*
- "...there was a space-time rupture..."
- "...things started disappearing..."
- "...people trapped inside house walls..."
- "...planets trapped inside stars..."
- "...a sword made of our steel..."

**Note:** this is the first hint at where Scott's sword comes from. FAT-V said the metal is "found only in a very, very distant part of our galaxy", and this native line suggests the Quantum Rift is that place. Optionally, the sword could shake visibly (a small sprite jitter) while Scott is in this dome, and harder near the boss.

**Quest: Break them out**
- **Goal:** free the natives **trapped inside blocks of earth**. They work like crates, but they **don't come back** once broken. Scott breaks them with his sword.
- **Editor:** place the trapped natives (earth block + native).
- **Done:** all trapped natives freed. Bonus points after the boss.

**Impediment: glitching platforms and time skips**
- Some platforms **flicker in and out**.
- Every so often Scott is **snapped back** to where he was **2–3 seconds ago**.

**End text**
> What was that, anyway?

---

### Level 15: THE STARWIZARD STATION

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE COSMIC ARCHMAGE | ORBITERS (big-headed aliens) | gather the videos | air timer, camera spotlights |

**Start text**
> Do you ever get the feeling that someone is watching your every move? That's what I sense in this dome.

**Arrival line:** **TODO.**

**Natives say**
- "Please destroy the embarrassing videos of us."
- "The cameras film all the time here. It's unsettling."
- "Sometimes the cameras replay, to everyone, the time I pooped my pants."

**Quest: Delete the footage**
- **Goal:** collect the **videos** scattered around the level.
- **Editor:** place the video pickups. **15 videos** are needed.
- **Done:** 15/15 videos collected. Bonus points after the boss.

**Impediment 1: air timer**
- Scott's air runs out over time. If he doesn't reach the boss in time, he **loses one heart per minute**.
- **Air supply: 5 minutes** (starting value, settable in the editor). After it runs out, Scott loses one heart per minute. Adjust it after a playtest shows how long the level takes.

**Impediment 2: camera spotlights**
- If a camera's spotlight catches Scott, it **"replays" him**: a **ghost copy** of Scott appears and attacks.

**End text**
> Well, that was embarrassing to watch.

---

## 4. Levels 16–22: outline only

These domes don't have story text yet. Each one has its proposed impediment.

| # | Dome | Boss | Natives | Impediment idea |
|---|---|---|---|---|
| 16 | THE ALIEN MOTHERSHIP | THE HIVE QUEEN | GREYLINGS | Tractor beams pull Scott up to the ceiling. Probe drones chase him. |
| 17 | THE SILENT FILM | THE PIE BANDIT KING | SHADEFOLK | Black and white with no sound. The screen goes black for a moment every few seconds (film flicker), and enemies move in jerky frames. |
| 18 | THE RAINBOW OF WEBS | THE PRISM WIDOW | PRISMLINGS | Webs slow Scott or stick him in place until you mash attack. Each web color has a different effect. |
| 19 | THE GIANT'S KITCHEN | THE GREAT HOT PEPPER | CRUMBLINGS | A giant hand or spatula sweeps across the level. Hot stovetop tiles burn Scott if he stands on them. |
| 20 | THE WORLD THAT FALLS UP | THE GRAVITY THIEF | FLOODWATCHERS | Gravity flips at set points or with a switch. |
| 21 | THE CANDY KINGDOM | THE GIANT TEDDY | SUGARKIN | Sticky caramel floors (no jumping) and melting candy platforms. |
| 22 | THE OCTOPUS ROCK CONCERT | THE TENTACLE KING OF ROCK | ROCKLINGS | Platforms move to the beat, and bass drops knock Scott back. |

For each of these, still to write: start text, arrival line, native lines, quest and end text.
