# Adding songs

How a song gets into HANNAH, as things are now. The rules come
from AGENTS.md (what may go in, English with three Persian exceptions,
how Behdad likes to work); how the app shows a song is in DESIGN.md.
The songs are in `js/songs.js`.

## What may go in

Songs free to use where the app is hosted, in North America:

- **Traditional tunes.** No composer, or one long lost: Hot Cross Buns,
  Arirang, Shekar-e Ahoo. Say where from: "Traditional (Fars, Iran)".
- **Composers long dead.** In the US, a work is free once it was
  published more than 95 years ago (in 2026, published in 1930 or
  before). In Canada it's free if its authors died in 1971 or before
  (the term became life + 70 in 2022, and not for works already free).
  A song needs both. Check the composer's, and the lyricist's, death
  year and the first publication, and write them down: "Ricordi, 1904;
  Monti died in 1922", "Published 1914, so public domain in the US".
- **Iranian songs written and first published in Iran.** Iran has no
  copyright relations with the US or Canada, so these are free there,
  however recent. What counts is where the song was first published,
  not where its authors live now: Morgh-e Sahar was first performed and
  recorded in Tehran in 1927, though Neydavud died in San Francisco;
  Tavalodet Mobarak was written in Iran in 1970 by Rohani, who later
  lived abroad. Evidence: Persian Wikipedia (dates, first release),
  IRIB (the TV series a title song comes from), an Iranian film or
  label, a book published in Iran. A song first published outside
  Iran, such as a diaspora release from Los Angeles, is out, and so are
  words first published outside Iran.

Words are checked the same way as the tune: a free tune can have words
that aren't (Arirang's English words), and an arrangement belongs to
its arranger. Keep a source's left hand only if the source itself is
free (an old edition, or one published in Iran); otherwise the left
hand is ours.

Iranian songs are ones that play on a piano: no quarter-tones. If a
source writes a koron or a sori, leave that part out or leave the song
out. Morgh-e Sahar is the one exception (Behdad): it's there to its end,
with its korons, which only the app plays (DESIGN.md, Songs). Another
song with korons is for him to decide.

When it's unclear, it stays out until it's settled; write it under
"Held back" below.

## Sources

- **Notated only:** a score, an ABC, MusicXML, an old edition, a sheet
  on Wikipedia or Commons, a book page. Never from memory and never by
  ear: Hannah plays, and hears a wrong note. A recording can settle
  which of two written versions is the one sung, not a note by itself.
- **Two sources that agree** are best, compared bar by bar. Where they
  differ, say which was followed and why (the majority, the older
  edition, the one matching a parallel phrase). With one source, say
  so, and the confidence drops.
