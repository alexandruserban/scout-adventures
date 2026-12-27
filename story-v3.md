# Scott's Journey Through the Domes: Story and Level Design (v3)

This version builds on [story-v2.md](story-v2.md): it keeps the fixed level layout and editor specs, resolves every open **TODO**, fills out Levels 16–22 in full, and punches up the dialog and narration so every dome lands both the comedy and the stakes.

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
| 16 | THE ALIEN MOTHERSHIP | THE HIVE QUEEN | GREYLINGS | big-eyed little greys | smash 6 probe beacons | tractor beams, probe drones |
| 17 | THE SILENT FILM | THE PIE BANDIT KING | SHADEFOLK | monochrome dapper silhouettes | recover 8 cream pies | B&W, no sound, flicker, jerky frames |
| 18 | THE RAINBOW OF WEBS | THE PRISM WIDOW | PRISMLINGS | shimmering spider-silk sprites | collect 7 prism strands | color-coded sticky webs |
| 19 | THE GIANT'S KITCHEN | THE GREAT HOT PEPPER | CRUMBLINGS | tiny biscuit folk | gather 10 pantry crumbs | sweeping spatula, hot stovetop tiles |
| 20 | THE WORLD THAT FALLS UP | THE GRAVITY THIEF | FLOODWATCHERS | upside-down umbrella folk | tether 6 gravity anchors | gravity flips |
| 21 | THE CANDY KINGDOM | THE GIANT TEDDY | SUGARKIN | peppermint-striped villagers | gather 10 sour-lemon drops | sticky caramel floors, melting platforms |
| 22 | THE OCTOPUS ROCK CONCERT | THE TENTACLE KING OF ROCK | ROCKLINGS | headbanging sea urchins | collect 8 golden guitar picks | beat-synced platforms, bass-drop knockback |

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
> **Scott:** *(looking back at the bolted gate)* Great speech, Scott. Really moved the crowd. Right behind my back.

**Events**
- **Scott walks left at the start of the level** (into the left edge):
  > **Scott:** Locked. Of course it's locked. They didn't even slide a goodbye jello under the door.
- **King Thunder Jelly is defeated, and the portal opens:**
  > **Scott:** Well, the giant lightning jelly didn't have groceries... just a hole torn straight through reality. So, pretty standard Tuesday.
- **Scott enters the portal.** Wait a moment before anything else. During the pause a speech bubble comes **from the portal**:
  > **Scott** *(echoing)*: Wait—is this thing one-way?! Echo... echo... oh no—

**End text**
> It felt like being grabbed by both ends and stretched like a blade of grass between two giant fists. Somewhere in the dark, every bone in my body filed a formal complaint. I would have called it "spaghettified," except I still don't know what spaghetti is, and honestly, I'm not sure I'd survive finding out.

**Then:** the world map appears with Level 2 selected.

---

### Level 2: THE CLOUD CANOPY

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GLOOMWING QUEEN | CANOPY FOLK (wings, bird legs) | rescue 5 trapped natives | gusts, vanishing clouds |

**Start text**
> I hit the ground face-first. No warning, no landing pad—just sky, wind, and gravity doing its worst. Cold air whipped across my cheeks, thunder rattled my teeth, and the entire universe smelled aggressively of pigeon.

**Arrival line**
> **Scott:** Am I dead? Is this heaven? Because if heaven smells like wet feathers and bird poop, I'd like to speak to management. Also, who are those schmucks?

**Natives say**
- "Never seen anything walk up here without wings. How do you even stay on the clouds? Pure stubbornness?"
- "You look... terribly bald. Where are your pinfeathers? Are you molting?"
- "Care for a fresh worm? Still wriggling! Wait—why are you gagging?"
- "Please! Five of our flock got blown into the danger zone. Their wings are soaked—they can't fly back!"
- "Mind the puffs of cloud. They look solid right up until they decide they don't know you."

**Quest: Rescue the lost**
- **Goal:** rescue **5 trapped natives**.
- **Editor:** mark which natives on the map count toward the quest.
- **Done:** every marked native has been reached or freed. Bonus points after the boss.

**Impediment: gusts and soft clouds**
- Every few seconds a gust pushes Scott sideways.
- Some cloud platforms sag and vanish **1–2 s** after Scott lands on them, and come back after a while.

**End text**
> Wait a minute. That wasn't just surviving—I actually crossed into another dome. Nobody in the tribe has ever done that on purpose. Wait till the guys hear about this!
>
> ...Actually, no. To dust with those guys. They bolted the gate behind me and probably finished my share of the red jello before my shadow cooled.
>
> Still... standing at the edge of that second portal, my chest felt strangely light. Like something frozen in me just cracked open. Could this awful, terrifying feeling be... hope?

---

### Level 3: THE SUNKEN DUNGEON

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE CINDER GOLEM | GLOOMWARDS (bat people) | rescue the queen | darkness |

**Start text**
> *Swish-swash. Swish-swash.* Water drips somewhere in the dark, slow as a heartbeat. The air is thick, damp, and weirdly warm—like breathing inside someone else's sock. Far ahead, a faint yellowish lamp flickers against wet stone. Naturally, instead of turning around like a sane person, I walk straight toward it.

**Arrival line**
> **Scott:** Ugh! It smells like damp stone, bat guano, and... someone's very old grandfather.

**Natives say**
- "Gob save the Queen! Long live the fuzzy regime!"
- "Shh! Keep your voice down, two-legs—the dark has ears. Mostly ours, actually, which is why you're hurting them."
- "Our radiant, velvety Queen was stolen! Do you have any idea how hard it is to run a dungeon without dramatic leadership?"
- "She's being held by a hideous brute called Malario. Don't let the silly name fool you—he bites."
- "Stay near the lamps if you value your shins. The floor drops off where you can't see it."

