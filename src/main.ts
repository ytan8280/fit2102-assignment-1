import "./style.css";

import { fromEvent, interval, merge, Observable, of, from, timer, mergeMap, Subscription } from "rxjs";
import { map, filter, scan, withLatestFrom, take, startWith } from "rxjs/operators";
import { State, Key, Event, Action, NoteSpecification, Constants, ActiveNote, KeyUpDownEvent } from './types'
import { initialState, reduceState, CreateNote, Tick, NotePress } from './state'
import { parseCSV } from "./util";
import { updateView } from './view'
import * as Tone from "tone";
import { SampleLibrary } from "./tonejs-instruments";


export function main(csvContents: string, samples: { [key: string]: Tone.Sampler }) {
  const startButton = document.querySelector("#startButton") as HTMLElement;

  const startGame = () => {
    if (Tone.context.state !== 'running') {
      Tone.context.resume().then(() => console.log('AudioContext resumed.'));
    }
    startButton.style.display = 'none';
  }

  startButton.addEventListener("click", startGame);

  const svg = document.querySelector("#svgCanvas") as SVGGraphicsElement & HTMLElement;
  const preview = document.querySelector("#svgPreview") as SVGGraphicsElement & HTMLElement;
  const gameover = document.querySelector("#gameOver") as SVGGraphicsElement & HTMLElement;
  const container = document.querySelector("#main") as HTMLElement;

  svg.setAttribute("height", `${Constants.CANVAS_HEIGHT}`);
  svg.setAttribute("width", `${Constants.CANVAS_WIDTH}`);

  const notes: NoteSpecification[] = parseCSV(csvContents);

  const noteStream$ = of(...notes).pipe(
    mergeMap(note =>
      timer(note.start * 1000).pipe(
        map(() => new CreateNote(note))
      )
    )
  );

  const gameClock$ = interval(10).pipe(map(elapsed => new Tick(elapsed)));

  const key$ = (e: Event, k: Key) => fromEvent<KeyboardEvent>(document, e).pipe(filter(({ code }) => code === k));
  const pressHDown$ = key$('keydown', 'KeyH').pipe(map(_ => new NotePress(40, samples)));
  const pressJDown$ = key$('keydown', 'KeyJ').pipe(map(_ => new NotePress(80, samples)));
  const pressKDown$ = key$('keydown', 'KeyK').pipe(map(_ => new NotePress(120, samples)));
  const pressLDown$ = key$('keydown', 'KeyL').pipe(map(_ => new NotePress(160, samples)));

  const action$: Observable<Action> = merge(gameClock$, noteStream$, pressHDown$, pressJDown$, pressKDown$, pressLDown$);

  const state$: Observable<State> = action$.pipe(
    scan((state: State, action: Action) => reduceState(state, action), initialState),
    mergeMap(state => of(state))
  );

  const handleSideEffects = (state: State) => {
    const noteToPlay = state.note.find(note => note.positionY >= 350 && note.positionY <= 360 && !note.user_played && !playedNoteIds.has(note.noteId));
  
    if (noteToPlay) {
      playNote(noteToPlay, samples);
      playedNoteIds.add(noteToPlay.noteId);
    }

    updateView(() => {})(state);
  }

  const subscription: Subscription = state$.subscribe(state => {
    handleSideEffects(state);
    if (state.gameOver) {
      subscription.unsubscribe();
    }
  });

  const keyPress$ = merge(
    key$('keydown', 'KeyH'),
    key$('keydown', 'KeyJ'),
    key$('keydown', 'KeyK'),
    key$('keydown', 'KeyL')
  );

  const playedNoteIds = new Set<String>();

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

  const keys = ['H', 'J', 'K', 'L'];

  const activeNotes: Map<string, ActiveNote> = new Map();

  from(keys).pipe(
    mergeMap(key =>
      mergeKeyUpDown().pipe(
        withLatestFrom(state$),
        map(([event, state]) => {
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
    const keyMap: { [key: string]: string } = {
      'H': 'green',
      'J': 'red',
      'K': 'blue',
      'L': 'yellow'
    };

    if (event.start && note) {
      playNoteWithTail(note, samples);
      activeNotes.set(event.key, {
        note: note,
        instrument: note.instrument_name,
      });
    } else if (!event.start) {
      const activeNote = activeNotes.get(event.key);
      if (activeNote) {
        const noteName = Tone.Frequency(activeNote.note.pitch, "midi").toNote();
        samples[activeNote.instrument].triggerRelease(noteName);
        activeNotes.delete(event.key);
      }
    }
  });
}

if (typeof window !== "undefined") {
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

  const startGame = (contents: string) => {
    document.body.addEventListener("mousedown", () => main(contents, samples), { once: true });
  };

  const { protocol, hostname, port } = new URL(import.meta.url);
  const baseUrl = `${protocol}//${hostname}${port ? `:${port}` : ""}`;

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
