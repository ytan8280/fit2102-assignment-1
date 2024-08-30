import "./style.css";

import { fromEvent, interval, merge, Observable, of, from, timer, mergeMap, Subscription } from "rxjs";
import { map, filter, scan, withLatestFrom, take, startWith } from "rxjs/operators";
import { State, Key, Event, Action, NoteSpecification, Constants, ActiveNote, KeyUpDownEvent } from './types';
import { initialState, reduceState, CreateNote, Tick, PressNote } from './state';
import { parseCSV } from "./util";
import { updateView } from './view';
import * as Tone from "tone";
import { SampleLibrary } from "./tonejs-instruments";

/**
 * Initializes the game by setting up observables for handling notes, key presses, and game state.
 * @param csvContents - The CSV file content as a string that contains note specifications.
 * @param samples - A dictionary of Tone.js Samplers for different instruments.
 */
export function main(csvContents: string, samples: { [key: string]: Tone.Sampler }) {
  // Get the SVG element where notes will be drawn
  const svg = document.querySelector("#svgCanvas") as SVGGraphicsElement & HTMLElement;

  // Set the dimensions of the SVG canvas
  svg.setAttribute("height", `${Constants.CANVAS_HEIGHT}`);
  svg.setAttribute("width", `${Constants.CANVAS_WIDTH}`);

  // Parse CSV content into note specifications
  const notes: NoteSpecification[] = parseCSV(csvContents);

  // Create an observable stream of note creation actions based on the start time of each note
  const noteStream$ = of(...notes).pipe(
    mergeMap(note =>
      timer(note.start * 1000).pipe(
        map(() => new CreateNote(note))
      )
    )
  );

  // Create a game clock observable that ticks every 10 milliseconds
  const gameClock$ = interval(10).pipe(map(elapsed => new Tick(elapsed)));

  /**
   * Creates an observable that emits key events filtered by the specified event type and key code.
   * @param e - The event type ('keydown' or 'keyup').
   * @param k - The key code to filter by (e.g., 'KeyH').
   * @returns An observable that emits keyboard events matching the specified key code.
   */
  const key$ = (e: Event, k: Key) => 
    fromEvent<KeyboardEvent>(document, e).pipe(
      filter(({ code }) => code === k)
    );

  // Create observables for specific key presses and map them to NotePress actions
  const pressHDown$ = key$('keydown', 'KeyH').pipe(map(_ => new PressNote(40, samples, activeNotes)));
  const pressJDown$ = key$('keydown', 'KeyJ').pipe(map(_ => new PressNote(80, samples, activeNotes)));
  const pressKDown$ = key$('keydown', 'KeyK').pipe(map(_ => new PressNote(120, samples, activeNotes)));
  const pressLDown$ = key$('keydown', 'KeyL').pipe(map(_ => new PressNote(160, samples, activeNotes)));

  // Merge all action streams into a single observable
  const action$: Observable<Action> = merge(gameClock$, noteStream$, pressHDown$, pressJDown$, pressKDown$, pressLDown$);

  // Create a state observable that updates based on actions
  const state$: Observable<State> = action$.pipe(
    scan((state: State, action: Action) => reduceState(state, action), initialState),
    mergeMap(state => of(state))
  );

  // Track played notes to avoid re-playing the same notes
  const playedNoteIds = new Set<String>();

  /**
   * Handles side effects such as playing notes that should be played and updating the view.
   * @param state - The current game state.
   */
  const handleSideEffects = (state: State) => {
    // Find a note that should be played and has not been played yet
    const noteToPlay = 
    state.note.find(note => note.positionY >= 350 && 
                            note.positionY <= 360 && 
                            !note.user_played && 
                            !playedNoteIds.has(note.noteId));
  
    if (noteToPlay) {
      playNote(noteToPlay, samples);
      playedNoteIds.add(noteToPlay.noteId);
    }

    // Update the view based on the current state
    updateView(() => {})(state);
  }

  // Subscribe to the state observable and handle side effects
  const subscription: Subscription = state$.subscribe(state => {
    handleSideEffects(state);
    // Unsubscribe if the game is over
    if (state.gameOver) {
      subscription.unsubscribe();
    }
  });

  /**
   * Merges key down and key up events into a single observable stream.
   * @returns An observable stream of key up and key down events.
   */
  function mergeKeyUpDown(): Observable<KeyUpDownEvent> {
    const keyDown$ = fromEvent<KeyboardEvent>(document, "keydown").pipe(
      filter(event => ['H', 'J', 'K', 'L'].includes(event.key.toUpperCase())),
      map(event => ({
        start: true,
        key: event.key.toUpperCase(),
      }))
    );

    const keyUp$ = fromEvent<KeyboardEvent>(document, "keyup").pipe(
      filter(event => ['H', 'J', 'K', 'L'].includes(event.key.toUpperCase())),
      map(event => ({
        start: false,
        key: event.key.toUpperCase(),
      })),
      take(1)
    );

    return keyDown$.pipe(
      mergeMap((keyDownEvent) =>
        keyUp$.pipe(
          startWith(keyDownEvent)
        )
      )
    );
  }

  // Map keys to their corresponding column positions
  const keys = ['H', 'J', 'K', 'L'];

  // Track currently active notes by key
  const activeNotes: Map<string, ActiveNote> = new Map();

  // Create observables for each key and handle note playing and releasing
  from(keys).pipe(
    mergeMap(key =>
      mergeKeyUpDown().pipe(
        withLatestFrom(state$),
        map(([event, state]) => {
          // Map key events to columns and find notes with tails that match the key press
          const keyMap: { [key: string]: number } = {
            'H': 40,
            'J': 80,
            'K': 120,
            'L': 160
          };

          const column = keyMap[event.key];
          if (column === undefined) return { event, note: null };

          const noteWithTail = event.start ? 
            state.note.find(note =>
              note.positionX === column &&
              note.tailHeight !== undefined &&
              note.tailHeight > 0 &&
              note.positionY >= 320 &&
              note.positionY <= 360
            ) :
            null;

          return { event, note: noteWithTail };
        })
      )
    )
  ).subscribe(({ event, note }) => {

    if (event.start && note) {
      playNoteWithTail(note, samples);
      activeNotes.set(event.key, {
        note: note,
        instrument: note.instrument_name,
      });
    } 
    else if (!event.start) {
      const activeNote = activeNotes.get(event.key);
      if (activeNote) {
        const noteName = Tone.Frequency(activeNote.note.pitch, "midi").toNote();
        samples[activeNote.instrument].triggerRelease(noteName);
        activeNotes.delete(event.key);
      }
    }
  });
}