**Quest: Save the queen**
- **Goal:** find and free **one native, the Gloomward Queen**.
- **Editor:** place the queen (a single quest native).
- **Done:** the queen is freed. Bonus points after the boss.
- **Malario** is a **mutant** that holds the queen. He is an in-level creature, not the boss (the boss is THE CINDER GOLEM).

**Impediment: darkness**
- The screen is dark except for a **circle of light around Scott** and the **yellowish light sources** (lamps placed in the editor).
- Bats swoop at Scott out of the dark.

**End text**
> Two domes down, four left on my map. Assuming the other four aren't just progressively worse basements. I pulled out my charcoal stub and updated the margins with their real names—if I'm going to die in The Void, at least my cartography will be impeccable.

---

### Level 4: THE SCORCHING DUNES

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE DUNE THORNBACK | DUNE STRIDERS (lizard people with tails) | find 8 spice bags | heat, sinking sand |

**Start text**
> My mouth tastes like a gravel pit. I am sweating from places I didn't realize had sweat glands. And it isn't even dirt—it's sand. Fine, merciless sand. Sand in my boots, sand behind my ears, sand in places no hero's armor should ever allow sand to reach. Every blast of wind feels like an angry oven opening in my face.

**Arrival line**
> **Scott:** *Pfft-ptuh! Ptuuh!* Bob-damn sand! Why is it *crunchy*?!

**Natives say**
- "Greetings, smooth-skin. You look like you're about five minutes away from turning into jerky."
- "Welcome to Abbabis! Try not to breathe too hard; the air is mostly dust and bad decisions."
- "Our spice caravans scattered across the dunes! Find 8 bags before the wind buries them."
- "Without spice, food is just... red. Flavorless, depressing red. You wouldn't understand." *(Scott stares blankly into the camera.)*
- "Stand still on the soft sand and it'll eat you ankles-first. Keep moving, warm-blood!"

**Quest: The lost spice**
- **Goal:** collect **8 spice bags** spread around the level.
- **Editor:** place the spice bags.
- **Done:** 8/8 collected. Bonus points after the boss.

**Impediment: heatstroke and sinking sand**
- A **heat meter** fills while Scott stands in the sun and drains in the shade (under rocks or awnings). When it's full, Scott moves slower.
- **Sinking sand** tiles slowly swallow Scott if he stands still on them.

**Player look:** optionally darken Scott's skin tone at the end of the level ("I got a good tan").

**End text**
> If I never see another grain of sand as long as I live, it'll be too soon. On the bright side, I survived an entire desert, fought a thorny desert monster, and—checking my reflection in the portal—honestly? I got a really good tan.

---

### Level 5: THE FROZEN PEAKS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE FROST BEHEMOTH | FROSTLINGS (four-armed yetis) | collect 15 crypto coins | ice, worse cold |

**Start text**
> Out of the frying pan and straight into the ice-water bucket. My teeth are chattering so hard I'm worried I'll bite my own tongue off. Everything here is buried under blinding white powder. White sand? Freezing, wet, awful white sand! Who designed this place?!

**Arrival line** *(stuffy nose)*
> **Scott:** *Achoooo! Snff—* Great. Just great. I hab a cold.

**Player look:** **runny nose** on, **sneeze** active.

**Natives say**
- "Whoa, buddy, your face is leaking! Should we plug it with snow?"
- "Only two arms? How do you carry groceries, fight a yeti, *and* check the charts at the same time?"
- "Help! Our entire life savings—15 shiny digital coins—went flying when the Big Inflation Monster showed up!"
- "One minute we were going to the moon, next minute our coins were scattered across an icy cliff. Classic market correction."
- "Careful on the blue ice! Once your feet start sliding, only a wall stops you."

**Quest: Recover the crypto**
- **Goal:** collect the **coin symbols** (Bitcoin-like) spread across the map.
- **Editor:** place the coins. **15 coins** are needed.
- **Done:** 15/15 coins collected. Bonus points after the boss.
- The **Big Inflation Monster** is a **mutant**, an in-level creature, not the boss (the boss is THE FROST BEHEMOTH).

**Impediment: ice and the cold**
- **Ice tiles** are slippery, so Scott keeps sliding after you let go.
- The cold raises the **sneeze chance from 20% to 40%** in this dome.

**End text**
> My nose is raw, my toes feel like frozen carrots, and I just spent twenty minutes risking my life to rescue imaginary money for four-armed snowmen. Somehow I feel vaguely dirty after all that, and I can't even explain why.

---

### Level 6: THE MOLTEN CORE

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE EMBER IMP OVERLORD | EMBERBORN (glowing eyes, devil tails) | get 8 contracts signed | fireballs, rising lava |

**Start text**
> Good news: my nose finally thawed out. Bad news: the smell of rotten eggs is so thick I can chew it, and the floor appears to be mostly melted rock.

**Arrival line** *(nervously)*
> **Scott:** Cool, cool, cool. This is fine. Everything is fine. Just a cozy, apocalyptic lava cavern. Let me go chat with those polite-looking fellows with the horns and clipboards.

**Natives say**
- "Welcome, stranger! Do you have a moment to talk about your immortal soul—kidding, kidding, it's just term life!"
- "Our volcano, Glob, is furious because we missed our Tuesday quota. Do you know what Glob does when we miss quota? Look up."
- "Please! Get 8 of our folks to sign their life insurance contracts! They won't sign unless they're actually staring at lava!"
- "Don't mind the soot. Sign here, initial here, and try not to step in the rising magma!"
- "Tell Blob we're trying our best! Wait—is it Glob or Blob? Nobody remembers anymore, just run!"

**Quest: The quota**
- **Goal:** get **8 natives** to sign life insurance contracts.
- **Editor:** choose **which natives will sign**. Only those natives can sign. Put them in danger (near lava or fireballs) so that it makes sense for them to sign.
- **Done:** 8 contracts signed. Bonus points after the boss.

