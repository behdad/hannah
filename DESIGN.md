# HANNAH: design

The app's name is HANNAH, in capitals as its logo (a palindrome), on every
page, the tab and the installed app; Hannah is the niece who asked for it.

How the app works now, and why. (What it's for, and how to work on it:
AGENTS.md.)

A visual app: it's seen and played, music on a staff and keys that light
up. So no accessibility markup: no `aria-*` or `role` attributes, no
hidden text for screen readers, and nothing to Tab to: Tab does nothing
and there are no focus rings (a field being typed in still shows it). An icon button has a `title`, a hint
for the mouse.

Quick taps, which playing is full of, don't zoom the page: Safari on an
iPad would (a teacher's did). `touch-action: manipulation` is on every
element, as Safari takes it afresh in whatever scrolls; and as Safari
zooms all the same where it's `pan-y` (the sheet music, the title's keys)
and may where a tap clicks nothing (the piano's keys), a tap within 0.4 s
of another has its `touchend` prevented, unless it's a click to come (a
button). Two fingers still zoom, or a page zoomed by them couldn't be put
back.

## Screens

- **The front page** (`#/`): the name, what it is in a line, Settings,
  dark mode and the cats in the top right corner (the left is the way
  home on every other page); then the app's parts, a card
  each: *Piano*, with keys along it (see Just a piano), across the page;
  under it *Cat games*, with what they're for in a line (a phrase for each game, in their order), a white card of their own as the songs have (so
  the page is in the three parts its line names), and on it, side by side
  (two by two with less room than a tablet's, held sideways), the four games, *Space Cats*, a piece of its
  night sky, *Copycat*, a piece of its roof, *Catwalk*, a piece of its garden wall, and *Cat Burglar*, a piece of its city at night (with *Today’s tune* on it till that's found; on a phone, just *Today*, in
  its corner, and no safe: no room), each
  with what to do in a line, and its cats to play with (toss.js): dragged
  about the card and thrown, the one in space drifts on off the edges, the
  ones on the roof fall back and bounce, with a note at each bump; a tap
  opens the game; and *Practice a song*, with the menu and the search, and all the songs on it
  under them on its white (on a phone, edge
  to edge); their
  names in the logo's letters and red, over the rows' headings. One page, not a choice to make first: the songs,
  what most visits are for, are there without a tap.
  The songs: the built-in ones, a row for each level (★ to
  ★★★★★), easy to hard along it (by `difficulty()`: notes a second in
  each hand, the left counting more, leaps, black keys, chords, length).
  A row scrolls sideways, so all five levels fit on a screen or two, and
  she stays in her own; a row keeps its place when she comes back from a
  song. It says there's more: the row runs to the panel's edge, where the
  next card looks in (rows and opened levels share one card width, as many
  as fit, so all the columns line up), and round arrows at its ends (each only while
  there's more that way) scroll it a screenful. Its heading's *See all
  N* (a chevron down: it opens in place, where the round arrows go
  sideways) opens the level as a grid of all its songs, and *Show less* folds
  it back; which levels are open is kept (a player working through one
  can leave it open). While searching, or showing one kind, every level
  is a grid (few songs to each), its heading counting them. Above them, *Keep
  playing*: the songs opened last (ten, the last first; kept on the
  device only), as most visits start with a song she knows; it follows
  the menu, and isn't there while searching; its cards are short (as wide as the rest, so the columns line up), the
  title (and the Persian title) alone: she knows these. A level's card is light: the title,
  an Iranian song's Persian title, the meaning (one line), who wrote it,
  short ("Traditional · Fars", "Hassan Radmard": the whole credit is on
  the song's own page), and a hand for each hand it's played with, in
  the hands' colours. A menu of which songs (tinted as
  the kind when not all songs; the name HANNAH clears it and
  the search): all, a place (Iranian, Czech, German), or a style:
  children's, classical, rags and blues, holidays, folk and popular; a
  kind is listed once a song has it; a place is any style, as an Iranian
  birthday song is a holiday one too, and Bach both German and classical.
  Each kind has its colour. The places come first: Iranian turquoise (as
  Persian tiles), Czech orange, German brown; then the styles, round the
  rainbow: children's sky blue, classical indigo, rags and blues violet,
  holidays pink, folk green (no yellow or red by the green: a traffic
  light, as if for how hard a song is). It's a card's
  background, pale (a strong strip on the edge looked like a level). Among
  all songs an Iranian song is turquoise, whatever its style, and any other
  its style's colour, so that Bach is by Mozart. With a kind chosen, a card
  has its *other* colour, as the menu says the first: a place's songs their
  styles', a style's songs their places', or a faint pink for a song from
  none of them, so it's still seen that not all songs are shown; the line
  round each is the chosen kind's, softened. A kind's colour is also its
  choice's in the open menu (where the browser lets it be styled), and
  the menu's own once chosen. And a search
  (any word of the title, the Persian title, the meaning or the
  composer, ignoring case, accents and punctuation; "/" goes to it). No newest-first
  order: songs come seldom.
  Under the songs, a footer: About · Privacy · Terms · Feedback · GitHub's
  mark, as in Eneri.
- **About, Privacy, Terms** (`about.html`, `privacy.html`, `terms.html`):
  pages of their own, as in Eneri, with `css/page.css` (the tokens from
  `app.css`; these pages scroll, where the app's is fixed to the screen).
  About says what it is and how it works, who it's for (Hannah, ten and
  learning the piano, and anyone learning), how it was made, thanks, and
  where to send feedback: GitHub issues, or hannah@behdad.org. Not
  cache-busted: they change seldom, and the service worker fetches an
  unversioned file from the network first.
- **Player** (`#/play/<id>`): one bar on top, in three parts: back and
  the song's title (two lines if it needs them; an Iranian song's
  Persian title under it, small and grey; a small chevron by it: a
  tap opens a card with all the rest about the song: its Persian title,
  its meaning, who wrote it, where a tap searches the songs for them when
  there are others, its level, and Share); play (play/pause, and where the song is: dragged back to
  the start to start over; played to the end, Play starts over)
  in the middle, centred when the sides leave room; the switches (44px high on a
  tablet or bigger, for fingers; sound,
  wait and listen, view, beat and tempo), icons only, each with its title: she learns them.
  Back is the logo (HANNAH over its keys, small) after a chevron, one
  button, as on the piano and Settings: the way home looks the same
  everywhere, and says whose page it is to one who came by a song's link.
  On a phone, a song's title needs the room: the chevron alone.
  Only what's used while playing is on the bar, and all of that, a tap
  away: no menu to open with hands on the piano.
  Below it the view, then the keyboard; nothing floats over the music.
  Made for a tablet in landscape.
  Held upright, the switches go to a row of their own under the bar.
  A song whose keys come out as slivers there (Für Elise's, 11px) says to
  turn the phone sideways, twice at most: not that a tablet's better,
  which About says, as nobody can do anything about it mid-song.

## The player

- **Who plays.** A hand for each hand, a speaker between them, in one
  pill. Each hand is the app's or hers, and says so under it, *app* or
  *you*: the app's filled, white on red; hers an outline, which she plays
  on her real piano. A tap gives it to the other. It means the same
  whether the song waits for her or not; the word is there as a hand
  only lit or unlit could be read either way. Both the app's, it plays the
  song (to listen first); neither, she plays it all; one, she practises
  the other hand with the app playing along, as teachers have a piece
  learned a hand at a time. The speaker is only whether the app's hands
  sound: off (crossed out, and they're gray), it's silent, to practise a
  hand alone or play along with the picture; whose hand is whose stays.
  Everything else (keys, falling notes, sheet music, cats) is the same
  whoever plays, so she can listen first and then play the same picture.
  A song for one hand shows its hand only.
- **Two views.** *Play along*: notes fall toward the keys and land on
  them as they're due, about three seconds ahead whatever the tempo, so
  she can read ahead; bar lines cross the view, numbered. *Notes*: the
  song as sheet music on a grand staff, right hand on the treble, left
  on the bass, the notes that sound in their hand's color and a line
  following the beat; the line being played stays at the top.
- **The hands.** Right hand red (the accent), left hand (the bass,
  the backing) raspberry: near the theme's reds, but another hue, and
  bright enough to show on a black notehead, everywhere:
  the lit keys, the falling notes, the finger numbers on the staff. A lit
  key shows its finger number (1 thumb … 5 little finger).
- **Tempo** in beats a minute (♩ = 80), on a drum: a short strip of
  numbers flicked (or scrolled with the mouse wheel) that snaps to one,
  its neighbours faded above and below. The numbers are a metronome's
  (Maelzel's scale, 40 to 208, closer together where it's slow) and the
  song's own, which is in red; tapping a number chooses it, tapping the
  middle one goes back to the song's own, and the tempo is in red while
  it isn't. It carries over to the next song as a share of its own tempo; three beats of lead-in
  before the first note (the song slider's very start), beats as they're
  felt (The beat, below), counted down on screen, 3 2 1, each just on its click, so she knows when to start and how fast.
  A beat longer than a second (at the song's own tempo) is counted in its
  parts, a slow 6/8 in eighths, or the countdown would drag. The
  screen is kept awake while a song plays, and it plays on when the app
  goes to the background.
- **The beat** (a metronome, in the tempo's pill; on until she turns it off,
  and kept): a click on each beat, a wood block's, the first of a bar
  higher, at the tempo chosen; the count-in clicks too. A beat as it's
  felt: a dotted quarter in 6/8 and 12/8, a half in 2/2 (3/8 has three, each an
  eighth). A song
  that starts with a pickup clicks it as the end of a bar, the count-in
  falling on the same beats. It clicks whether the app plays the notes
  or not: with the sound off, playing on her own piano, is when she most
  needs it to keep time, and it's at its loudest there, or with a hand
  left to her. With the app playing both, it's about half as strong,
  behind the notes, a bar's first only a little more than the rest.
- **Loop**: a few measures again and again, to practise them. Chosen on
  the sheet music by a finger drawn along it (whole measures, and once
  along, down to more lines; straight up or down still scrolls, a tap
  still goes there), or by the button at the end of the song's line,
  which works in both views: the measure the song's at and the next, or,
  turned off and on again with the song still in it, the same loop as before. They're
  on a faint pink band, behind the notes, with a handle at each end to
  change it and an × to stop; a handle goes with the finger, and,
  let go, to the bar line nearest (so a measure is taken in, or let go,
  at its middle); a capsule under the song's line shows
  the stretch too, clear of the line's thumb, with a grip at each end (not a drag on the falling notes: they move,
  and show three seconds). Each round is counted in, a measure, for her hands
  to get back, in time with the round before. While there's a loop,
  playing is always inside it (Play anywhere else starts it), the falling
  notes around it are faint, and everything else is as ever: one hand,
  the tempo, the beat, waiting, listening. Paused, she can look anywhere.
  It's the song's only: another song starts with none.
- **Wait for me** (an hourglass, by the hands, in a pill with Listen; off until she turns it
  on, and kept): the song waits at each note of her hands
  till she strikes it on the keys here, then plays
  on at the tempo to the next; the beat waits too. The app's hand, if it
  has one, plays along: a note due with one of hers sounds as she strikes
  it, so the two are together however long she takes. It's faint
  meanwhile (its keys and finger numbers, its hand, its cats, its notes
  falling; not on the sheet music, which she reads as it's printed), so
  what to play is what stands out. Turned on with both hands the app's,
  they're both hers, as there'd be nothing to wait for, and off again the
  app has them back; hands she chose stay as she chose them. And with the
  last of hers given to the app, it stops waiting. While it waits
  the keys to strike beat, in their hand's colour, ringed; a chord's
  keys count one by one, together or not (several at once on glass is
  hard for small hands), and the song goes on when all are struck. A
  key struck up to a beat early counts, so she can play at speed. A
  wrong key, struck while it waits, sounds (it's a piano) and darkens
  for a moment: no buzzer, no score. Struck is enough, not held for its
  length. These keys, the computer's, or (Listen) her own
  piano:
- **Listen** (a microphone, by the hourglass; off until she turns it
  on, and kept): waiting for her, as above, but for her own piano, heard
  through the microphone (listen.js). It turns waiting on; waiting turned off turns it off.
  It doesn't transcribe: it knows the notes it waits for, and checks for
  each whether it was just struck and sounds: a strike (the sound's
  spectrum jumping all over at once, in a short window, 43 ms, and the
  note's own partials rising in it) arms the note for a moment, and its
  pitch, judged in a long window (170 ms) on what's new since the
  strike, confirms it. The pitch: its partials summed, stretched as a
  piano's strings are; not a semitone neighbour (for a low note, by the
  partials far enough apart to tell; up to C2, its seventh to fourteenth), not an octave above or below, not
  a lower note's overtone (one that has its own fundamental: a chord's
  notes don't count as one lower note's), not the fifth above a note
  (which has that one's third partial for its second), not noise. Both
  hands on the same note an octave apart, the top one is hidden in the
  lower one's sound: due together, the lower isn't held against it, as
  being stuck at a right note is worse than a wrong one let by. Any one note of
  what it waits for, heard, lets the song go on: a chord's every note is
  more than it can be sure of; of a chord with the right hand in it, the
  right hand's (the tune, the easiest to hear). A note ringing on isn't
  struck again; struck again, it is, even while it rings. The app's own
  notes (the hand it plays, a key tapped here) don't count as hers, nor,
  nearly always, do their overtones: in a trial of eight songs, with the app
  playing the left hand and hers left unplayed, at most one of 48 notes was
  passed by itself with the piano's sound, 1 or 2 with the organ's, and 3
  to 12 with the accordion's, the most from a tablet's small speaker. (To
  pass over any strike just as one of the app's starts would mend most of
  that, but it lost 3 of 48 that she did play, whatever the sound.) Where
  the app's hand is twice as loud at the microphone as hers, it hides some
  she does play: 3 of 48 under the piano, 6 under the organ, 16 under the
  accordion; and hers in the left hand, low, more easily, 6 of 40
  under the piano. The speaker between the hands, or headphones, mend it. And
  the beat is a click of noise, no pitch, so it can't be taken for one.
  A strike it misses is heard another way: the pitch of the sound (YIN, on
  the short window made coarser, 75 to 1100 Hz), one note at a time, held
  0.18 s and judged again as it goes on, for 1.5 s. It has to be a
  string's: steadier than a voice can hold (within 0.036 of a semitone:
  recorded pianos are under that, recorded singers over it), loud from the
  start or dying away, just struck, in its own octave; a note that follows
  another without a break counts only if about as loud as of late (two
  piano notes dying away can seem to move between them).
  Singing isn't listened for. To let someone who can't sing in tune sing
  along, a voice's first note would have to pass whatever it is, in any
  octave, and in a lesson people talk: 15 s of a made-up voice talking
  took Twinkle 14 notes on, and takes it 2 on without (the worst of six,
  5 in 30 s).
  While the microphone is open a bar under its button shows how loud it
  hears, and each note it hears (hers or not) rings its key for a
  moment: if it hears nothing, or the wrong note, she can see that,
  with nothing over the music. The microphone is asked for as it is, with
  no echo cancelling, noise suppression or gain control (they spoil a
  piano's sound), only from a tap (Listen, or Play with Listen on: a
  link with `listen=on` turns it on but doesn't open it), and closed as
  soon as it isn't needed: Listen or waiting off, the song left (or
  playing on away from it), the page hidden. Not allowed, Listen goes
  off and says so. What it hears is looked at as it comes, here, and
  gone: never recorded, kept or sent. It needs the page served
  securely (the live site is).
- **Tapping the sheet music** takes the song to the note (or rest)
  nearest the tap, on the line tapped: playing on from there, or paused
  there with its notes lit, as the slider would.
- **Space** plays and pauses, wherever the focus is in the player.
- **The right mouse button** does as the left in the games, on the scene,
  the cards and the keys, with no menu: a quick hand presses either.
- **Esc** in a game's round pauses it, and again goes on with it. Left, by
  the arrow, the logo or the card's *Exit*, a round waits, paused, to
  go on with when she's back (while the app's open: a half-round of days ago
  is no use; Cat Burglar's day is kept longer). Only *Start over* ends it (to the
  game's first card, to choose again), so a slip doesn't lose it. The card's
  buttons go from leaving to playing: *Exit*, *Start over*, *Use my piano*,
  *Go on*; *Exit* is there always, before a round and after it too, so there's
  nothing to learn about the arrow by the logo. Else it goes back to the songs, from a song, the piano or Settings; with
  About this song or the songbook open, it closes that first.
- **A computer's keyboard** plays the piano, laid out as one: the middle
  row (A S D F G H J K L ; ') is the white keys from middle C, the row
  above (W E, T Y U, O P) the black ones; Z and X move an octave down or
  up. By the keys' places, not their letters, so any layout works.
- **The same note twice** in a row: the key flashes back to unlit for an
  instant at the second strike, or it would just stay lit.
- **Sliding** along the keys with a finger or the mouse held down plays
  each key in turn, as a glissando. The keys (and the falling notes and
  the title's keys) have no context menu: right-click and a long press
  are for playing.
- **Keys** can be tapped: they sound (whatever the mode) and bring their
  cat. The keyboard shows the song's notes and a white key more
  each side, as few keys as can be, so each is as wide as can be (she
  plays on them, on the tablet), and more only till white keys are at
  most 64px wide.

Leaving a song while it plays, it plays on: the song list and Settings
show a bar at the bottom with its play / pause and its title, which goes
back to it as it is, where it is; space plays and pauses it there too
(not while typing a search). Left paused, a song is put away, and so is
one played to the end away from it.

**A card opens into its page.** A song's card on the front page grows into
the song's page, in the card's color till it's nearly there, its name
going up to its place in the bar's corner; the piano's keys grow into the
piano's. Going back, each folds into its card: a song's in the row it was
chosen from, not Keep playing, and where it was on the screen. A song left playing folds down into the bar at the
bottom instead, its name onto the bar's, and tapped there opens from it
again. So it's seen where a page
came from and how to get back. Under half a second, and the page can be
used meanwhile; plainly, with no animation, when the card's out of sight
or with reduced motion.

## Just a piano

The title's keys on the front page are a palindrome, as the name is, and
play as one: each with its mirror's, round the D in the middle (C with
E, B with F), the left side in the left hand's color and the right in
the right's; slid along, they're two hands in contrary motion. They only
play, the search and all as they were: the name over them is home, every
song back.

The Piano card on the front page (its keys too, silently)
opens a piano with no song (`#/piano`; a finger slid along its keys
plays them, just for fun, a trail of them fading behind it, and opens
nothing),
for playing anything on the tablet: keys as big as the screen allows,
an octave or more as it has room for (two on a tablet, white keys about
80px; two on a phone held sideways too, narrower, the keys most of the
screen and the note's name smaller), and at the bar's end, small (it's touched once in a while), a little keyboard of the whole piano with the
keys on screen framed in red: drag the frame, or tap beside it, to move them
there, an octave at a time (the lowest C kept); drag an end of it, by its
grip, for more octaves or fewer, the other end staying (as Space Cats' window
of notes does; kept, till it's as many as suit the screen again), up to all
seven if a white key's still 20px wide; no arrows, the map is
enough and big enough to touch and a dot on middle C (the same in every naming: Do has no octave
numbers), the note
played named big, right over its key (as the notes are named, letters if
none is chosen), all of a chord's together, the black keys' always a row higher
than the white ones', each in its place,
one size however many are held, so none jumps as another joins it; on a
phone held sideways, the keys are half the screen, Android's
status bar counted (a Persian name right to left, its sign after it: ♯دو), and the cats, on or off as in a song: with no fingers to go by, the
five flowered ones take turns, a different one at each tap. A song
playing on is paused, so the piano is heard alone; the computer's keys
play it too.

A recorder, in the middle of the bar, where play is on a song's (on a
tablet or a phone held upright, under it), keeps what
she plays: each note's key, when it was struck and how long it was held,
the clock starting at her first note. Every recording goes in her
*songbook*, newest first, named *My song 1*, *2*, … The card always
says where things are:

- No recording: *● Record*, and what it does (record what you play,
  and hear it back).
- Recording: *■ Stop*, a red dot that beats, the time and how many
  notes (before the first: play!). Leaving the piano stops it, as do ten
  minutes or 3,000 notes.
- A recording chosen (the newest, or one chosen in the songbook): *▶*
  to play it; its name, with a pencil (a tap changes it, in place); how
  long, how many notes and when it was made; *● New* to record another;
  the songbook, with how many; send (a link holding all of it, below); a bin to delete it, which asks first
  (the bin turns red and *Delete?* shows in a bubble under it; a second tap deletes). What can't be used just now (play while recording, the bin while playing) keeps its place unseen, so the card never moves under her finger.
- Playing it back: *⏸* to pause (*▶* plays on from there; played to
  the end, or another chosen, it's from the start again), a bar filling, the time of the whole;
  dragged, it goes there (silent while the finger moves, playing on
  from where it's let go).
  It plays as she played, the keys lit, the cats on them, each note
  named; if it's not all on screen, the keys move to where it is.

The songbook opens under the card, over the keys if it needs the room: a
row for each recording (its name, how long, how many notes, when), the
chosen one marked; a tap on a row chooses it, on its ▶ plays it too; a
tap anywhere else closes it. Space plays the chosen one and pauses it,
and ends a recording, whatever has the focus (not while naming one). A
MIDI keyboard's own buttons work it too: Record starts a recording and
ends it, Play is as Space, and Stop ends a recording, or a playing back
(the next starts from the start). A hundred are kept at most; if the device's
storage is full, the oldest go to make room (and if even then it won't
fit, the card says it wasn't kept). No metronome
and no rounding to beats: it's her playing, heard back, not a score.

*Your songs*: her recordings on the song list too, a row under *Keep
playing* (with all songs; a search finds them by name), each card its
name, how long and when, as short as Keep playing's; a tap opens
the piano and plays it.

Sending one: the share button on the card makes a link that holds all
of it, its name and every note (`#/piano?rec=…`, recording.js: each
note's key, start and length to a hundredth of a second, squeezed,
base64url; a few characters a note). It's after the `#`, which a
browser never sends to a server: nothing is uploaded, the link is the
recording. Opened, the recording goes in that device's songbook (once:
the same one again is just chosen), ready to play, and the address is
the piano's again.

## Space Cats

A game (`#/space`, space.js) of what the songs don't practise: reading a
note and finding its key fast, where the falling notes show her which.

- A cat in a glass helmet floats down, hung from its note on a staff. Its
  key struck, the cat bursts into its flower (the five take turns), and
  its name, big, takes the staff's place, where she's looking, to
  remember it by, gone before the next cat. Come
  down first, two dogs, who run about under it all the while, chase it
  off, and its key lights up, its name big beside its staff: the notes she
  misses are the ones to learn. That note is back after two
  others.
- How to play, in a few steps, is on each game's card, before a round and
  whenever it's paused: a tap on the sky does something else in each.
  Catwalk's says what a pterodactyl is only with rests chosen.
- It's said in the sky too, by the first cat, for a few seconds,
  in the first round of a visit.
- Nothing gives the key away: the cat never comes down over it, or near
  it, and the dogs follow the cat. The octave counts: its note in
  another one, and the cat says *Higher* or *Lower*, with an arrow along
  the keys, a length for each octave (the key keeps its own sound: the ear learns too).
  Any other key, and it says *Not that one!*, no more.
- Before a round she chooses the hands, a pill of two halves, each on or
  off (one at least), with its clef: what it reads. And on a
  small piano of its notes, a window over those to practise: dragged by
  its middle it slides, by an end it's wider or narrower (two at least).
  No "how hard": which notes, she and her teacher can tell, and the high
  ones can be had without the ones she knows. The right hand's go from
  middle C to G5, on the treble staff; the left's from F2 to it, on the
  bass; both hands', from F2 to G5. It starts as the five from middle C.
  Each hand's is kept, on the device.
- In a round, the same piano, small, is in the bar: which notes may come
  (not on a phone held upright: no room). A tap on it pauses, and the
  card then has the window, to change them from the next cat on; the hand
  is changed only between rounds, as the keys go with it.
- The keys, a pill by it as the hands': *White*, *Black ♯♭*, or both. The
  black ones in the window come each as the lower key's sharp or the
  upper's flat, to be read both ways; alone, to practise those.
- A round is those notes, no more. Nine of its ten found at the
  first key struck, and the window is a note wider for the next, on
  the side with more room; the card says which, and she can drag it
  back.
- A cat caught at the first key has its flower in the bar in full; one
  after other keys, a faint one: she found it, but not at once. Ten in
  full are a *Perfect round!*: gold stars among the flowers that fly, and
  the cats and the dogs all jump for joy on the keys.
- One found at once comes less often from then on; one missed, more.
- At a round's end the card names the notes not found at the first key,
  landed or found after another (*To practice: F, A*), and *Practice
  these* plays a round where they come six cats in ten, among the other
  notes chosen, never twice running: still read, not just struck again.
  Such a round, all at once or not, moves her on to no new note: it
  wasn't one of all of them.
- Each cat caught, the next comes down a little faster (11 seconds at
  first, 4 at the fastest), so a round builds; one landing slows it. A
  finger slid along the keys plays only its first: else a slide would
  find any.
- A round is ten cats, under two minutes, a flower in the bar for each
  found, two rows of the five, the second the other way round: a
  palindrome, as Hannah is. Nobody
  loses: at the end, how many she saved, the notes found at once, and Play
  again.
- A tap on the sky or the cat, or the space bar, sounds the cat's note, as
  often as she likes: only heard, no key lit, to find by ear as well as by
  eye. It costs nothing.
- A button in the corner, the same in every game, pauses a round, and Esc, and a tap on the game's name in the bar; a tap on the sky, the
  space bar or Enter goes on (and the last two start one; in a round Enter's
  a note). Going to another app or tab pauses it. On a computer's keyboard, the piano's keys,
  and Enter, next in their row, for the highest note.
- The keys stay the same all through a round, a finger wide (on a phone
  held upright, both hands' notes are only those near middle C), and a MIDI keyboard plays them. Its cats are there with the cats
  turned off too: they're the game.
- The sky is that of Solaris (Lem's, and Tarkovsky's): a blue sun, a red
  one going down, and under them the ocean that's alive, swirling slowly;
  the suns dim, so a note's name over them still reads. A shooting star
  for each cat caught, and one now and then, behind everything. The dogs,
  in helmets too, jump for joy when a cat's caught.
- The dogs' look is a placeholder, as the cats' coats are.
- The dogs' tail and legs are drawings of their own, each swung whole
  about its root: swung inside one drawing, the dogs were drawn again
  every frame.
- The card before a round, and paused, is made compact (its words beside
  its choices) by the room the scene has above the keys, not by the
  screen's: on a tablet whose browser shows its tabs and address bar,
  the full card was taller than the scene and cut off at both ends.

## Copycat

A game (`#/copy`, copycat.js) for the ear and the memory: Space Cats is
read, this is heard. A tune is the opening of one of the app's songs,
Iranian ones too, which are learned this way, by ear, from a teacher.

- On a roof at night the five cats sing its first two notes. Each cat has
  one note all through a tune, the lowest on the left, so who sings is a
  clue to what; so a tune here has five different notes at most. (Cats by
  finger, as in the songs, were confusing: one sang several notes.) Where
  the fingering gives each note its own finger, it's that finger's cat. She plays them back; then they sing one note more, and so on to
  the end, when she has played the whole opening, and the card tells which
  song it was, with a way to it. Not told before: guessing it is part of it.
  Back from that song (the arrow, Esc) comes back to the card. It opens
  to be heard, whatever her settings: the app plays both hands, at its
  own tempo, not waiting, the notes falling. Only while it's open: her
  own settings are back after, but for any she changes there (kept).
  With misses, it can be tried again, the same tune from its start.
- Only which notes counts, not when: they sing in rhythm, she takes her
  time. In her first three tunes each key lights as it's sung, to see
  what to do; up to ten, only the new note's; after that none but the
  first, to start from: a game of listening, not of watching. (All at
  once, it looked broken.) Keys pressed while they sing only sound.
- They sing it a little faster with each new note, evenly, so its rhythm
  stays: a third faster by the end. It's heard from its start each time,
  which would drag. A miss, and it's back to the first speed, and up again
  from there. Nothing to set.
- Nothing to lose. A wrong key, and a cat says so ("Oops! Try another
  key."), and she tries again from there; a second, and they sing it
  again; a third, and the key lights, till she plays it (not in every
  turn after). The right note in another octave is no
  miss: "Higher" or "Lower". *Again*, the space bar or a tap on the sky:
  sung again, any time in her turn, at no cost.
- The tune so far is a row of plain notes in the bar, pale when heard, red
  once played, dots for those to come. Not flowers: a flower is a finger,
  and one finger plays different notes. Not over the cats either, where
  they look like theirs.
- An opening ends where a long note ends a phrase, 6 to 11 notes in. Its
  long notes are cut short and its fast ones slowed, as it's heard many
  times. Left out: those over an octave wide, too fast, or past
  five different notes before the sixth.
- Easy ones first, by the opening alone (its span, leaps, different notes,
  black keys, length), not the song's level. She moves up faster with
  fewer misses, and down after many; where she is, and what she heard
  last, are kept on the device. Nothing to choose: the song decides the
  notes.
- The moon in Copycat, and the two suns in Space Cats, can be pulled about
  and thrown, as the cards' cats are, behind the houses and the ocean too
  (they can set). They make no sound: Copycat is for the ear. A tap on
  one is the sky's (in Copycat, the tune again).
- **Listen, in the games** (a microphone, *Use my piano* on their cards, and
  small in a round, by the pause button in the top right corner; off until she turns it on, and kept, for
  both): her own piano for the keys, by the same listening as in the songs
  (see Listen). A game knows the note it waits for: heard, it's a key
  struck. Another note heard counts as a wrong key only if the right one
  isn't heard within 0.3 s, and never the app's own notes or an overtone
  of the note just played. While the
  cats sing it waits for nothing, and their last note rings out before her
  turn. Open in a round only: closed on the cards, paused, the page
  hidden or left. While it's open the corner's microphone is red and
  glows, with a ring that grows with what it hears.
- The keys are tall here: little goes on over them. They're the same all through a tune, with others round it: a range
  just as wide as the tune would give it away.

## Catwalk

A game (`#/walk`, catwalk.js) of rhythm: Space Cats is which note, read,
Copycat which note, heard; this is when.

- A cat runs along a garden wall and flowerpots come at it, one for each
  note of a rhythm written above, two bars: how long each is, on one
  line, no pitches. A tap is a jump: any key, the space bar, ↑, or
  anywhere on the garden. On a rest a pterodactyl flies over, as high
  as a jump, as in Chrome's dinosaur game: no jump, or the cat bumps into it. The keys, though any will do:
  rhythm is practised at a piano. The garden's hills and sky are after
  Windows XP's.
- The tempo is on the card, on a drum as a song's is, with − and + by it
  for a number at a time, before a round and when it's paused: beats a
  minute, a quarter's (80 to start with) or, in 6/8, a dotted quarter's (48),
  each kept. Tapping a time, the one
  chosen too, sets its usual tempo; a round's end, moving her on, keeps hers.
- The beat clicks, softly (but over her own piano), from the start of a round to its end, whatever is
  missed: going on is part of it. With eighths or dotted notes chosen,
  and in 6/8, the eighths between the beats click too, fainter, 1 & 2 & 3 & 4 &;
  with only quarters and halves they don't: they'd have her jump twice as fast. A rhythm has six seconds to be read in, the
  last bar counted, 1 2 3 4.
- The pots come in time, so they can be jumped by eye, without reading.
  On a stage wider than a tablet's they come no faster: more of them are seen; and
  the cat is nearer the middle, as far from the notes above as on a tablet.
  So each choice is played first with them in sight, and the count written under
  the notes (1 2 & 3 4); then in *Fog*: they come out of it too late to
  jump by, there's no count, and the notes have to say. No line moves
  along the notes, for the same reason: a note is coloured once it's jumped,
  and a rest once it's kept.
- What to walk is chosen on the card, each on its own: the time (4/4, 3/4,
  or 6/8, as many Iranian songs are, counted to six, the first and the
  fourth stronger); the notes, each choice adding to the
  one before (quarters and halves, eighths, dotted ones; in 6/8, which has
  no beat of a quarter, eighths and dotted ones, then quarters); and rests
  (their sign, as the notes are) and fog (an eye, crossed out when the
  pots are hidden), on or off. Rhythms are made of pieces a beat or two long, so
  any choice has plenty, each with what's new in it, and a rest if they're on.
- At least four of a round's five rhythms right at the first try, and the
  card's set for what's next: fog; then rests; then more notes; then the
  next time. It can be changed.
- On the beat is within 0.13 s. Within 0.3 (less between eighths) it's
  still that note's jump, and *Early!* or *Late!* comes up, big, under the notes, where she's
  looking; a quarter of a
  rhythm's jumps may be that, and it's still right. A note not jumped knocks its pot over;
  a tap in a rest, or a second in a half, is said to be one. How long a
  key is held doesn't count, but it's seen: the cat stays up,
  gliding, till the key's let go, or the note's over (so it's down for what's
  next): a long note is a long jump, as its sound has mostly died by then.
  It's up fast, most of the way in its first frames (at the top in an
  eighth of a second at most): a slow tablet shows a frame some 70 ms
  after it's drawn, and the cat easing up from the wall looked late.
- A rhythm not right: the cat shows how it goes, sounded, and she has it
  once more; then on, right or not. A flower in the bar for each, in full
  for the first try, faint for the second. The five cats take a rhythm each.
- The last rhythm of a round is a song's: the first two bars of its tune, early on, with only what's
  chosen (some choices no song fits: then there's none). The card then tells which song, and plays four bars of it,
  with a way to the song, as Copycat has.
- Before a round the wall's there already behind the card, and the first cat
  standing on it, beside the card (on an upright phone, just the wall).
- The cat's seen from the side (on the front page's card too), facing the way it runs, toward the pots:
  the same coats and flowers as from the front, its back arched a little. It
  walks as cats do (Muybridge's photographs of one, 1887): a paw at a time,
  the back one, then the front one of that side, then the other side's. And
  as on a catwalk: on the beat, its hips rolling, its tail swinging with
  them, its head level. The wall goes by at some three cats' lengths a
  second, faster than a cat walks, so its paws slide a little; a gallop, whose paws
  stayed where they landed, was too much of a gallop.
  In a jump it pushes off, stretches out, and reaches for the wall.
- The cat moves by a transform of its own (up, and its lean), on a layer
  of its own: a frame only moves it as it's drawn. Moved by a CSS
  variable it was styled and drawn again every frame, which on a slow
  tablet crowded out the sound and made the jumps jerk. So
  its poses are all drawn beforehand, side by side in a strip that slides
  from one to the next (its head apart: it's the same in them all); and with the
  pterodactyl, each wing is a drawing of its own, flapped whole; flapping
  inside one drawing had the page painted again every frame.
- It runs on the audio's clock (read as at each frame's start, not whenever its code runs in the frame, which on a slow tablet varies and moved things by uneven steps), less the speaker's delay as the browser
  tells it, so what's seen goes with what's heard. What's left of a delay
  (a tablet's screen, a Bluetooth speaker the browser says nothing of) shows
  as taps all late by the same: their median, up to 0.25 s, is allowed for
  from the next rhythm on, and kept on the device.
- Paused by the button in the corner, the same one in every game, or
  Enter, Esc, or ↓ (which only pauses); so does going to
  another app or tab pause it. On again from the start of
  that rhythm, counted in.
- Her own piano (Listen, as in the other games): any note is a jump. That a
  sound is a note takes up to 0.17 s to tell, and not always the same; but
  its attack is seen at once, to within about 0.04 s, so a jump is judged by
  when it was struck, and a pot isn't called missed till a note could have
  been told. The microphone's own delay is learned, apart from the taps'. A
  click, a clap or a knock isn't a note. The cat comes down when the note's let go
  (its sound falling fast). The clicks are then the full ones, to be heard over
  the piano.

## Cat Burglar

A puzzle (`#/burglar`, burglar.js), a tune a day, as a word game is a
word a day: the other games are practice, this is fun on a day without
it. The cats, in masks and red capes, have locked a tune in a safe: the
first five notes of one of the app's songs (its right hand's highest,
the rhythm aside). Real tunes, not random notes: as notes turn up, she
may know the song, and that's half the fun.

- **A try** is five notes played on the keys (or a MIDI keyboard). Each
  turns a dial on the safe, its note's name in its window, and goes on
  the notepad, on a treble staff (she reads notes). The cat over that dial
  leaps and sings, as Copycat's do: at each note she plays, and at each of
  the try, and of the tune, played back. The windows are one size, a long
  name (Sol♯) smaller in its own. A note can be taken
  back (Undo, or Backspace) till the fifth; with the fifth the try is
  played back in the tune's own rhythm, the dials turning one by one to
  say: green, right; an arrow, the right note is higher, or lower;
  blue, with its arrow, it's the right note in another octave. Arrows,
  not a word game's colours (in the tune elsewhere, or not at all): which
  way is a musical question, and one a ten-year-old can work out.
- **Paused** as the other games are, though it has no clock: by the button in
  the corner, Esc, its name, or the menu of instruments, so a slip doesn't lose a tune.
  A try being judged goes on from where it was, the tune being heard from its
  start. *Start over* forgets the tries, the day's too; it's on the first
  card as well when there are some.
- **Her own piano** (*Use my piano*, as in the other games): it waits for no
  note, so any it hears on the game's keys is her next, in its own octave,
  which counts here; one misheard can be taken back, but for the fifth.
- **Six tries.** The first note is given: its dial open from the start,
  its key lit ("Start on the lit key") when it's to be played.
  After three tries she may hear the tune, once. Nobody loses: after the
  sixth, the safe opens anyway and the tune plays. Opened, the
  handle turns, the door swings away (its other side solid, with its bolts and
  the rods that draw them) on the tune inside, five gold notes on a staff, as the
  song writes them (their lengths too, which the tries leave out), what she
  was after (each glows as it sounds: heard and seen at once, found or
  not), the cats dance on the safe, the tune plays (and *♪ Again*, under it in the
  safe, plays it again, each cat leaping at its note: the first time there's much
  else to look at; the same puzzle again would be none), and the card
  says which song it was, with a way to it (as Copycat's and Catwalk's).
- **The keys** are twelve white ones, C4 to G5, or F4 to C6 for a higher
  tune, the same all through it: few enough for six tries with the
  arrows, and all on the treble staff, with a ledger line or two. Keys no
  try leaves possible for any note not yet found are dimmed (in a tune
  on the white keys, the black ones from the start).
- **The keys help, note by note,** with all the tries have said: as a
  note's turn comes, its key is lit if it's been found (she needn't
  remember it; her thinking goes on the rest); else, of the keys tried
  for it, the highest that was too low and the lowest that was too high
  show their arrows, → and ←, so the right one lies between them. Left
  and right on the keys, as higher and lower are on a piano; up and down
  on the notepad's staff and the dials. Not a word game's
  keyboard of colours: a key has no place in the tune, so a key marked
  found wouldn't say for which note.
- **The day's tune** is the same for everyone: of the tunes on the white
  keys, in an order shuffled once, by the date, so none comes again till
  all have. Her tries at it are kept as she goes (left midway, the card
  says how many, and *Go on*); found, the front page's card says so till
  the next day, and the card offers another, on the white keys or the
  black ones too, as she chooses, none of the last twenty again. Another
  left midway is put away.
- **The room:** a window on a city at night, a searchlight sweeping its
  sky (the beam turned whole, by the graphics chip), the safe on the floor
  in a lamp's light, the notepad beside it, as big as the room allows
  (in one column, two or three, whichever makes the tries biggest, and
  not so big it hides the window). The masks and capes are over the cats'
  placeholder look, as Space Cats' helmets are.

## Settings

`#/settings`, from the gear beside the title (the sun or moon next to it
flips light and dark). First what's shown (fingers and names, words,
chords), then what's heard and played on (the sound, its volume and its
speakers, a MIDI keyboard).

- *By the notes*, on the keys, the falling notes and the sheet music,
  two choices made apart, so both can show: the fingers (1–5, 1 the
  thumb; on by default: fingering is what she's learning), and the
  notes' names, none (the default), in letters (C D E), solfège as in
  French (Do Ré Mi) or Persian (دو ر می), with the song's own sharp or
  flat (`labelFor` in music.js). With both, the name sits above the
  finger: on a lit key the finger at the bottom, the name higher; on a
  falling note the same, the name only where the note is long enough;
  on the staff the finger next to the note, as printed fingering is,
  and the name beyond it. The Persian names are the app's only Persian; their font
  (Vazirmatn) is loaded for just those letters. The sheet music shows
  the same, or just the notes (she reads them, and may want to without
  help).
- *The hands:* with the fingers on, the play-along view shows the
  left hand in the top left corner and the right hand in the right one,
  the chord by the left one (which mostly plays it), and the words from
  there to the right one (which plays the tune they're sung to; on a
  phone held upright, under them); with no words, nothing's in the middle: in the middle, with the words below, they covered
  a third of the falling notes. On a wide screen they're no farther
  apart than on a tablet, to be seen at a glance. No card behind them,
  only a thin edge around each, in the page's white, so a lit finger is
  seen over a note of its own colour. Seen from above as they rest on
  the keys, the thumbs inward, each fingertip with its number, as on
  the notes falling to it: "4" becomes a finger to move, not a number to
  count. As a note sounds, its finger lights up in its hand's colour
  with its cat's flower (see The cats), as the cat jumps on the key. The finger that plays next is faintly tinted It lights at once, with no hop: a finger is part of the hand's drawing, so a hop had the hand drawn again every frame, which on a slow tablet held the falling notes back (a finger tapped while paused still hops).
  before that, up to two seconds ahead, to have it ready; not in a fast
  run (under a third of a second a note), where it would only flicker,
  nor while the song waits for her, the finger it waits for being lit. A hand the song doesn't use isn't shown.
  Not on the sheet music, which shows the fingers by the notes and
  needs its room.
- *Sound:* what the app's own notes, the keys and the games sound like
  (see Sound). Choosing one here plays a few notes of it, to compare them; a song that's
  playing on meanwhile turns into it instead. Chosen from a menu, on the
  other pages, it's silent till a note's played: nothing sounds that wasn't
  asked for, as the cats don't meow by themselves either. It's the listener's own
  choice, as light or dark is, so it isn't in a song's address.
- *Volume:* of all the app plays (see Sound), heard as the slider's let
  go. A MIDI keyboard's own slider turns it down from there.
- *Speakers:* which ones it's played on, so that the computer's own needn't
  be switched for it. Only in Chrome and Edge on a computer: Firefox and
  Safari can send only an `<audio>` element's sound to a chosen one, and
  through that the notes would lag; there the setting's not shown. The browser
  names the speakers, and lets one be chosen, only while the page is
  allowed the microphone: asked for from a tap, opened for a moment and
  never listened to; allowed on every visit, the choice is kept. Unplugged,
  the sound goes to the computer's own choice, and back when they're
  plugged in.
- *Light or dark*: light (the default), dark, or automatic (as the
  tablet is), as in Eneri. It's set before the first paint (index.html), so a dark page
  never flashes light. Dark is Eneri's: a near-black page, dark grey
  cards, the reds lighter; the left hand still raspberry. The piano
  stays a piano, its white keys a dimmer ivory.

## Paused

A pause stops the sound, not the picture: the notes sounding at that
moment stay lit, on the keys with their fingers, on the hands and with
their cats, to look at how they're played. Moved to while paused (the
slider), the notes there light up instead, so a passage can be gone
through a moment at a time. Between notes, nothing is lit.
Paused, a lit finger on the hands plays its note when tapped, to
hear what each finger holds down. Its cat jumps where it sits, as it
does when she plays that key herself. While the song waits for her (Wait for
me), the finger it waits for, tapped, strikes its key, and the song goes on.

## Surprises

- **A song played to the end** (celebrate.js): a cheer (Bravo!,
  Wonderful!, …), the five cats' flowers bursting up from the keys and
  drifting down, and the five cats in a row, hopping. The first time a
  song is played through, more of it, and "First time all the way
  through!" (the songs played through are kept on the device for just
  that). With reduced motion, just the cheer.
- **The cats at the end, to play with:** tapped, a cat leaps, rolls over
  and throws up its flowers. One keeps bouncing, higher than the rest: the
  finger that plays the tune's next note; tapped, it sounds it, its flower
  goes into a bouquet, and the next one bounces, so she plays the song
  again with its fingers in order (the ones it uses most come up most).
  At ten flowers they all roll, flowers burst up, and a new bouquet
  starts as the tune goes on. No clock, no wrong cats (another one does
  its trick, with a note of the tune's), nothing kept. They stay while
  they're tapped, go five seconds after, two after a tap away from them,
  and at once with any button. A tap near a cat, or where it leaps, is
  the cat's: they move, and she'd miss by a little.
- **A note of hers, struck** as the song waits for it (Wait for me, tapped,
  on a MIDI keyboard or heard): four of its finger's flowers, small, up from
  its key to its two sides, low and gone in half a second. Only
  hers: it says she did it. (The falling notes themselves just sink into
  their keys: flying off, they'd cross those she's to read next.)
- **A round of a loop**: a cat for each so far in a row of five, over the
  view while the next round is counted in, so never over the music as it
  plays (while she plays, the cats on the keys are enough); all five
  there, they hop, with flowers, and it starts from one again. So going over a hard bit is something to
  collect, not a score; not when the app plays them all.
- **A green check** on a song's card in the list once it's been played
  to the end on this device (here or away from it): what's been tried,
  and what's still new. The app can't tell who played (without the
  microphone, it only knows the song ran to its end), so it's a check,
  not a score.
- **Feast days** (feasts.js, as Eneri's): a card at the top of the song
  list with the day's things (a tap and they hop), a greeting and songs
  for the day, slim, in one line (two on a phone), to leave the songs under
  it in sight; and the things among the flowers when a song's played
  through. Yalda (Azar 29 and 30): a pomegranate and watermelon.
  Nowruz (Esfand 28 to Farvardin 13, about March 19 to April 2, Sizdah
  Bedar included): sabzeh
  and a goldfish. The winter
  holidays (December 24 to January 1): a tree, a snowflake, snow falling
  on the list. Valentine's (February 13 and 14): a heart and the rose of
  Hannah's flowers, for family and friends too. Persian dates by the browser's Persian calendar.
  `?feast=yalda` (nowruz, winter, valentine) before the `#` shows one on any day.

## The cats

Their switch is on the song list, by Settings and dark mode: chosen once,
not in the middle of a song. Off, everything of theirs goes: the cats on the keys, the flowers on the
fingertips (their numbers stay), the party at a song's end, the row
between a loop's rounds. The app's then plain, for grownups.

What the switch does is seen by it: a cat with its flower sits on the
Piano card's keys, and jumps off when they're turned off. Turned on
again, the next finger's cat jumps on, on another key. A finger slid
along the keys, it runs after it, a hop to each as it's played, and
stays on the last. (On the card, not the logo: its
keys are big enough, and the logo's the same on every page.)

Each finger has its own cat, which jumps onto the key that finger plays
as the note sounds and hops off when it ends; a toggle turns them off.
The flowers are Hannah's: 1 (the thumb) a sunflower, 2 a lily, 3 a rose,
4 a hyacinth, 5 a tulip, the same five cats for both hands, each flower
drawn as itself, behind the cat's ear. The same flowers sit above the
fingers of the hands drawn over the falling notes, so a finger, its
number and its cat go together. A key she plays herself has no finger
known: the five take turns, a different one at each tap, in a song as on
the piano. Struck a little before the song's own note, its cat turns into
that finger's as the note comes, to match the hand. In `js/cats.js`: a
table by finger and two drawings, one from the front and one from the
side (Catwalk's). **The coats are placeholders** until
Hannah says how her cats look.
Each cat has an outline, darker than its coat, so the white and cream
ones show on a white key, and no coat's so dark that the face is lost.

## Language

English, Iranian songs included: Hannah is learning English, and
the app helps. An Iranian song's title is its usual transliteration
with its meaning in English beside it, and its Persian title as a
quieter second line (`titleFa`, taken from its sources, as she knows
it). The only other Persian is the note names, if chosen in Settings.
The Persian font (Vazirmatn) is fetched only for the Arabic-script
letters, and only when they're shown.
The page asks browsers not to translate it.

## Songs

`js/songs.js`: melodies free to use where the app is hosted, Western
and Iranian: traditional tunes, composers long dead, and Iranian songs
written and first published in Iran (Iran has no copyright relations
with the US or Canada; diaspora releases are protected, so they're out).
Each is transcribed from the source it names; the left-hand parts and
the fingering are this app's own arrangement, unless the song says it
keeps the composer's. Iranian tunes are ones that
are played on a piano without quarter-tones, but for one: Morgh-e Sahar
goes on to its end through bars with korons (A or E, a quarter-tone
below), as stopping where they begin left out more than half of it. A koron
is between two keys, so it's the app's to play, whoever's hand it's in:
the app sounds it (unless it's silent), the song doesn't wait for it,
and no key lights for it, with no finger and no cat. So that it's plain
there's nothing to press, it falls as an outline, not a solid bar,
halfway between the places of its two keys. On the staff it's written as
Iranian music is, with its sign, and named with it (A𝇪, لا𝇪). Under the
korons the left hand is C and G alone, like a setar's open strings, as
any third would clash; and no chord is named there, as theirs is neither
major nor minor. A song is text, one string
per hand (format in `js/music.js`): `E4:1:3` is E above middle C, one
beat, third finger; `C3+G3:2:5+1` a chord; `r:1` a rest; `|` a bar line.
`test/songs.mjs` checks every bar adds up, both hands have the same
bars, fingers are 1–5, notes are in the hand's range and drawable.

Levels: 1 one hand in a five-finger position; 2 one hand with a shift or
some eighths, or a very simple left hand (a held note or chord a bar);
3 both hands, the left hand single notes or held chords; 4 both hands
with more rhythm, accidentals or shifts, a bass-and-chord left hand
(oom-pah), or chords in the right hand; 5 the hardest here.

## Sound

Made on the device with Web Audio (`js/sound.js`): each note is its
overtones, added up. No recordings to download, and no
lag: a recorded piano's note swells for 10 to 30 ms, felt under a finger;
these are at half their loudness 7 to 17 ms after they're due, 6 of them
the browser's compressor. Up to middle C they're a piano's strings, by
numbers measured on a real one (the Salamander Grand Piano's recordings, a
note every minor third from C2): how strong each overtone is when struck
(the 8th all but missing, where the hammer strikes), a little sharp, the
higher the more, and each fading by itself, slower once the note sings.
Those above the 6th are softer than measured, and fade sooner: Behdad's
choice, by ear. The strongest three are pairs not quite in tune, which
swell a little; the faintest share two oscillators, so an old tablet
keeps up. From middle C it turns, by C5, into a plainer sound of six
harmonics. What to keep away from: high overtones ringing as long as the
note, in groups a little out of tune with it (up to the 40th, tried for a
day), are heard as air over the note; only six harmonics and nothing
above, and the left hand all but vanishes on a tablet's small speaker.
A low note's strike is quicker, else its first swing would be lost in it,
and it would be heard a swing late. How hard a key is struck (a MIDI
keyboard's) changes the tone, not only the loudness: softer is duller,
harder brighter, by about what was measured on a real piano. The app's
own notes, and a key tapped, are all struck the same. A note
stops a little before its full length and fades out within about a
fifth of a second, so notes don't smear into each other (beginners
learn to play them clean, and no reverb is added). Notes
are scheduled a quarter of a second ahead on the audio clock, and the
picture follows that clock, so sound and picture agree. A hidden page
plays on: frames stop, but a timer keeps scheduling the sound (browsers
keep a sounding page's timers running), and the keys and views catch up
on coming back. If neither runs for a while (a frozen page, or a silent
song in a hidden one, whose timers the browser slows), the song carries
on from where it was rather than jumping ahead, and a note already late
is never sounded (else they'd all sound at once). Audio starts
from a tap (iPad Safari requires it). Its latency hint is
*interactive*, the smallest buffer the browser deems safe. On an old
Android tablet that's 86 ms of buffer and 168 ms to the speaker (by the
browser's own figures), so a tapped note is heard a sixth of a second
late; a hint of 0, the smallest buffer of all (3 ms, 112 ms to the
speaker), broke the sound up there. The sample rate is the browser's
choice: that tablet's was 48 kHz already, and 44.1 was no faster.

How loud: notes are made quiet, with room for many at once, and what they
add up to is raised at the end: at the volume's default (0.85) a simple tune
comes out at about -19 LUFS and a busy piece at -13 (other music, on the
web, is about -14); all the way up is 3 dB more. (Without it, a tune was at
-29: too quiet on most speakers.) What would be over the most a speaker takes, a
big chord struck hard, is bent smoothly instead of cut: a curve, which
adds no lag, as a second compressor would. At the default that's under
0.3% of the busiest pieces.

While the microphone's open (Listen), all of it is 9 dB softer: it hears
the app too. In a trial with made-up piano notes over the app's own left
hand, where the two were as loud at the microphone with the app soft, 9 dB
more lost 2 to 4 strikes in 20 with the piano's sound, and up to 17 with the
accordion's; with the app soft, none.

Other instruments (`js/instruments.js`): an electric piano, an organ, a
harpsichord, three guitars (classical, acoustic, electric), a harp, an
accordion, a santur, a tar, a setar, a music box, a marimba, a singing bowl,
and cats: with the piano sixteen, so Settings shows four full rows of four
on a tablet (more should come by fours). They're in groups there: the
Western ones plain, the Iranian ones in their songs' turquoise, the toys in
the children's songs' blue; the one that's on is red, as every switch.
Under a song's title there's a menu of them too, in the same rows and
colours; and the piano and the games have one at the end of their bars, with
the instrument's picture; its name is in the menu (beside the picture it
took the room of the recorder and of the map of the keys, and could be there on
some pages and sizes only). All
the bars are laid out alike: the page's name on the left; in the middle what's
going on (the recorder; a round's flowers, the tune so far); on the right
where the keys are, if it says, and the instrument. Opened in a round, the
menu pauses it. On a phone the piano has it, the games don't. It's the same
choice as in Settings, kept till another's made, as
the other switches on that bar are: one sound for the whole app, and none
suggested for a song.

Each has a picture, in both places (`js/pictures.js`): drawn here, flat, with
a dark outline, as the cats are, and with only what's still seen at 36px. The
santur, the tar and the setar are from photos of real ones, so she'd know one
if she saw it: the santur's two rows of nine bridges, the tar's two skins and
six pegs, the setar's small bowl and four. Cats is the thumb's cat.
Chosen, it plays the few notes that are heard (`playPicture`): the right keys
light, strings shake, mallets strike in turn, the accordion squeezes, the
music box's handle turns, the stick goes round the bowl's rim. The one chosen
is beside the menu too, as the list shuts at once. Safari's own list may show
only the names; there it's the one picture.

With the Cats sound on, the cats on the keys say it (`meow` in `js/cats.js`),
at the sound's own times: shut for the M, "ee" wide, "ah" for as long as
the note's held, "ow" small and round. Only a cat that's heard: not for a
hand the app leaves to her, till she plays the key here. The party's cats too.

Each is a recipe: how strong each overtone is, how it fades, what strikes
it (a short burst of noise). The santur's, the tar's, the setar's and the bowl's
are measured on recordings of real ones, the electric piano's, the
harpsichord's, the classical and acoustic guitars', the harp's, the
accordion's, the marimba's and the music box's on sampled ones, all only
measured, none used; the organ's, the electric guitar's and the cats' are
made up. Behdad chose them by ear, among others. What a plucked one needs,
or it's a dull harp: overtones up to 12 kHz (a setar's gone in a third of a
second, a harpsichord's going on, a nylon guitar's soft and gone at once),
all starting together, and the nail's or the quill's scratch at its full
strength from the first instant. (Not the tar: Behdad chose it warm and
round, the skin more than the pick, and the santur as if its hammers were
felt, though real ones are brighter.) Each is as loud as the piano, note by
note, and over whole songs within 1 dB (integrated loudness: by their peaks,
the tar came out 3 dB too soft), and in a busy song takes the device from
half the piano's work (the marimba) to not quite twice it (the setar, the
harpsichord, the guitars): an overtone too faint to hear stops. The struck
and plucked ones start as quickly as the piano; the organ reaches half its
loudness some 8 ms later. An organ's note, an accordion's, and a cat's, last
as long as the key is held (12 seconds at most, in case a finger's lifting
is missed); any other's, till it has died away. A guitar has a thump under
the pluck, its box. A bowl's overtones aren't a string's, and the next above
its own note is no note of the tune, so its own leads by more than a real
one's does; it rings on for a second or two when it's let go, each note
under the next.

The electric guitar is an amplifier more than a guitar: a plain bright
string, driven so hard into a curve that its tops are cut off (the growl),
then through a speaker that hardly sounds above 5 kHz (without it, it's a
wasp). Each note has its own amplifier, or a chord would be mud; a second,
gentler one, which they share, lets them growl at each other a little. Its
loudness is set after the amplifier: before it, that would be how much it
growls. Each note slides up to its pitch in a twentieth of a second, and one
held howls, an octave or two up, as feedback does.

A cat says "meow": a buzz through a nose and a mouth. What makes it an M,
and not a V ("viaw"), is that the lips are shut for a seventh of a second,
humming as loud as the vowel (longer than people's: Behdad's choice), with
the nose's band about 1000 Hz, which is gone at once as they open: so
people's recorded "me" and "veal" differ. Then "ee", "ah" as long as it's
held, and "ow". In a song the M comes just before the beat, and the "eow" on
it; a key tapped hums at once. The note's own tone, its first overtone, is
only in the M, which is nearly all that: with the mouth open it sounded like
another instrument playing along, and the tune is as clear without it.

While Listen's on, what swells again as it's held is kept steady
(`setOverheard`): the accordion's two reeds are nearer in tune, and the
electric guitar doesn't howl. (And a meow keeps its note's own tone: without
it, half of them were heard an octave up.) The microphone took each swell for a new note,
an octave or more up: with the app playing the left hand, a song would have
gone on by itself.

## Sheet music

Headed as printed music is (HTML, over the SVG): the title centred, in
the headings' font; an Iranian song's Persian title and its meaning in
English under it; the tempo on the left (♩ = 96: the song's own,
as printed, whatever tempo it plays at, which the bar says; tapped, it
plays at it), the composer on the right. It scrolls away with the music
once the second line is played, and is back at the top.

Drawn as SVG by `js/sheet.js`. Its music glyphs (clefs, note heads,
flags, rests, accidentals, the time signature's digits) are Bravura's,
the SMuFL reference font: the 35 glyphs the app uses (Settings' ♩ ♪
too), and its koron again as a sign after a letter (U+1D1EA, which
Bravura leaves out and text fonts lack), subset into `fonts/music.woff2` (10 KB) and renamed "Hannah
Music", as the OFL asks of a modified version (the license beside it). Its
line box is set to a note head's height (±0.125 em; Bravura's own is
±2 em), since the lines are stacked, and the chords placed, by each
glyph's box (`getBBox`), which is its line box: at 2 em, every note
would seem to reach eight spaces above and below it.
Stems, beams, ledger lines and dots are drawn, at Bravura's thicknesses.
Being SMuFL, Bravura needs no corrections: at four staff spaces to the
em (40px), each glyph's origin is where it belongs (a clef's on its
line, so the treble clef curls around G and the bass clef's dots sit
about F; a note head's and an accidental's on the note's line or space;
a rest's on the middle line, a whole rest hanging from the fourth; a
flag's at the stem's end), and its widths and stem anchors come from the
font's metadata (`Bravura.json`), copied into `sheet.js`. Half and whole
notes are hollow, so the staff line shows through. Stems point away
from the note farthest from the middle line; even (on the middle line,
or as far both ways), down, as engravers have it, but up over words
right under the staff. A second in a chord puts one of its two notes on
the other side of the stem: going up the chord with the stem up, the
upper one; down it with the stem down, the lower one (ledger lines and
dots make room). Accidentals (where they differ from the key signature
or an earlier one in the bar) stand a quarter space left of the
chord's heads, in columns where they'd overlap, the top one nearest; the time signature's numbers are each two
spaces tall, centred on the second and fourth lines. A bar's first note
stands 1.3 spaces or more clear of the bar line, taking some of the room
after the last one, so a bar looks balanced. Every bar is the
same width all through a song, so the line following the song moves at a
steady pace, as the falling notes do: as many to a line as the busiest
bar leaves room for, the lines flush to the width (each keeps the first
line's room for the clef, key and time, so the bars line up down the
page). Within a bar, notes are spaced by what they need (longer notes,
more room); the line is at each note just as it's played, and its speed
changes smoothly in between, not at once at each note. It's on a layer of
its own over the music (in it, the music around it was painted again at
every frame: over half the time of each). By each note, its finger and its name, as chosen (Settings). The score is
at most 1200px wide, centred: a line of music across a wide screen is
hard to follow. While it plays, the line being played is kept at the
top, the next in view below.
On a screen wider than that it's a sheet of paper: white, a soft shadow,
the app's pink on both sides; on a tablet or a phone, from edge to edge,
the notes as big as they can be. The keys are lower than under the
falling notes (15% of the screen's height, not 27%), as they're only for
reference here: on a tablet held sideways the line after the one being
played is then seen whole, for most songs.

## Sharing

A song's share button, on the card its title opens: its address (which says the tempo,
the view, who plays and the rest, so it opens the same) through the
device's share sheet where there is one (a tablet, a phone), else copied,
"Link copied" coming and going over the keys. Every link shows the same
card (below): the address's song is after the `#`, which no link preview
reads.

A shared link shows `og-card.png` (1200×630, as Eneri's): the title as
on the song list, a line on what's inside, and a slice of the piano
with both hands lit, notes falling onto them and two of the cats. It's
drawn as `og-card.svg` and rendered by `node scripts/og-card.mjs`
(headless Chrome); `scripts/bust.mjs` versions its address.

## Installing and offline

`sw.js` keeps the app's files on the device, so it opens and plays with
no connection (the page itself is fetched network-first, so a deploy
shows at once; versioned files come from the cache). All of it, from
the first visit: once the service worker has the page, the app fetches
through it, once, everything it may need (every module, the style, the
icons, the sheet music's font, the text fonts' Latin, accented Latin
and Persian files, About, Privacy, Terms), so a song first opened
offline, in either view, is all there.

It updates itself. Installed, or in a tab left open, it's rarely opened
afresh, so when it's opened or come back to, and on going to another
page, it asks whether there's a newer build
(index.html's `hannah-built`) and loads it at a quiet moment: nothing playing or
recording, no word being typed, no song part-way through (the address
keeps the song and its settings), no game's round on, or left waiting less than
half an hour ago (longer, and the new build wins: a round forgotten would
keep the old one for days). The first time a newer build is seen
on a device, by itself or loaded again, it says *Updated*. Chrome on Android
then offers to install it: the song list shows an *Install app* button
when the browser allows it, on a touch screen only (on a computer it's
just the same page in a window of its own). iPad Safari has no such offer, so a one-time
hint there says Share → Add to Home Screen. Icons: `icons/icon.svg`, with
PNGs made from it (180 for iPad, 192 and 512, and a maskable 512 with
the picture inside Android's safe circle).

## Sheet music layout

- A pickup is a short bar at the start of the first line (its width for
  its beats, or what its notes need), not a bar of its own; bars are
  numbered from the first full bar, as printed music does.
- Fingers and note names go above the right hand and below the left,
  clear of the heads, stems and beams, the fingers nearer the note; a
  beamed group's on one line, a chord's stacked (names spaced wider
  than finger numbers).
- The lines are stacked by what each really holds, so labels, notes far
  off the staff and words never run into the next line.

## Words

A song may have its words (`lyrics`), as sung: one token for each
right-hand note, bars split by "|" as in the notes, "-" ending a syllable
whose word goes on, "_" for a note with no new word (music.js,
`parseLyrics`; "‿" joins two words sung on one note, as songbooks
print it). They're transcribed from sources, like the notes, and
`lyricsSource` says where the words and their fit came from. English
songs in English (or the original, where it's in Latin letters and
that's how children sing it, as the Czech ones are); Iranian songs in
Persian, as sung.

- On the sheet music, under the treble staff, each syllable under its
  note (a hyphen between a word's syllables), lit with the note. The
  staves part to make room, and a note is at least as wide as its word.
  In a song that goes low (A3, G3) the words are lower, all through it:
  the notes would cover their marks (the háček of žeč).
- Persian words split over notes keep their letters joined across the
  split (عـ ـرو), with joiners, as Persian songbooks write them.
- Happy Birthday sings "dear Hannah", where its sources leave a blank.
- In the play-along view, across the top, where the notes are still far
  from the keys, the whole song's words on one strip that glides past:
  the syllable being sung in the accent, those sung dimmed. What's sung
  stays in one place, a little before the middle, so the eye can rest
  there and see what's coming. The strip's place depends on the beat
  alone (so pausing and moving about in the song just work), evened out
  over the beats around, as long and short syllables would jerk it. The
  line keeps its size and place, and the lit syllable its width.
- Settings, "Song words", turns them off. The setting shows only once a
  song has words.

## Chords

Each chord's name, as the harmony changes: above each line of the sheet
music (at the chord's first note, just above what's under it there,
its fingers or notes or the staff, so it sits near the staff it
belongs to rather than as high as the line's highest note), and in the play-along view beside the words, the next one
smaller after it. Named as the notes are: Am in letters (and with no
names chosen), La m in solfège, لا مینور in Persian. On by default; a
setting hides them; the address says `chords=on|off`.

They're worked out from the notes (`js/chords.js`), not written into the
songs: a bar at a time, split in halves (and in a rag, down to a beat)
where the halves are clearly different chords. Both hands count, the
left more. A chord needs its root and its third sounding (its fifth may
be left out with the root in the bass); a seventh is named only when
the left hand plays it, or it's a real part of the bar, not a tune's
passing note. Where only a bass note sounds under a tune that doesn't
touch the third, only the key's three main chords are named (I, IV, V;
in a minor key i, iv, V), on their root. No chord is named where the
left hand doesn't play, where both hands play one tune in octaves, or
where nothing fits well: there a dash, so no old chord stays up. The
roots are spelled as the key signature writes black keys (C♯ E♭ F♯ G♯
B♭ with none). A song with no left hand has no chords.

## A MIDI keyboard

A keyboard or digital piano plugged in by USB plays the app's keys
(`js/midi.js`, the browser's Web MIDI): connected in Settings, once, as
the browser asks; after that it connects by itself, and whenever it's
plugged in. It's a key pressed like any other, so all that a tapped key
does it does: Wait for me goes on with it, the recorder keeps it, the
cats jump; and it sounds as hard as it's struck (a recording doesn't keep
how hard). The browser gives its keys to every tab: only the one that's seen
plays them, or a forgotten one would play along, on its own sound. The sustain pedal holds the notes. Its volume slider is the
volume of all the app plays, from when it's moved (a keyboard doesn't
say where it stands before that) till it's unplugged. Its wheels are for
the notes played on it, not the app's own, as on any keyboard: one bends
them, up to a whole tone either way, the other makes them wobble (half a
semitone at most, 5.5 times a second); a recording doesn't keep that
either. On the piano, a key beyond
those on screen widens them to it: played there, they needn't be a
finger wide here. The keys are on the keyboard's first port; its
buttons, on another, are sent as notes (the Mackie Control way), so what
comes there never sounds: Record, Play and Stop work the piano's
recorder, and the rest, or any of them on another page, do nothing.
Nothing's sent to it, or anywhere.
The setting's not there where the browser has no MIDI (Safari, so any
iPad): Listen is the way there.

## The names on the keyboard

Each C on the player's keyboard is named, to find your place, in the
note names chosen in Settings: C4 in letters (and with fingers), with
the octave as letter names number them; دو۴ in Persian, numbered the
same; just Do in solfège, as France numbers it one less (middle C is do3
there) and Do4 would read wrong. Middle C is in the accent colour in every
naming: the key she finds first. That's all by default, so the keys are
learned and not read; Settings can write every white key's name, small,
or big (as big as the key has room for), for someone starting out (not on keys too narrow for
them, a long song's on a phone). The black keys have two names each, and none is written. A lit key shows its
finger and name instead.

## Addresses

The address always says what's on screen, so it can be copied and sent
(to her teacher, say), and opens the same:

- `#/?style=folk&q=gol`: the song list, as chosen (only what differs
  from all songs and no search).
- `#/play/fur-elise?tempo=60&view=sheet&plays=left&mute=off&cats=on&beat=on&wait=on&listen=off&fingers=on&names=letters`:
  a song, at that tempo, in that view, the app's hands (`both`,
  `left`, `right` or `none`), silent or not (a link without `mute` is an older
  one: waiting, its hands were hers, the other left out; `none`, or
  `sound=off`, was silence), cats
  on or off, the beat on or off, waiting for her on or off, listening
  on or off (the microphone still waits for a tap), fingers on or off, its notes named so (or `none`). An
  older link's `labels=` (fingers, or one naming) still opens as it
  meant. All of them, always, so a link means the same
  on another tablet. And `loop=5-8` while measures are looped, by the
  numbers the sheet music prints (a pickup is 0): a teacher can send just
  what to practise.
- `#/space`, `#/copy`, `#/walk`, `#/burglar`: the games.

Opening one sets those as if chosen here (they're kept). After that the
address follows each change, replacing itself rather than adding a step
for Back. In the hash, so the static site needs nothing for it.

## Look

behdad.org's: its tokens copied into `css/app.css`; PT Sans for text,
Aleo for headings (a slab, blunt and even, by the blocky Anton; it has
every letter the songs' titles use), Anton for the title (the music's
glyphs are Bravura's, in the repo: see Sheet music), from Google Fonts with
`display=block` (as behdad.org and Eneri: text waits for its font rather
than flashing another). Each weight, style and script of a font is a
file of its own, fetched when first needed, so the page itself waits
too: hidden until every face it uses (bold, italic, Czech letters,
Persian, the music symbols) is in, or 3 seconds, whichever is first. The title is symmetric, as the name is (a
palindrome): HANNAH, centred over a small keyboard from A to G that
mirrors around D (the keyboard says "piano"; the word isn't needed).
Its keys play when tapped, A3 to G4, each lit while it sounds. The song
list keeps room for a scrollbar whether there is one or not, so a
filtered list too short to scroll doesn't shift the page.

## Privacy

No accounts, no analytics, nothing sent anywhere: the only outside
requests are for Google Fonts. Settings (mode, view, cats, speed, the
song filter) stay in the browser's localStorage. The microphone, when
she listens, is only analysed as it comes, on the device: nothing of it
is recorded, kept or sent.

## Not yet

- Scoring her playing (optional, later): Listen hears her notes, but
  nothing is counted.

## Checks

- `npm test`: every script parses; the songs are well formed; a
  recording's link reads back the same; Listen
  hears made-up piano notes as it should (test/listen.mjs).
- `npm run playtest`: headless Chrome, muted, at 1180×820: the song
  list; the first song played for real; songs stepped through on a
  made-up clock in both views, checking at each eighth of a beat that
  exactly the right keys are lit, with cats, the count-in and every note
  on the staff (every song with `ALL_SONGS=1`, else ten that cover the
  hard cases); space, taps, a hidden window; no page errors.  Its checks
  are in parts, each from a fresh page with nothing stored, shared among
  eight browsers at once (`WORKERS=`): about 20 seconds, 40 with every
  song.
- `scripts/ship.sh` plays every song through only when what's staged
  touches how songs are read, played or drawn.
- `npm run shot -- DIR [song]`: screenshots at the same size.
- `scripts/ship.sh "message"` runs all of that on exactly what's staged,
  then commits, pushes and deploys. To deploy is to pull `main` on the
  web host; the command for it is `git config hannah.deploy`, local to
  the checkout, not in the repo.
