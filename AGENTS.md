# Working on Hannah's piano

A piano-practice app Behdad is building for Hannah, his 10-year-old
niece, who plays the piano and asked for it. It is mostly for a tablet
held in landscape: design for that screen and for touch first, and treat
phones and desktops as secondary.

What she asked for:

- **Both hands shown** as a piece is played: the keys to press light
  up, one color for the left hand and another for the right, with
  finger numbers.
- **Two modes:** the app plays the notes, or the app stays silent and
  she plays along on her real piano.
- **A play-along view,** like the generated piano videos: notes fall
  toward the keys and land as they're due.
- **Sheet music:** she already reads notes, so the notes page shows the
  song on a staff.
- **Cats jumping on the keys,** which she can turn on or off: each
  *finger* has its own cat, which jumps onto the key that finger plays as
  the note sounds. Hannah chose their flowers: 1 (the thumb) a sunflower
  (aftabgardan), 2 a lily (soosan), 3 a rose (roz), 4 a hyacinth
  (sonbol), 5 a tulip (laleh); the same five cats for both hands. A key
  she taps herself in a song gets a plain cat with no flower; on the
  piano, with no song, the five flowered cats take turns. The rest of how the
  cats look is still a placeholder: don't invent it.
- **Choose a song** from a built-in starter set: simple melodies, Western
  and Iranian, from public sources, rated by difficulty. Free to use where
  the app is hosted (North America): traditional tunes, composers long
  dead, and Iranian songs written and first published in Iran (Iran has
  no copyright relations with the US or Canada). Not songs first
  published outside Iran, such as diaspora releases. Transcribe them
  from a source, not from memory: she plays and will hear a wrong note.
  How to add one, step by step (what may go in, sources, the format,
  the tools and checks): SONGS.md.
- **Later, optional:** listening to her play through the microphone and
  scoring it. If it's built, what the microphone hears is processed on
  the device only: never recorded, stored or sent anywhere.

The app is in **English**, Iranian songs included (titles
transliterated, with their meaning in English): it should help Hannah
learn English too. Three exceptions: an Iranian song shows its Persian
title too, as a second line under the English one; its words (lyrics)
are in Persian, as sung; and, a setting, the note names can be in
Persian (دو ر می), as they can in solfège (Do Ré Mi).

Anything beyond this is still to be settled: ask before assuming.

## How Behdad likes to work

- **Push often.** The live version gets tried on a tablet right after.
- **No pull requests.** Commit on main; the commit messages are the
  record, so say what changed and why, in prose.
- **Commit only what belongs to the change:** `git add` the files by
  name, never `git add -A`.
- **Test before shipping.** Ship only once the checks pass; a script
  that tests what's staged and then pushes works well.
- **The deploy command stays out of the repo** (it's in local git
  config); don't write deploy details into any file here.
- **Web is enough:** a static site (HTML, CSS, ES modules), no build
  step, no server unless one is asked for. No app stores.
- **Any browser you start runs muted** (`--mute-audio`): someone may be
  using the same machine. For a piano especially.
- **Keep DESIGN.md (once there is one) about how things are now and
  why,** not their history.
- **Show before shipping** anything visual: a screenshot, then wait for
  "ship it".
- **Children may use this:** no outside requests with their data.
- **No accessibility markup:** a visual app (a piano for Hannah: notes
  on a staff, keys that light up), not an accessible one; no `aria-*` or
  `role` attributes, none added and none kept; no Tab stops or focus
  rings (Tab does nothing). A `title` on an icon button is fine.

## Look

Match behdad.org, as ~/eneri does: its `style.css` tokens copied into
this repo's CSS, not linked, so the app stays self-contained.

- Colors: accent `#c84e4e` (hover/dark `#843542`, links `#ad4141`), page
  `#fef7f7`, white card with a soft shadow, ink `#333`, radius 8px.
  The full set of tokens is at the top of ~/eneri/css/app.css.
- Fonts (Google Fonts): PT Sans for text, Anton for titles, Aleo (a
  slab: Playfair Display was too pointy) for headings.

## Shipping

Live at https://behdad.org/hannah/ (GitHub: behdad/hannah; the server
pulls it).

- Ship with a `scripts/ship.sh` adapted from ~/eneri/scripts/ship.sh: it
  tests exactly what's staged in a scratch worktree, and only then
  commits, pushes and deploys. Use `hannah.deploy` where it says
  `eneri.deploy`, and this project's own checks in place of Eneri's.
- The deploy command is in `git config hannah.deploy` (local to this
  checkout, already set). Don't copy it into any file.
- Cache-busting `?v=` hashes on CSS/JS links, as in ~/eneri/scripts/bust.mjs.