**Impediment: fireball rain and rising lava**
- Glob is angry, so **fireballs** fall at random. Each one casts a **shadow** on the ground a moment before it lands.
- In sections marked in the editor, **lava rises slowly**, so Scott has to keep climbing.

**End text**
> The horned guys ran off waving their signed paperwork at the volcano, shouting about premiums and deductibles. Blob—or Glob—didn't even blink, just kept lobbing boulders of fire like a toddler having a tantrum. Still, if their furious sky-furnace ever calms down, I hope they invite me back for a barbecue. Preferably somewhere with chairs.

**Note:** the volcano is called both **Glob** and **Blob**. The two names are used interchangeably.

---

### Level 7: THE SILENT MOON

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE STAR DEVOURER | LUNARI (hovering cyclopes) | follow the white rabbit, stop the asteroid machine | low gravity, asteroids |

**Start text**
> The moment I stepped through, the air vanished from my lungs—and before I could panic properly, a giant glass fishbowl slammed down onto my head with a polite *clink*. I can breathe again, which is nice, though I definitely look like the galaxy's saddest clown.

**Player look:** Scott starts the level wearing a **space helmet**.

**Arrival line**
> **Scott** *(muffled through the glass)*: Hello? Can anyone hear me in here? Oh great, now I can hear my own breathing.

**Natives say**
- "Whoa! A double-cyclops! Two eyes right next to each other! Is it contagious?"
- "Follow the white rabbit, two-eyes. Don't ask why there's a rabbit on a moon—it's the only one who knows where the off-switch is."
- "The asteroid machine in the sky garden has gone completely haywire! It's raining space rocks on our roofs!"
- "Jump gently, visitor. Gravity here is more of a polite suggestion."

**Quest: Down the rabbit hole... up**
- **Goal:** follow the **white rabbit**. He leads Scott to a **garden up in the sky**, where Scott **switches off the asteroid machine**.
- **Editor:** set the rabbit's path and place the machine.
- **Done:** the machine is off. **The asteroids stop falling**, and bonus points after the boss.

**Impediment: low gravity and asteroids**
- Jumps are **higher and floatier**, and harder to control.
- **Asteroids** fall until the machine is switched off.

**End text**
> Seven domes. That's the end of my map—every scrap of world my tribe even knew existed.
>
> Looking into this portal feels different. What if there's nothing on the other side? What if the Void just spits me out into the cold dark forever? I'm not ready to freeze into a cosmic popsicle. I have so much left to do. I've never even tasted an apple... and I've never kissed a girl.
>
> Well. Only one way to find out. Here goes nothing.

---

### Cutscene: FAT-V (The Faction Against The Void)

**Start text:** none.

**Setting**
- Everything is **black**. Pairs of **eyes** glow in the dark, in different colors and shapes.
- Scott stands in the middle under a **yellow light** hanging from somewhere above. He **can't move**.
- The faction members question him.

**Script**
> **FAT-V** *(deep, metallic voice echoing from everywhere)*: Identify yourself, anomaly. How did you breach this chamber?
>
> **Scott** *(teeth chattering)*: I—I'm Scott! From THE WHISPERING FOREST dome! I swear I didn't break anything—a portal just opened and I walked through it!
>
> **FAT-V:** A portal. *You* opened a portal? How curious. By what arcane mechanism did a forest dweller tear open the Void?
>
> **Scott** *(shrinking slightly)*: Nothing arcane, sir. Just... I hit a giant lightning jelly with my sword until it exploded, and a glowing hole popped open.
>
> **FAT-V** *(suddenly leaning in; several pairs of eyes blink at once)*: Wait. *More* than one? You've opened portals before?
>
> **Scott** *(a tiny bit prouder)*: Six, actually! Seven if you count the space one. I've been hopping from dome to dome looking for food. Mostly we only had red jello back home, so—
>
> **FAT-V:** Enough about gelatin. Raise your blade. Let us see it.
>
> **Scott:** Uh... sure?

**[Scott raises his sword and holds it up for 20 seconds in awkward silence. A thin beam of red light slowly scans him from boots to blade tip and back again. Scott shifts his weight around second 12, then freezes again.]**

> **FAT-V** *(reverent)*: Astounding. This is not iron. This is ancient Rift-metal, forged only in the farthest, strangest reaches of the Void. When struck hard enough to reach resonance—the precise vibration and heat—it slices straight through space-time.
>
> **Scott:** Huh. Well, I *have* been whacking pretty much everything in sight with it.
>
> **FAT-V:** ...Yes. That would achieve the resonance.
>
> **Scott** *(blinking)*: Wait a second. Are you telling me I didn't have to fight giant thunder jellies, fire golems, or a literal space devourer? I could've just stood in my yard and beaten a rock with my sword for twenty minutes?!
>
> **FAT-V** *(clearing a metallic throat)*: Theoretically, yes, though it is a *delicate* metallurgical procedure and we strictly advise against rock-whacking. More importantly, mortal: we are **The Faction Against The Void**—*FAT-V*. And we have a mission for you. Keep doing what you're doing. Carve a path linking every world in this Void.
>
> **Scott:** Oh! Good news then—I'm actually done! All seven domes, connected. You're welcome. Can I go home now?
>
> **FAT-V** *(all the eyes narrow; a dozen metallic voices laugh in unison)*: Seven?! *Haaaa-ha-ha-ha!* Seven is a puddle, little warrior! There are **fifteen** worlds in this Void!
>
> **Scott** *(voice cracking an octave)*: *FIFTEEN?!* Oh, great Bob! I didn't even pack extra socks!
>
> **FAT-V:** Go forth, Scott of the Forest! Forge the road that unites us all!
>
> **Scott:** Wait—who even *are* you people?! Why are you sitting in the dark?!

**[Before anyone answers, a loud swoosh rips the yellow light away. Cut straight to the Level 8 start text.]**

**Note:** the Faction only knows of **15 worlds**. The campaign has **22**, and the last 7 (Levels 16–22) will be a surprise even to the Faction.

---