- **Free to look at.** A free preview of a paid sheet (Notdoni's) may
  be used for what it shows, and no further: Madreseh-ye Mooshha has
  the 10 bars the previews show. When only a paid source has the rest,
  don't buy it and don't guess: hold the song, or its missing part.
- Iranian songs are usually on Notkade (free sheets) and Notdoni
  (previews), with Persian Wikipedia for who wrote it, and when.
  Western ones: abcnotation.com, Mutopia, IMSLP, Wikipedia's scores,
  Wikimedia Commons. Czech ones: Czech Wikisource, which has whole
  songbooks in notation, with their words (Erben's of 1864, Vorel's of
  1912, Wünsch's of 1922) and a newer one, Náš poklad (editions of 1951
  and 1983: its tunes and words where they're traditional, not its piano
  parts). The same song in two of them is two sources.

### What to write

`sources` lists them, the main one first: what it is, by whom, its key
and metre, and where (`{ name: "Gole Pamchal, piano, arr. Rasul
Yousefi, A minor, 3/4, with left hand (Notdoni preview)", url: "https://…" }`).
Sources for the history (Wikipedia on the song or its composer) go
after.

`transcription` is prose, read by the next person who wonders about a
note. Look at a few songs in `js/songs.js` (Gol-e Pamchal, Waltzing
Matilda, Für Elise, Morgh-e Sahar). In this order, as far as it
applies:

1. What it is, and why it's free: the dates and places that decide it.
2. Which source the notes are from, its key and metre, and how the
   others compare: where they agree, where they differ and what was
   followed.
3. What was changed: moved to another key or octave (from what, and
   why: "moved up a fifth to D minor so the right hand sits around
   middle C"), ties merged, grace notes and ornaments left out, repeats
   written out, a 2/4 written as 4/4, sections left out and why.
4. For an Iranian song, quarter-tones: none, and the evidence (a plain
   key signature, no koron anywhere). (In Morgh-e Sahar: which bars, and
   who says so.)
5. What's ours: the left hand (or whose it is), the fingering (the
   positions and shifts), the tempo if no source gives one, an ending.
6. How sure: "Confidence: high", or by part ("high for the verse,
   medium for the refrain"), and what's left out.

## A song's fields

Each song is an object in `SONGS`, with its fields in this order
(`FIELDS` in `scripts/add-songs.mjs`; `npm test` fails on any other).

- `id`: lowercase words and hyphens (`gol-e-gandom`). It's in shared
  links (`#/play/<id>`), so it never changes once shipped.
- `title`: in English letters only. A Western song by its usual English
  name, or by its own where that's how it's known (Frère Jacques). An
  Iranian song by its usual transliteration (`Gol-e Gandom`,
  `Khune-ye Madarbozorge`: `-e` for the ezafe, `-ye` after a vowel, and
  none where it isn't sung: `Yek Gol-e Sayeh Chaman`), never in Persian letters.
- `titleFa`: an Iranian song's title in Persian letters, as its sources
  write it (a zero-width non-joiner where they have one: مدرسه موش‌ها).
  Only for Iranian songs; required for them.
- `meaning`: the title in English, for a title that isn't English
  (Iranian songs, required; Kalinka, Sur le pont d'Avignon).
- `composer`: who and when, in English letters: `Traditional (Fars,
  Iran)`, `Hassan Radmard (music), Shokat Malek Jahanbani (words),
  before 1974`, `W. C. Handy (1914)`. It's searched. Only what's
  known: no year when there's none (not "year not established"), and
  doubts about who or when go in `transcription`, not here.
- `origin`: `iranian`, `czech`, `german`, or `western` for all the
  rest: the Korean, Japanese and Russian songs are `western`. A
  composer's songs go by where they were from (Dvořák is `czech`, Bach
  and Schumann `german`; Mozart, an Austrian, and Handel, who became
  English, `western`), a traditional tune by where it's from.
- `style`: one of the styles below. An Iranian song has one too
  (Tavalodet Mobarak is `holiday`).
- `level`: 1 to 5 (below).
- `added`: the day it was added, as `2026-12-20`: a record (the list
  doesn't show it). `scripts/add-songs.mjs` sets it to today and
  keeps it when a song is changed.
- `tempo`: quarter notes a minute, whatever the metre: Morgh-e Sahar's
  dotted quarter = 65 in 6/8 is `98`. The source's, or ours (say so).
- `time`: `[3, 4]`, `[6, 8]`, `[2, 2]`. Beats are quarter notes, so a
  6/8 bar is 3 beats and a 2/2 bar 4.
- `key`: the key signature: sharps as a positive number, flats as a
  negative one, `0` for none; a minor key by its signature (A minor 0,
  D minor -1). It draws the signature and decides which accidentals the
  sheet music shows, and the chord names go by it (`js/chords.js`). It
  doesn't change any pitch.
- `pickup`: the beats before the first full bar (`1` for one quarter),
  `0` for none. The last bar may then be short by as much.
- `right`, `left`: the two hands (below). A song for the right hand
  only has `left: ""`, and then no chord names.
- `sources`, `transcription`: above.
- `lyrics`, `lyricsSource`: the words, if any (below).

### Notes

A hand is one string of tokens, `|` between bars (`js/music.js`,
`parseHand`):

- `E4:1:3`: PITCH:BEATS:FINGER. E above middle C (C4 is middle C), one
  beat (a quarter note), third finger.
- Pitches are written as sounded, with their accidental every time:
  `F#4` in G major too (the `key` doesn't add it). `#`, `b`, `##`, `bb`; and `k`, a koron
  (`Ak5:1:0`): on its own, not in a chord, and its finger 0, as only
  the app plays it.
  Spell them as the source does (`Bb`, not `A#`, in F): the note names
  shown on the keys and the staff follow the spelling.
- `C3+E3+G3:4:5+3+1`: a chord, one finger for each pitch in the same
  order, no finger twice.
- `r:1`: a rest.
- Beats a note can have (what the sheet music draws): 6, 4, 3, 2, 1.5,
  1, 0.75, 0.5, 0.375, 0.25, 0.1875, 0.125. A rest filling a whole bar
  may be any length.
- There are no ties and no triplets. A note tied within a bar becomes
  one note when its length can be drawn (Two Guitars); a note held over
  the bar line stops at it, or is drawn as a shorter note and a rest
  (Csárdás: a half note and an eighth rest for two and a half beats). A
  triplet turn is written as an eighth and two sixteenths (Arirang).
  Say so in `transcription`.
- Every bar adds up to the time signature, and both hands have the same
  number of bars.
- Ranges: right hand F3 to C7, left hand E1 to G4. Keep a melody near
  middle C to C6 and a bass around C3 where the source allows: move the
  song to another octave or key if needed, and say so.

### Fingering

1 is the thumb, 5 the little finger, in both hands. Fingering is what
Hannah is learning, so it's on every note.

- Think in five-finger positions: right hand thumb on C4 plays C D E F
  G with 1 2 3 4 5; left hand in C position plays C3 to G3 with 5 4 3
  2 1. Say in `transcription` which positions the song uses ("a
  D-E-G-A-B hand, thumb on D").
- Move the hand where there's time: at a rest, a long note, a phrase's
  end. In a run, the thumb passes under (going up in the right hand)
  or a finger crosses over the thumb (going down); in the left hand,
  the other way round.
- A repeated note keeps its finger; a step up or down normally changes
  finger.
- Where the source prints fingering, follow it and say so (Dokhtar-e
  Boyer-Ahmadi's first phrase); otherwise the fingering is ours.

### Words

`lyrics` is the song's words as sung, one token for each right-hand
note (a chord is one note, a rest none), bars split by `|` as in the
notes (`parseLyrics` in `js/music.js`):

- `Twin- kle`: a syllable ending in `-` goes on in the next one.
- `_`: a note with no new word (a held syllable, or a note between
  lines; an introduction is all `_`).
- `‿` joins two words sung on one note: `on‿the` (Camptown Races).
- English songs in English, or in the original where it's in Latin
  letters and that's how children sing it (Frère Jacques, La Cucaracha,
  the Czech songs).
  Iranian songs in Persian, as sung, spoken forms included (`یه روز`),
  with vowel marks where they help (`عَ- رو- سَ- کِ`). Split Persian
  syllables are joined on screen by themselves.
- In today's spelling, every mark in its place. Old songbooks have
  endings that read as mistakes now: Erben (1864) and Wünsch (1922)
  print *svy*, *Kutny*, *my* for svý, Kutný, mý, and *koudelníků* for
  koudelníkův. Check them against a printing of our time, and say in
  `lyricsSource` what was changed.
- Happy Birthday sings "Han- nah", where its sources leave a blank.

`lyricsSource` says where the words came from (with a link) and where
their fit to the notes came from: best a sheet that prints the
syllables under these very notes; failing that, the count ("13
syllables for 13 notes: one fit"). Which verse, what's left out, and
how sure. Words need a source as the notes do: a song with no source
for words that fit its notes has none.

### Levels

The level is given by hand (DESIGN.md):

1. One hand in a five-finger position.
2. One hand with a shift or some eighths, or a very simple left hand
   (a held note or chord a bar).
3. Both hands, the left hand single notes or held chords.
4. Both hands with more rhythm, accidentals or shifts, a bass-and-chord
   left hand (oom-pah), or chords in the right hand.
5. The hardest here.

Within a level the songs are ordered by `difficulty()` (`js/music.js`):
notes a second in each hand, the left counting more, leaps, black keys,
chords, length. Nothing to set: `node scripts/show-song.mjs ID` prints a
song's difficulty beside the range of the others at its level. One far
outside that range is probably at the wrong level, unless it's short and
one quick pattern (Madreseh-ye Mooshha, Hungarian Rhapsody No. 2): the
score counts notes a second, and the tempo can be slowed to learn it.

### Chord names

They're worked out from the notes (`js/chords.js`): there's no field
for them. Look at them on the sheet music once the song is in: a chord
name that looks wrong can mean a wrong note, or the wrong `key`
(or just a hard bar for the guess).

## Styles

Now: `children` (Children's songs), `folk` (Folk and popular),
`classical`, `holiday` (Holidays), `rag` (Rags and blues).
Iranian, Czech and German aren't styles but origins, each with its own
colour and its own choice in the menu, and a song of theirs is in its
style's choice too. A kind shows in the menu once a song has it.
A people isn't a kind (no "Romani"): Dark Eyes is `folk`, Liszt's
rhapsody `classical`, and the composer line says whose a tune is.

A new style is Behdad's call (ask first). It takes:

- its name in `STYLES` (the menu) in `js/app.js`;
- its colour in `css/app.css`: a `.cat-<style>` rule (`--cat`,
  `--cat-ink`, `--cat-bg`) and an `html.dark .cat-<style>` one;
- its name in the list of styles in `test/songs.mjs`;
- DESIGN.md's list of kinds and their colours.

A new origin takes the same, and its name in `PLACES` in `js/app.js`;
in `test/songs.mjs` it goes in the list of origins.

## Where songs are kept

`js/songs.js`: one array, `SONGS`, after a comment. The songs are in
order of level, then Iranian before the others, then title; their fields
in the order above. `npm test` checks the order, and
`node scripts/add-songs.mjs` (with no file) puts it right.

## Adding a batch

1. Transcribe into a JSON file outside the repo (a scratch folder): a
   list of songs, each with all its fields as above (`added`, `left`,
   `key` and `pickup` may be left out). Words for songs already in go in
   a file of their own, by id:
   `{ "twinkle-twinkle": { "lyrics": "…", "lyricsSource": "…" } }`.
   Helpers working in parallel can each write one file; read their
   `transcription` and their sources before taking their word for it,
   most of all on the rights.
2. `node scripts/show-song.mjs batch.json` checks the words of every
   song in the file; `node scripts/show-song.mjs batch.json ID` shows a
   song bar by bar, each note with its finger and its syllable, to read
   it over against the source. Both work on the file before it's in.
3. `node scripts/add-songs.mjs batch.json [more.json …]` puts them into
   `js/songs.js`, in order. A song already there (the same id) keeps
   what the file doesn't give. It stops, writing nothing, on a field it
   doesn't know (a helper's `notes`: that's `transcription`).
4. `npm test`: every note parses; bars add up (the pickup too); both
   hands have the same bars; fingers are 1–5, different in a chord;
   notes in the hands' ranges and drawable; known fields only; a style,
   an origin, a level, a key, a tempo and a time that make sense; an
   `added` day; sources with https links and a `transcription`; an
   Iranian song's `titleFa` and `meaning`, and no Persian in the title,
   meaning or composer; words that fit the notes, Persian for Iranian
   songs and only for them, with a `lyricsSource`; the songs in order.
   Then `node scripts/check-fingering.mjs ID` (or `--songs` and a copy):
   from note to note in each hand, where there's no time to move it,
   the same finger on two notes, fingers crossing other than the thumb
   under or over, reaches too wide for a child's hand, chords out of
   order; warnings for the milder ones. Mend every error, unless the
   source prints that fingering (Burgmüller's thumb sliding A to G♯ in
   the Arabesque's bar 18 stays); a fingering from a source is kept as
   printed, and the `transcription` says which bars.
5. Look at it: `npm run shot -- DIR ID` makes screenshots (the song
   list, the play-along view and the sheet music) in a headless Chrome,
   muted, at a tablet's 1180×820; `HEIGHT=3000 npm run shot -- DIR ID`
   makes the window tall enough for the whole of a 40-bar song's sheet
   music in `DIR/sheet.png`, to compare with the source bar by bar. Or
   `npm run serve` and open `http://localhost:8650/#/play/ID?view=sheet`
   in a browser started with `--mute-audio`.
6. `npm run playtest` (`node scripts/playtest.mjs`) plays every song in
   both views and checks the keys, the cats and the sheet music; it
   ends with "All good".
7. Ship as AGENTS.md says: `git add js/songs.js` (and any other file
   that belongs, by name), then `scripts/ship.sh "…"`, which runs all
   the checks on what's staged. The commit message says, in prose,
   which songs and from what sources, and anything held back.

## Held back, and why

So nobody adds them again without settling what stopped them:

- **The House of the Rising Sun**: the only free-looking notated source,
  Georgia Turner's version in John A. and Alan Lomax's *Our Singing
  Country* (1941), was renewed in 1968 (R448629, by Alan Lomax; Catalog
  of Copyright Entries 1968, books, p. 2806), so it's protected in the
  US through 2036; in Canada the Lomaxes' part (the words as combined)
  through 2072. The familiar tune is the Animals' (1964) and the
  arrangements before it, all protected. Not in; look again in 2037.
- **Sari Gelin's Persian words**: the tune is in, with no words; that
  the Persian words ("Damankeshan") were first released in Iran isn't
  confirmed.
- **Words for Gol-e Gandom, Jan-e Maryam and Dokhtar-e Boyer-Ahmadi**:
  the songs are in, with no words; no source has words that fit these
  notes.
- **Words for Soltan-e Ghalbha**: the app has only its instrumental
  waltz theme, not the sung verse.
- **Words for Arirang, Sakura Sakura, Korobeiniki, Kalinka and Mo Li
  Hua**: no English words in the public domain.
- **The rest of Madreseh-ye Mooshha**: the app has its first 10 bars.
  The free previews stop at bar 15; the full sheets are paid (Notdoni:
  Taranom Ezati's 39222–39227, F.B.120's 39228).
- **Gol-e Pamchal's quarter-tone**: it's in avaz-e Dashti, which may
  have one, but neither source writes one, so the app plays it as they
  print it. Change it only with a source that shows a koron. Its third
  strain is only in a cut-off preview, and the ending is ours.
- **Morgh-e Sahar** is in, to the end of its first part (95 bars, level
  3, with its words). Its bars 43–95 are from one source, a setar book:
  a second one with every note, or someone who plays it, would settle
  them. It's a grown-up political song, not a children's one; only its
  `transcription` says so: nothing in the app marks it.
