# easy-fight-firefox

Torn userscript that moves the **Start Fight** button and your chosen outcome
(Leave / Mug / Hospitalize) over your weapons on the attack page, so they're
easy to click. It moves and hides buttons, and can change where Continue takes you. You still do every click yourself.

Based on "Newest easy-fight (All-in-one version)" by seintz [2460991], Finaly [2060206],
Anxiety [2149726] and Brother [2590792] (GNU GPLv3).

Changes in this version:
- Works on Firefox (Greasemonkey/Violentmonkey/Tampermonkey): starts at DOMContentLoaded
  instead of waiting for `load`, and falls back to localStorage when `GM_*` isn't available.
- Settings changes apply right away, with no reload.
- Runs on both attack URLs: `loader.php?sid=attack` and `page.php?sid=attack`.
- Works in TornPDA: ignores bad values from PDA's GM shims, won't double-load, and the
  settings panel folds away (tap the ⚔ Easy Fight header; starts folded on phones).
- **After Continue** setting picks where the Continue button takes you: Torn's default,
  target's profile, targets or enemies list, faction, ranked war, home, hospital, gym,
  items, or your own torn.com link.

## Install
Open `easy-fight.user.js` in Tampermonkey/Violentmonkey (or paste it into a new
script in the editor) and save.
Tampermonkey then picks up new versions from this repo by itself.

**TornPDA:** Settings → Advanced browser settings → Manage scripts → **+**, paste the
whole script, and save. It picks up the `@match` lines, so it runs on attack pages.