### Level 8: THE HOLO FAE GARDEN

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE HOLO PIXIE QUEEN | GLIMMERFAE (four-armed insect folk with wings) | catch the Pixie Queen | reversed controls |

**Start text**
> Fifteen worlds. Fifteen! That's it, I quit. I don't want to be a warrior anymore. I want my terrible dome, my squeaky bed, and my bowl of suspiciously jiggly red jello—
>
> Wait. Why am I smiling? What is that delicious sweet smell? Everything here is glowing neon pink and lime green, and suddenly all my problems feel tiny and hilarious! I am drunk on sparkles!

**Arrival line**
> **Scott:** Whoa! Look at those gorgeous, shimmering, four-armed bug-eyed creatures! Hi, new best friends!

**Natives say**
- "Everything is *fabulous* here in the Garden! Don't you just love existing?!"
- "The vibes are immaculate, darling, except... Queen Dealer locked up the entire supply of pixie dust!"
- "She's zipping ahead right now! Catch her, grab whatever she drops, and share the sparkle!"
- "Careful when she waves that wand—it scrambles your lefts and rights like a bad hangover!"

**Quest: Catch the Pixie Queen**
- **Goal:** chase the **Pixie Queen**. She stays **ahead of Scott** through the level. While she flees she **drops her stash** of pixie dust, and Scott has to **pick it up**.
- **Events:** from time to time she **zaps Scott with her wand**. The level's colors turn **very vivid** for a few seconds, then go back to normal.
- **End of the chase:** at the end of the level, just before the boss arena, the Pixie Queen **disappears**.
- **Done:** Scott picked up the stash. Bonus points after the boss.

**Impediment: reversed controls**
- Each zap also **swaps left and right for 5 seconds**.

**End text**
> My teeth hurt from smiling for twenty minutes straight, and my brain still thinks left is right. Glad to be out of that glittery fever dream.

---

### Level 9: THE CIRCUIT CRYSTAL CAVES

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE SHARDBACK COLOSSUS | GEMKIN (four arms, third eye) | follow the queen's kisses | crystal spikes, shattering platforms |

**Start text**
> A high, crystal note hums through the cave, vibrating right inside my ribcage like a tuning fork. It's almost hypnotic—until I lean against a wall and slice my sleeve open. Apparently, the walls here are made of razor blades.

**Arrival line**
> **Scott:** Note to self: everything in this dome is either singing at me or trying to stab me.

**Natives say**
- "Gasp! Look at this poor creature—only *two* arms and *two* eyes! Have you been mutilated?!"
- "Our home was once called The Mine. We serve the Crystal Queen—four arms, three luminous eyes, utterly radiant."
- "A colossal Big Rat dragged our Queen away! Our zappers bounced right off its fur!"
- "Follow her trail! She left glowing red kiss marks on the ledges so a hero could find her!"
- "Listen to the music! When the high note peaks, the crystal platforms shatter right under your boots!"

**Quest: Follow the kisses**
- **Goal:** find the queen by following clues: **red lip-shaped kisses** she has left on different platforms.
- **Editor:** place the kiss markers along a path.
- **Done:** Scott reaches the queen. She **covers him in kisses**, and he finishes the level with kiss marks on his face (player look). Bonus points after the boss.
- The **Big Rat** is a **mutant** that carried the queen away. It is an in-level creature, not the boss (the boss is THE SHARDBACK COLOSSUS).

**Impediment: sharp crystals and resonance**
- **Crystal spikes** cost a heart when touched.
- The high-pitched music **shatters some crystal platforms on a rhythm**, so the player has to learn the beat.

**End text**
> Well... technically I *have* been kissed now. Repeatedly. By a three-eyed, four-armed crystal monarch who smelled faintly of quartz dust and royal perfume. Not quite how I pictured my first romance back on the Moon, and somehow I still smell like the inside of a hedgehog. I badly need a bath.

---

### Level 10: TECHNO-ATLANTIS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE ABYSSAL JET SQUID | TIDEFOLK (fish people) | catch 10 of 20 falling garbage pieces | underwater, cracking bowl |

**Start text**
> *Bloob...* I can't—there's no air—water is rushing up my nose—*bloo-bloo—*

**Player look:** Scott starts the level with a **bubble bowl** on his head that lets him breathe.

**Arrival line**
> **Scott** *(gasping inside his glass bowl)*: Oh, thank Bob, oxygen! Wait—why does my breath taste like salty mackerel?!

**Natives say**
- "You appeared flailing like a drowned sea-cucumber, so we slapped an emergency bubble-face apparatus on your head. You're welcome."
- "No gills, no fins... honestly, how do land-dwellers even survive without drowning in rain?"
- "Watch your dome! Every smack puts another crack in that bowl—three cracks and you're breathing saltwater!"
- "Trash keeps raining from the upper currents! Catch at least 10 pieces before they smash open on our streets!"

**Quest: Catch the garbage**
- **Goal:** **20 pieces** of garbage fall from the sky over the course of the level. Catch **at least 10**.
- Garbage that hits the ground **bursts into fragments**.
- **Done:** 10 or more caught. Bonus points after the boss.

**Impediment: underwater physics and a cracking bowl**
- Slower movement, and floaty, swimming jumps.
- Every hit **cracks the bowl**. After **3 cracks**, Scott starts **losing air** (like Level 15).

**End text**
> Congratulations, I finally got that bath—by spending half an hour dodging soggy tin cans inside a leaking fishbowl while fighting a jet-propelled squid. I feel simultaneously sparkling clean and deeply polluted. Next dome, please: normal air, normal ground, normal temperature. I'm begging you.

---

### Level 11: NEON SPELL CITY

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE NEON WYRM | GLOWRUNNERS (cyborgs) | pacifist run | hallucinations |

