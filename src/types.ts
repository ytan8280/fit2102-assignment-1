export { Constants }
export type { Note, ObjectId, Body, State, ViewType, Key, Event, Action, NoteSpecification, RandomNoteSpecification, Samples, ActiveNote, KeyUpDownEvent }
import * as Tone from "tone";

// Constants used throughout the application
const Constants = {
  CANVAS_WIDTH: 200,
  CANVAS_HEIGHT: 400,
  TICK_RATE_MS: 500,
  SONG_NAME: "RockinRobin",
  RADIUS: 0.07 * 200,
  TAIL_WIDTH: 10,
  startY: 0,
  finalY: 350,
  duration: 2000,
  frameRate: 10,
} as const; // Ensures that the object is immutable

// Type definitions for various aspects of the game

// Represents the keys used to play notes
type Key = "KeyH" | "KeyJ" | "KeyK" | "KeyL";

// Defines the possible events for keyboard interactions
type Event = "keydown" | "keyup" | "keypress";

// Represents the type of view in the game, in this case, it's only 'note'
type ViewType = 'note';

// Defines the structure of the samples used in the game, keyed by instrument name
type Samples = {
  [key: string]: Tone.Sampler;
};

// Represents a note with essential visual properties
type Note = Readonly<{ 
  noteId: string,
  positionX: number, 
  positionY: number,
  radius: number,
  fillColor: string 
}>;

// Describes the properties of a note as specified in a CSV file or other input
type NoteSpecification = {
  user_played: boolean;
  instrument_name: string;
  velocity: number;
  pitch: string;
  start: number;
  end: number;
};

// Specifies the properties of a randomly generated note
type RandomNoteSpecification = {
  user_played: boolean;
  instrument_name: string;
  velocity: number;
  pitch: string;
  duration: number;
};

// Represents an object with a unique identifier and creation time
type ObjectId = Readonly<{ 
  id: string, 
  createTime: number 
}>;

// Defines the structure of a note including additional properties for game logic
type Body = Readonly<{
  noteId: string,
  positionX: number,
  positionY: number,
  radius: number,
  fillColor: string,
  viewType: ViewType,
  user_played: boolean,
  instrument_name: string,
  velocity: number,
  pitch: string,
  start: number,
  end: number,
  tailHeight?: number
}>;

// Represents the overall state of the game
type State = Readonly<{
  time: number,
  note: ReadonlyArray<Body>; 
  exit: ReadonlyArray<Body>; 
  objCount: number,
  score: number,
  multiplier: number,
  consecutiveNoteCount: number,
  gameOver: boolean,
}>;

// Defines the structure of an action that can be applied to the state
interface Action {
  apply(s: State): State;
}

// Represents an active note with its associated instrument
type ActiveNote = {
  note: Body;
  instrument: string;
};

// Describes a key event with information about whether the key is pressed or released
type KeyUpDownEvent = Readonly<{
  start: boolean;
  key: string;
}>;