// Common Asteroids type definitions
export { Constants }
export type { Note, ObjectId, Body, State, ViewType, Key, Event, Action, NoteSpecification, RandomNoteSpecification, Samples, ActiveNote, KeyUpDownEvent }
import * as Tone from "tone";
import { SampleLibrary } from "./tonejs-instruments";
import { Instrument } from "tone/build/esm/instrument/Instrument";

import { Vec } from './util'

const
  Constants = {
    //Viewport
    CANVAS_WIDTH: 200,
    CANVAS_HEIGHT: 400,

    //Constants
    TICK_RATE_MS: 500,
    SONG_NAME: "RockinRobin",

    //Note
    RADIUS: 0.07 * 200,
    TAIL_WIDTH: 10,

    //NoteAttribute
    startY : 0,
    finalY : 350,
    duration : 2000,
    frameRate : 10,
  } as const

/**
 * a string literal type for each key used in game control
 */
type Key = "KeyH" | "KeyJ" | "KeyK" | "KeyL";

/**
 * only input events are keydown and up
 */
type Event = "keydown" | "keyup" | "keypress";

/**
 * our game has the following view element types
 */
type ViewType = 'note'

// Define the type for `samples`
type Samples = {
  [key: string]: Tone.Sampler;
};

type Note = Readonly<{ 
  noteId: string,
  positionX: number, 
  positionY: number,
  radius: number,
  fillColor: string }>


type NoteSpecification = {
  user_played: boolean;
  instrument_name: string;
  velocity: number;
  pitch: string;
  start: number;
  end: number;
}

type RandomNoteSpecification = {
  user_played: boolean;
  instrument_name: string;
  velocity: number;
  pitch: string;
  duration: number;
}

/**
 * ObjectIds help us identify objects and manage objects which timeout (such as bullets)
 */
type ObjectId = Readonly<{ id: string, createTime: number }>

interface IBody extends Note, ObjectId {
  viewType: ViewType,
}

/**
 * Every object that participates in physics is a Body
 */
// type Body = Readonly<IBody>

// Updated Body type
type Body = Readonly<{
  noteId: string,
  positionX: number,
  positionY: number,
  radius: number,
  fillColor: string,
  viewType: ViewType,
  createTime: number,
  user_played: boolean,
  instrument_name: string,
  velocity: number,
  pitch: string,
  start: number,
  end: number,
  tailHeight?: number
}>;

/**
 * Game state
 */
type State = {
  time: number,
  note: Body[],
  exit: Body[],
  objCount: number,
  score: number,
  multiplier: number,
  consecutiveNoteCount: number,
  gameOver: boolean,
}

/**
 * Actions modify state
 */
interface Action {
  apply(s: State): State;
}

type ActiveNote = {
  note: Body;
  instrument: string;
};

type KeyUpDownEvent = Readonly<{
  start: boolean;
  key: string;
}>;