**Start text**
> Before I can even blink, somebody in a chrome jacket slaps a glowing, heart-shaped pill into my palm. I'm starving—I haven't eaten since the red jello—so I swallow it without thinking. Instantly, the alleyways explode into electric neon. If I just died and went to Bob's nightclub in the sky, at least the soundtrack slaps. Sounds like two robotic frogs having a philosophical debate.

**Arrival line**
> **Scott:** Whoa. Are those buildings... breathing? And why is that lamppost winking at me?

**Natives say**
- "Peace, analog traveler! Do *not* harm our precious glitch cats—they keep the city's vibes calibrated."
- "We are a harmony-first cyber-commune. Make love, not war, man. Except for that giant neon wyrm at the end—feel free to wreck *that* guy."
- "Some of these platforms aren't actually here, dude. They're just your optic nerve improvising."
- "Whoa, your pupils are the size of dinner plates. Breathe through the wobble!"

**Quest: Make love, not war**
- **Goal:** don't kill any of the **glitch cats**, the neon alley cats that roam this dome (the boss doesn't count).
- **Done:** zero glitch cats killed when the boss dies. Bonus points.

**Impediment: pill hallucinations**
- The screen **wobbles** and slowly **shifts colors**.
- Some platforms are **fake**, and Scott falls through them.

**End text**
> My mouth tastes like copper pennies, my eyeballs feel sunburned, and I just tiptoed past forty holographic alley cats while half the floor wasn't even real. I will never take snacks from a stranger in a cyber-alley again. Probably.

**Note:** the "lovely cats" are the **glitch cats**, the dome's creatures, not the natives. The Glowrunners are cyborgs.

---

### Level 12: THE CLOCKWORK SKY CITADEL

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE CLOCKWORK MOUSE KING | COGWRIGHTS (humans with mechanical arms) | stop the wind machine | headwind, metal grit storm |

**Start text**
> Hold on—did the portal glitch and throw me back to the desert? Roaring wind? Stuff stinging my eyes? Come on, whoever's building these domes must be running out of ideas. Wait... no. That's not sand bouncing off my forehead. It's tiny, razor-sharp shavings of brass and iron. Somehow, this is *much* worse.

**Arrival line**
> **Scott:** Oh no. Not the pants again. Metal dust in the pants is an actual crime!

**Natives say**
- "Watch your footing, flesh-arm! The Great Wind Engine is jammed at full throttle!"
- "This metal grit slices right through our brass plating—and don't ask what it does to eyes!"
- "Everything here tastes like an old spoon! Shut off the giant fan up ahead before we all turn into scrap!"
- "Wait—is that a *wood* handle on your sword? Careful, the gears might get jealous."

**Quest: Stop the wind**
- **Goal:** switch off the **wind machine**, placed about **two thirds of the way** to the boss.
- **Done:** the wind stops in the whole dome. **The impediment ends**, and bonus points after the boss.

**Impediment: headwind and metal grit storm**
- A **constant headwind** slows Scott when he walks against it.
- **Blowing metal grit** hides parts of the screen.

**End text**
> My eyelids feel sandblasted, my boots clank when I walk, and I'm pretty sure I just beat up a giant clockwork rodent in a suit of gears. Let's get out of here before I rust.

**Note:** the wind machine is a **giant clockwork fan** inside the citadel, and it blows **metal grit**, not sand.

---

### Level 13: THE MECH DRAGON KEEP

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE DRAKELING WARLORD | IRONWARDENS (four-armed robots) | gather robot parts | thieving robot birds |

**Start text**
> Red warning lights blink across steel battlements in the dark. Every breath tastes like hot motor oil and iron filings. I cough hard enough to rattle my ribs.

**Arrival line**
> **Scott:** *(coughing)* Beep. Boop. Just blending in with the locals. Please don't disassemble me.

**Natives say**
- "ALERT: ORGANIC INTRUDER. WAIT—NO, YOU LOOK HARMLESS. PROCEED."
- "WE BUILT AUTOMATED ROBO-BIRDS TO GUARD THE KEEP. UNFORTUNATELY, WE ACCIDENTALLY PROGRAMMED THEM WITH MAGPIE INSTINCTS."
- "NOW THE BIRDS STEAL OUR SPARE PARTS RIGHT OUT OF OUR HANDS. RETRIEVE 15 COMPONENTS, PLEASE."
- "IF ONE SWOOPS AT YOUR POCKETS, HIT IT BEFORE IT FLIES OFF SCREEN! DO NOT LET IT ESCAPE WITH OUR KNEECAPS!"

**Quest: Spare parts**
- **Goal:** collect the **parts of a broken robot** scattered around the level.
- **Editor:** place the parts. **15 robot parts** are needed.
- **Done:** 15/15 parts collected. Bonus points after the boss.

**Impediment: thieving robot birds**
- Robot birds **dive and steal** a collected item (a coin or a robot part).
- Hit the bird to get the item back before it flies off screen.

**End text**
> If I'd stayed one more hour in that metal fortress, I'd have started apologizing in binary and greasing my elbows. Also, I have a new lifelong hatred of mechanical pigeons.

---

### Level 14: THE QUANTUM RIFT

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE VOID KNIGHT | VOIDWALKERS (third eye, glowing eyes, tentacle legs) | free the trapped natives | glitching platforms, time skips |

**Start text**
> My vision blurs at the edges, like the whole world is painted on wet glass. Stepping into this dome doesn't feel like arriving—it feels like an accident. I am standing here, and not standing here, in the exact same breath.
>
> And then I feel it at my hip. My sword is shaking. Not from fear—from recognition. The deeper I walk, the louder it hums, vibrating like a struck bell. It knows this place.

**Arrival line**
> **Scott** *(staring down at his buzzing sword)*: Easy, girl... why are you singing? We're not even fighting anything yet.

**Natives say** *(each line trails off, as if sliced out of a longer memory)*
- "...when the first space-time seam tore open..."
- "...whole neighborhoods blinked out mid-sentence..."
- "...some of us trapped inside solid stone and earth..."
- "...moons swallowed inside their own suns..."
- "...only one metal survives the rift... the dark steel of our forge... the sword at your belt..."

