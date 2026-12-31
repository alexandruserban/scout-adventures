/**
 * Which build this is, for the corner of the main menu. The phone app's copy of this file is filled in
 * by tools/buildApk.js: the number is how many commits the game had, so it goes up with every change.
 * Here (played in a browser, straight from the folder) there is none.
 */
(function (Forest) {
  Forest.Build = Object.freeze({ number: null, date: '' });
})(window.Forest);
