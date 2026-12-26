// window.probe runs every game frame (~33 ms of game time). t.Player, t.Quests, t.Impediments,
// t.Natives, t.Puzzles are the live objects; t.say(...) logs; t.shot(name) takes a picture.
window.probe = (t, frame) => {
  const p = t.Player;
  p.invulnerableTimer = 5;
  if (frame === 1) t.say('quest', t.Quests.describe(), t.Quests.progressText(), 'x', p.x.toFixed(1));
  if (frame === 60) t.shot('start');
};