**Note:** this is the first hint at where Scott's sword comes from. FAT-V said the metal is "found only in a very, very distant part of our galaxy", and this native line suggests the Quantum Rift is that place. Optionally, the sword could shake visibly (a small sprite jitter) while Scott is in this dome, and harder near the boss.

**Quest: Break them out**
- **Goal:** free the natives **trapped inside blocks of earth**. They work like crates, but they **don't come back** once broken. Scott breaks them with his sword.
- **Editor:** place the trapped natives (earth block + native).
- **Done:** all trapped natives freed. Bonus points after the boss.

**Impediment: glitching platforms and time skips**
- Some platforms **flicker in and out**.
- Every so often Scott is **snapped back** to where he was **2–3 seconds ago**.

**End text**
> Time hiccuped so many times back there I'm not even sure I fought the Void Knight once or three times. And those voices—the way my sword hummed right up until the final blow... Was I never just some forest nobody who got lucky? Wait. No time to spiral. One last world on FAT-V's list, and then maybe—just maybe—somebody finally tells me what's going on.

---

### Level 15: THE STARWIZARD STATION

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE COSMIC ARCHMAGE | ORBITERS (big-headed aliens) | gather the videos | air timer, camera spotlights |

**Start text**
> Have you ever gotten that prickly feeling on the back of your neck—like a thousand invisible eyes are judging how badly you miss a jump? That's the air in this dome. Cold, sterile, and buzzing with hidden lenses.

**Arrival line**
> **Scott** *(waving awkwardly at a blinking security camera)*: Hi, Mom? Please don't broadcast what happens next.

**Natives say**
- "Psst! Hero! Please gather and destroy the 15 security tapes scattered around this deck!"
- "Every camera in this station records 24/7! Even the... private moments!"
- "Last week the Archmage put the jumbotron on loop and played the time I tripped over my cape and pooped my space-pants! *In slow motion!*"
- "Stay out of the spotlights! If a camera locks onto you, the station prints a holographic clone of you just to punch you in the face!"
- "Oh, and the life-support oxygen leaks out in five minutes. Have fun!"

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
> Fifteen worlds. Fifteen guardians. Fifteen ways to die, and somehow I survived them all—even watching my own ghostly clone try to beat me up on live galactic television.
>
> That's it. All fifteen domes linked, just like FAT-V wanted. I can feel the final portal pulling me in. Time to collect my medal, demand a hot meal, and—
>
> Wait. Why isn't this portal taking me back to the dark room? Why is it... *purple*? Wait—why does my head feel so heavy? Everything's going bright white...

---

## 4. Levels 16–22: Beyond the Faction's Map

These seven domes lie beyond the fifteen worlds FAT-V knew about. They use the same layout and conventions as Levels 2–15.

---

### Level 16: THE ALIEN MOTHERSHIP

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE HIVE QUEEN | GREYLINGS (big-eyed little greys) | smash 6 probe beacons | tractor beams, probe drones |

**Start text**
> Cold metal under my back. Blinding white surgical lights right in my face. I can't move—something thin and cold is humming near my ribs, prodding and scanning me while big-eyed little grey figures scribble furiously on glowing clipboards.
>
> I am strapped to an alien medical table. Being *probed*.
>
> And then, all at once, the terrible truth clicks together in my head: the snow-globe domes, The Void, FAT-V, the fifteen worlds—none of it was magic. It was an alien lab experiment! And somehow, by smashing through Level 15, I broke straight onto the mothership itself. Which means *this* is it. The final level. If I get off this table, beat whatever runs this ship, and hijack a portal out of here... I'm finally going home.

**Arrival line**
> **Scott** *(kicking free of the table straps as a probe sparks behind him)*: Hands off the merchandise! Wait—was the ENTIRE Void just one big alien experiment?! Fine! One last boss and I'm going home!

**Natives say**
- "Code seven! Specimen from the Whispering dome just kicked the probe off the tray! Who forgot to double the anesthesia?!"
- "Hey, don't look at us like that—we're just the interns! The Hive Queen makes us log the poking!"
- "Watch the green tractor beams! Auto-retrieval thinks you're still supposed to be on Exam Table 4!"
- "Smash 6 probe beacons along the deck! Scramble the ship's tracking grid and maybe we can all pretend you escaped!"
- "Wait... you have *two* nostrils and *zero* antennae? Adorable. Like a furious, slightly bruised space-pug."

**Quest: Scramble the signal**
- **Goal:** smash **6 probe beacons** placed around the mothership corridors.
- **Editor:** place the 6 destructible beacon objects.
- **Done:** 6/6 beacons smashed. Bonus points after the boss.

**Impediment: tractor beams and probe drones**
- **Tractor beams** sweep or pulse from above, pulling Scott upward toward ceiling hazards when caught.
- **Probe drones** spawn and chase Scott down.

**End text**
> The Hive Queen went down screeching, the surgical alarms are still wailing, and a wide exit portal just tore open at the far end of the bridge.
>
> I did it. I beat the aliens. I broke out of the experiment. Take a deep breath, Scott—home, sweet home is right through this door...

---

### Level 17: THE SILENT FILM

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE PIE BANDIT KING | SHADEFOLK (monochrome dapper silhouettes) | recover 8 cream pies | black & white, no sound, film flicker, jerky frames |

**Start text**
> Okay. This is *not* home.
>
> The moment I hit the ground, every shred of color drains out of my clothes and skin. The music cuts dead. Even my footsteps make no sound at all—just crisp, grainy black-and-white shadows leaping across flickering cardstock rooftops while frantic piano music plays entirely inside my head. Wait... if the aliens were the end of the experiment, *who* is running a 1920s silent comedy?!

