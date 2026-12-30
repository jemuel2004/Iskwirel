/* The keys that switch online accounts on. "Turn on accounts" in README.md shows how to get them.
 *
 * Copy the two values from your own Firebase project and put them between the quotes. You can also paste
 * all lines of its firebaseConfig here: the other ones do no harm.
 * These keys are not secret, because every visitor's browser needs them. What protects the accounts are the
 * passwords and the rules in rules.json. While the keys are empty, Iskwirrel works without accounts.
 */
(function (Isk) {
  'use strict';

  Isk.KEYS = {
    apiKey: '',
    databaseURL: '',
  };
})(window.Isk = window.Isk || {});
