/**
 * The campaign's level file (src/campaign/campaignLevels.js): how it's written, so the level editor
 * (editor.html) can save it straight back into the repo. One thing per line (each ledge, coin,
 * monster...), so a change in the editor shows up as a small diff.
 *
 *   const text = Forest.CampaignFormat.toFileText({ version: 1, levels });
 */
(function (Forest) {
  /** Positions are kept to this many decimals (plenty for a level, and a tidy file). */
  const DECIMALS = 3;

  function round(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return value;
    const factor = 10 ** DECIMALS;
    return Math.round(value * factor) / factor;
  }

  /** A deep copy with every number rounded (see DECIMALS). */
  function tidy(value) {
    if (Array.isArray(value)) return value.map(tidy);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, tidy(v)]));
    }
    return round(value);
  }

  /** A level as text: its simple fields on one line each, its lists one entry per line. */
  function levelText(level, indent) {
    const inner = `${indent}  `;
    const lines = Object.entries(level).map(([key, value]) => {
      if (Array.isArray(value) && value.some(entry => entry && typeof entry === 'object')) {
        if (value.length === 0) return `${inner}${JSON.stringify(key)}: []`;
        const entries = value.map(entry => `${inner}  ${JSON.stringify(entry)}`).join(',\n');
        return `${inner}${JSON.stringify(key)}: [\n${entries}\n${inner}]`;
      }
      return `${inner}${JSON.stringify(key)}: ${JSON.stringify(value)}`;
    });
    return `${indent}{\n${lines.join(',\n')}\n${indent}}`;
  }

  /** The whole file, ready to save as src/campaign/campaignLevels.js. */
  function toFileText(campaign) {
    const { levels, ...rest } = tidy(campaign);
    const header = Object.entries(rest).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)},`).join('\n');
    return [
      '/**',
      ' * The campaign\'s levels, in order: each one a world (its look, rules and boss) and a hand-made',
      ' * layout. Made with the level editor (editor.html), which saves this file: edit the levels',
      ' * there rather than by hand. See Forest.Levels.fromLayout for what a layout holds.',
      ' */',
      '(function (Forest) {',
      '  Forest.CampaignLevels = {',
      header,
      '    "levels": [',
      levels.map(level => levelText(level, '      ')).join(',\n'),
      '    ]',
      '  };',
      '})(window.Forest);',
      ''
    ].join('\n');
  }

  /** A short fingerprint of a text (to notice the saved file changing under an editor draft). */
  function fingerprint(text) {
    let hash = 5381;
    for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
    return `${text.length}:${hash}`;
  }

  /**
   * Whether an editor draft ({ levels, savedFingerprint }) holds edits: one that is just the file
   * it was made from has none (and that file may be out of date by now).
   */
  function draftHasEdits(draft) {
    if (!draft || !Array.isArray(draft.levels)) return false;
    if (!draft.savedFingerprint) return true;
    return fingerprint(toFileText({ version: 1, levels: draft.levels })) !== draft.savedFingerprint;
  }

  Forest.CampaignFormat = Object.freeze({ toFileText, tidy, fingerprint, draftHasEdits });
})(window.Forest);
