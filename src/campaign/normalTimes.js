/**
 * How many seconds each spot (3 steps, see Forest.PlayLog) of a level normally takes, by the level's
 * name: only the time beyond it counts as difficulty in the level report. Written by
 * tools/normalTimes.js from an exported report; a level that isn't here uses the report's own guess.
 */
(function (Forest) {
  Forest.NormalTimes = {};
})(window.Forest);