// Check if running in a browser environment
if (typeof window !== "undefined") {
  // Load samples from the SampleLibrary
  const samples = SampleLibrary.load({
    instruments: [
      "bass-electric",
      "violin",
      "piano",
      "trumpet",
      "saxophone",
      "trombone",
      "flute"
    ],
    baseUrl: "samples/",
  });

  /**
   * Starts the game when the mouse is clicked.
   * @param contents - The CSV file content as a string.
   */
  const startGame = (contents: string) => {
    document.body.addEventListener("mousedown", () => main(contents, samples), { once: true });
  };

  // Get base URL for fetching assets
  const { protocol, hostname, port } = new URL(import.meta.url);
  const baseUrl = `${protocol}//${hostname}${port ? `:${port}` : ""}`;

  // Wait for Tone.js to load, then fetch the CSV file and start the game
  Tone.ToneAudioBuffer.loaded().then(() => {
    for (const instrument in samples) {
      samples[instrument].toDestination();
      samples[instrument].release = 0.5;
    }

    fetch(`${baseUrl}/assets/${Constants.SONG_NAME}.csv`)
      .then((response) => response.text())
      .then((text) => startGame(text))
      .catch((error) => console.error("Error fetching the CSV file:", error));
  });
}

/**
 * Plays a note using the specified sample library.
 * @param note - The note specification.
 * @param samples - A dictionary of Tone.js Samplers for different instruments.
 */
function playNote(note: NoteSpecification, samples: { [key: string]: Tone.Sampler }) {
  const noteName = Tone.Frequency(note.pitch, "midi").toNote();
  const sample = samples[note.instrument_name];
  
  if (sample) {
    sample.triggerAttackRelease(
      noteName,
      (note.end - note.start) / 1000,
      undefined,
      note.velocity
    );
  }
}

/**
 * Plays a note with a tail (sustain) using the specified sample library.
 * @param note - The note specification.
 * @param samples - A dictionary of Tone.js Samplers for different instruments.
 */
function playNoteWithTail(note: NoteSpecification, samples: { [key: string]: Tone.Sampler }) {
  const noteName = Tone.Frequency(note.pitch, "midi").toNote();
  const sample = samples[note.instrument_name];
  
  if (sample) {
    sample.triggerAttack(
      noteName,
      undefined,
      note.velocity
    );
  }
}