**Arrival line** *(rendered like a silent-film title card)*
> **Scott:** *[ "WAIT A MINUTE—THE MOTHERSHIP WAS SUPPOSED TO BE THE LAST LEVEL! WHY AM I IN BLACK AND WHITE?!" ]*

**Natives say** *(also styled like silent-film intertitles)*
- *"HELP! THE PIE BANDIT KING HAS ABSCONDED WITH ALL EIGHT OF OUR FINEST CREAM PIES!"*
- *"MIND THE FLICKER! WHEN THE PROJECTOR BLINKS BLACK, MIND YOUR STEP!"*
- *"STOP TRYING TO SPEAK OUT LOUD! NOBODY CAN HEAR YOU OVER THE PIANO IN YOUR HEAD!"*
- *"CURSES! MY TOP HAT HAS BLOWN AWAY IN TWELVE FRAMES PER SECOND!"*

**Quest: The Great Pie Caper**
- **Goal:** recover **8 stolen cream pies** scattered across the film set.
- **Editor:** place the 8 pie pickups.
- **Done:** 8/8 pies recovered. Bonus points after the boss.

**Impediment: silent-film projector**
- Everything renders in **black and white** with **no sound**.
- The screen **flickers black** briefly every few seconds, and enemies move in **jerky, low-framerate steps**.

**End text**
> Getting hit in the face with a monochrome custard pie shouldn't hurt as much as it did, and yet my nose is still throbbing. I thought escaping the alien mothership meant the ride was over—instead, reality seems to have dropped its keys and started improvising. Whatever is on the other side of this next portal, please just make *sense*.

---

### Level 18: THE RAINBOW OF WEBS

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE PRISM WIDOW | PRISMLINGS (shimmering spider-silk sprites) | collect 7 prism strands | color-coded sticky webs |

**Start text**
> So much for making sense. Color comes crashing back—not gently, but like someone dumped seven buckets of glowing paint straight onto my eyeballs. The air shimmers like a soap bubble stretched between colossal, glittering spiderwebs. After waking up on an alien operating table and fighting a silent-film pie bandit, I didn't think things could get any weirder. Then my boot stuck to a neon cobweb thicker than my arm.

**Arrival line**
> **Scott:** Oh, sure! Alien probes, silent movies, and now I'm glued to a giant rainbow spiderweb! Things are definitely getting weirder!

**Natives say**
- "Careful where you step, heavy-foot! Each color of silk spins a different kind of trouble!"
- "Red webs burn, blue webs freeze, yellow webs bounce, and the white ones won't let go unless you hack yourself free!"
- "The Prism Widow stole one gleaming strand from each of the seven colors! Gather all 7 before the canopy goes gray!"
- "Oh, don't look so squeamish—she's only got eight eyes. That's barely five more than the Crystal Queen!"

**Quest: Reweave the spectrum**
- **Goal:** collect **7 prism strands** (one in each color of the rainbow) hung across the upper and lower webs.
- **Editor:** place the 7 colored strand pickups.
- **Done:** 7/7 strands collected. Bonus points after the boss.

**Impediment: rainbow webs**
- Webs slow Scott or **stick him in place until the player mashes attack** to cut free.
- **Each web color has a different effect** (slow, burn, bounce, snare).

**End text**
> Half my sword is still coated in rainbow cobwebs, and I'm pretty sure I heard an eight-legged boss hiss something personal as she exploded. Two worlds past what I swore was the finale, and the Void isn't winding down—it's losing its mind.

---

### Level 19: THE GIANT'S KITCHEN

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GREAT HOT PEPPER | CRUMBLINGS (tiny biscuit folk) | gather 10 pantry crumbs | sweeping giant hand/spatula, hot stovetop tiles |

**Start text**
> The moment I land, the ground feels suspiciously like polished marble—and towering over me is a wooden spoon the size of a redwood tree. Everything smells like melted butter, cinnamon, and imminent disaster. Either this dome grew ten times bigger, or I shrank to the size of a salt shaker. Seriously—what did those aliens *put* in that probe?!

**Arrival line**
> **Scott:** Okay, nobody panic! I'm two inches tall, that frying pan is the size of a lake, and nothing has made sense since the spaceship!

**Natives say**
- "Keep your head down! When the Giant reaches for the spatula, hit the floor or get flipped like an omelet!"
- "Don't step on the glowing red stovetop coils! We lost Uncle Brioche to medium-high heat last Tuesday!"
- "Please, tall-little-stranger! Gather 10 golden pantry crumbs before the Giant sweeps the counter clean—our village eats for a month on one good muffin!"
- "The Great Hot Pepper is furious in the spice rack! Stay clear of his sneezes!"

**Quest: Midnight snack**
- **Goal:** collect **10 pantry crumbs** scattered across counters, bowls, and shelves.
- **Editor:** place the 10 crumb pickups.
- **Done:** 10/10 crumbs gathered. Bonus points after the boss.

**Impediment: giant kitchen hazards**
- Periodically, a **giant hand or spatula** sweeps across the level, forcing Scott to jump or duck into cover.
- **Hot stovetop tiles** glow red and burn Scott if he stands on them.

**End text**
> I just defeated a flaming, sentient chili pepper the size of a barn while dodging a colossal frying spatula. At this rate, the next dome will probably be inside a giant sock. At least I grabbed a crumb the size of a sofa cushion—which officially solves the red-jello crisis if I ever find home.

---

### Level 20: THE WORLD THAT FALLS UP

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GRAVITY THIEF | FLOODWATCHERS (upside-down umbrella folk) | tether 6 gravity anchors | gravity flips |

**Start text**
> At this point, waking up strapped to an alien medical table feels positively normal and nostalgic. Because before my boots can even touch the grass here, the grass decides *up* is the new *down*. Pebbles drift past my ears like slow rain. Trees grow downward from a sky-floor far above. My stomach does a crisp backflip and officially resigns.

**Arrival line**
> **Scott** *(hanging upside down by sheer panic)*: Okay! Up is down! Down is up! Sure! Why not?!

**Natives say**
- "Hold onto your hat—and your ankles! The Gravity Thief broke the horizon again!"
- "When the air hums purple, gravity flips! Wait until you're standing under a roof before it kicks in, unless you fancy falling into the clouds!"
- "Tether 6 gravity anchors before our whole town drifts into the stratosphere! My cousin's porch is already orbiting the spire!"
- "Careful! Don't swallow your own spit while inverted. Bad manners."

**Quest: Nail down the sky**
- **Goal:** hit or activate **6 gravity anchors** placed across floor and ceiling routes.
- **Editor:** place the 6 anchor switches/targets.
- **Done:** 6/6 anchors tethered. Bonus points after the boss.

**Impediment: gravity flips**
- **Gravity flips** at set trigger points or via switches, sending Scott walking along ceilings and reversing jumps.

**End text**
> Walking out of a dome where gravity changes its mind every ten seconds leaves you deeply suspicious of solid ground. I caught myself gripping the floor of the portal with both hands just in case.

---

### Level 21: THE CANDY KINGDOM

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE GIANT TEDDY | SUGARKIN (peppermint-striped villagers) | gather 10 sour-lemon drops | sticky caramel floors, melting candy platforms |

**Start text**
> Probed by aliens. Slapped by monochrome pies. Glued to neon cobwebs. Shrunk in a kitchen. Dropped into the sky. And now the air hits me like opening a bakery furnace made of pure frosting—pastel gumdrop hills, licorice bridges, and rivers of warm caramel stretching to the horizon. Either I never left that alien operating table and my brain is melting... or the Void itself is having a fever dream.

**Arrival line**
> **Scott:** Wait... everything here is edible?! Nobody tell my tribe—they'd chew through the dome wall in five minutes.

**Natives say**
- "Sweet greetings, sugar-free traveler! Watch out for the caramel puddles—they'll glue your boots down so hard you can't jump!"
- "Those peppermint ledges are delicious, sure, right up until they melt out from under your heels!"
- "Please, find 10 sour-lemon drops! Everything in this kingdom is so aggressively sweet we've all forgotten what normal food tastes like!"
- "Don't let the Giant Teddy's button eyes fool you! He hugs at three thousand pounds per square inch!"

**Quest: Cut the sweetness**
- **Goal:** collect **10 sour-lemon drops** hidden across the caramel traps and melting ledges.
- **Editor:** place the 10 drop pickups.
- **Done:** 10/10 drops collected. Bonus points after the boss.

**Impediment: caramel and melting sugar**
- **Sticky caramel floors** prevent Scott from jumping while standing in them.
- **Melting candy platforms** dissolve a short time after Scott lands on them.

**End text**
> Turns out you *can* have too much sugar. My teeth vibrate, my cape is sticky enough to catch passing flies, and I just fought an enormous murderous teddy bear to the death. Still—one of those sour-lemon drops in my pocket tastes like actual sunlight. Almost as good as I imagine an apple would be.

---

### Level 22: THE OCTOPUS ROCK CONCERT

| Boss | Natives | Quest | Impediment |
|---|---|---|---|
| THE TENTACLE KING OF ROCK | ROCKLINGS (headbanging sea urchins) | collect 8 golden guitar picks | beat-synced platforms, bass-drop knockback |

**Start text**
> If you had told me back on that alien medical table that six portals later I would be standing in front of an eighty-foot octopus shredding four double-neck electric guitars at once, I would have begged the little grey guys for a stronger dose of anesthesia. The twenty-second dome doesn't greet me—it *assaults* me with a wall of distortion loud enough to part my hair. Somehow, past the edge of reason, past the end of every map, the universe decided to throw one final encore.

**Arrival line**
> **Scott** *(shouting over the distortion)*: WHAT?! AN OCTOPUS ROCK CONCERT?! FINE! SURE! LET'S JUST GO WITH IT!

**Natives say**
- "WELCOME TO THE MAIN STAGE, LITTLE DUDE! FEEL THE BASS IN YOUR SPLEEN!"
- "RIDE THE PLATFORMS ON THE BEAT! ONE-TWO-THREE-JUMP! DON'T BLINK ON THE BASS DROP OR IT'LL BLAST YOU INTO THE CHEAP SEATS!"
- "THE TENTACLE KING DROPPED 8 GOLDEN GUITAR PICKS ALL OVER THE RIGGING! SNAG 'EM BEFORE THE ROADIES DO!"
- "THIS IS THE FINAL ENCORE OF THE VOID, HERO! MAKE IT LEGENDARY!"

**Quest: Backstage pass**
- **Goal:** collect **8 golden guitar picks** scattered across the concert rigging and speaker towers.
- **Editor:** place the 8 pick pickups.
- **Done:** 8/8 picks collected. Bonus points after the boss.

**Impediment: rhythm stage and bass drops**
- **Platforms move to the beat** of the music.
- Periodic **bass drops** send out shockwaves that knock Scott backward.

**Events**
- **The Tentacle King of Rock is defeated, and the final portal opens:**
  > **Scott** *(panting, grinning through the ringing in his ears)*: Twenty-two guardians. Fifteen worlds, an alien probe, a silent movie, a giant octopus... and not a single bowl of red jello in sight.

**End text**
> When the final portal spat me out, there were no surgical lights. No eyes glowing in the dark. No snow globe walls. Just real grass under my boots, a real sky overhead, and a cool breeze that didn't taste like sand, sulfur, or mackerel.
>
> Somewhere behind me, the twenty-two domes sit stitched together like a wild, impossible quilt across The Void—connected now, trading air and music and stories instead of sitting alone in the dark. Even the weird ones. *Especially* the weird ones.
>
> As for my tribe? They probably still think I died three feet outside the gate. Maybe I'll go back and knock someday, carrying a giant kitchen crumb, a handful of sour-lemon drops, and a story nobody will believe.
>
> Right after I find out what an apple tastes like.
