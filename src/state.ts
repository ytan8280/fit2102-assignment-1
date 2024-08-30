export {initialState, reduceState, CreateNote, NotePress, Tick }

// Game state is modelled in one main object of type State, which contains collections of the game elements, each
// of which has type Body, each being a "body" participating in our simple physics system.

import { Body, State, Action, NoteSpecification,RandomNoteSpecification, Constants } from './types'
import { not, RNG } from "./util"

import * as Tone from "tone";

/////////////// INITIAL STATE SET UP////////////////////
class CreateNote implements Action {
    constructor(
        public readonly note: NoteSpecification,
    ) {}

    apply(s: State): State {
        const noteDuration = this.note.end - this.note.start;

        const column = noteDuration > 1 ? 2 : getColumnFromPitch(this.note.pitch); // Column 3 for long durations

        const newNote: Body = {
            noteId: `note-${s.objCount}`, // Unique ID
            positionX: getPositionXFromColumn(column), // Convert pitch to X position or column
            positionY: 0, // Start from top
            radius: Constants.RADIUS, // Default radius
            fillColor: getFillColorFromColumn(column), // Default color or adjust as needed
            viewType: 'note', // View type for rendering // Initialize velocity as needed
            createTime: (this.note.start * 1000) - 2000,
            user_played: this.note.user_played,
            instrument_name: this.note.instrument_name,
            velocity: this.note.velocity,
            pitch: this.note.pitch,
            start: this.note.start * 1000,
            end: this.note.end * 1000,
            tailHeight: noteDuration > 1 ? noteDuration * 1000 / 10 : 0
          };

        return {
            ...s,
            note: s.note.concat(newNote), // Add new note to the array
            objCount: s.objCount + 1 // Increment object counter
        };
    }
}

class NotePress implements Action {
  constructor(
    public readonly column: number,
    public readonly samples: { [key: string]: Tone.Sampler }
  ) {}

  apply(s: State): State {
    // Find the note to play based on the column and position
    const noteToPlay = s.note.find(
      note =>
        note.positionX === this.column &&
        note.positionY >= 320 &&
        note.positionY <= 360 &&
        note.user_played &&
        note.end - note.start < 1000
    );

    const longNoteToPlay = s.note.find(
      note =>
        note.positionX === this.column &&
        note.positionY >= 320 &&
        note.positionY <= 360 &&
        note.user_played &&
        note.end - note.start > 1000
    );

    
    if (noteToPlay) {
      // Play the note that matches the column and position
      playNote(noteToPlay, this.samples);

      const newConsecutiveCount = s.consecutiveNoteCount + 1;

      // Calculate new multiplier: starts at 1 and increases by 0.2 for every 10 consecutive notes
      const newMultiplier = 1 + Math.floor(newConsecutiveCount / 10) * 0.2;

      // Update the score with the multiplier
      const newScore = s.score + 10 * newMultiplier;

      return {
        ...s,
        score: newScore, // Update the score in state
        consecutiveNoteCount: newConsecutiveCount, // Update the consecutive note count
        multiplier: newMultiplier // Update the multiplier
      }
    }

    else if (longNoteToPlay) {
      const newConsecutiveCount = s.consecutiveNoteCount + 1;

      // Calculate new multiplier: starts at 1 and increases by 0.2 for every 10 consecutive notes
      const newMultiplier = 1 + Math.floor(newConsecutiveCount / 10) * 0.2;

      // Update the score with the multiplier
      const newScore = s.score + 10 * newMultiplier;

      return {
        ...s,
        score: newScore, // Update the score in state
        consecutiveNoteCount: newConsecutiveCount, // Update the consecutive note count
        multiplier: newMultiplier // Update the multiplier
      };
    } else {
      // Ensure only one action is executed per key press
      const currentPositionY = s.note.length > 0 ? s.note[0].positionY : 0;
      const randomNote = RandomNoteFunction(currentPositionY);
      playRandomNote(randomNote, this.samples);
      
      // Reset consecutive count and multiplier
      return {
        ...s,
        consecutiveNoteCount: 0, // Reset consecutive count
        multiplier: 1, // Reset multiplier
      };
    }
  }
}


// Function to play note using Tone.js
function playNote(note: NoteSpecification, samples: { [key: string]: Tone.Sampler }) {
  const noteName = Tone.Frequency(note.pitch, "midi").toNote();
  const sample = samples[note.instrument_name];
  
  if (sample) {
    sample.triggerAttackRelease(
      noteName,
      (note.end - note.start) / 1000, // Convert to seconds
      undefined,
      note.velocity / 7
    );
  }
}

  // Utility to map numeric pitch to column index based on ranges
  function getColumnFromPitch(pitch: string): number{
    const parsedPitch = parseInt(pitch, 10); // Convert pitch from string to number
  
    if (parsedPitch >= 59 && parsedPitch <= 65) {
      return 0; // Column 0 for pitch 59-65
    } else if (parsedPitch >= 66 && parsedPitch <= 68) {
      return 1; // Column 1 for pitch 66-68
    } else if (parsedPitch === 69) {
      return 2; // Column 2 for pitch 69
    } else if (parsedPitch >= 70 && parsedPitch <= 71) {
      return 3; // Column 3 for pitch 70-71
    } else{
      return -1
    }
    }
  
  // Utility to map column index to X position on the game board
  function getPositionXFromColumn(column: number): number {
    // Define column width and initial X position
    const positions = [40, 80, 120, 160]
    const positionX = positions[column]; // Initial X position for the first column
    return positionX;
  }
  
  function getFillColorFromColumn(column: number): string {
    // Define column width and initial X position
    const positions = ['url(#greenGradient)', 'url(#redGradient)', 'url(#blueGradient)', 'url(#yellowGradient)']
    const fillColor = positions[column]; // Initial X position for the first column
    return fillColor;
  }

/**
 * Function to generate a random NoteSpecification.
 */
function RandomNoteFunction(seed: number): RandomNoteSpecification {
  // const instruments = ["piano", "violin", "flute", "trumpet", "saxophone"];
  const instruments =  ["bass-electric", "violin", "piano", "trumpet", "saxophone", "trombone","flute"]
  
  // Generate random hash values
  const hash1 = RNG.hash(seed);
  const hash2 = RNG.hash(hash1);
  const hash3 = RNG.hash(hash2);
  const hash4 = RNG.hash(hash3);
  const hash5 = RNG.hash(hash4);
  // const hash6 = RNG.hash(hash5);

  // Randomly determine if the note is user-played
  const user_played = hash1 % 2 === 0; // 50% chance to be true or false

  // Randomly choose an instrument from the list
  const instrument_name = instruments[Math.floor(RNG.scaleToRange(hash2, 0, instruments.length))];

  // Randomly generate pitch between MIDI 21 (A0) and 108 (C8)
  const pitch = Math.floor(RNG.scaleToRange(hash3, 21, 108));

  // Randomly generate velocity in the range 0 to 1
  const velocity = RNG.scaleToRange(hash4, 0, 1);

  // Randomly generate start and end times (e.g., 0 to 0.5 seconds)
  const duration = RNG.scaleToRange(hash5, 0, 0.5);

  return {
      user_played,
      instrument_name,
      velocity,
      pitch: pitch.toString(), // Assuming pitch is stored as a string
      duration,
  };
}

function playRandomNote(note: RandomNoteSpecification, samples: { [key: string]: Tone.Sampler }) {
  const noteName = Tone.Frequency(note.pitch, "midi").toNote();
  const sample = samples[note.instrument_name];
  
  if (sample) {
    sample.triggerAttackRelease(
      noteName,
      note.duration,
      undefined,
      note.velocity / 10
    );
  }
}

const
    initialState: State = {
        time: 0,
        note: [],
        exit: [],
        objCount:  0,
        score: 0,
        multiplier: 1,
        consecutiveNoteCount: 0,
        gameOver: false,
    };

//////////////// STATE UPDATES //////////////////////
class Tick implements Action {
  constructor(public readonly elapsed: number) {}

  apply(s: State): State {
    const expired = (n: Body) => {
      const tailHeight = n.tailHeight || 0; // Use tailHeight if defined, otherwise 0
      return n.positionY >= (360 + tailHeight); // Check if the note should be expired
    };
      // const
      //     expired = (n: Body) => n.positionY >= 360,
    const expiredNotes: Body[] = s.note.filter(expired);
    const activeNotes = s.note.filter(not(expired));
    console.log(this.elapsed)

    const gameOver = this.elapsed > 500 && activeNotes.length === 0;


      return {
          ...s,
          note: activeNotes.map(Tick.moveNote),
          exit: s.exit.concat(expiredNotes),
          time: this.elapsed,
          score: s.score,
          multiplier: s.multiplier,
          gameOver: gameOver,

      };
  }

  static moveNote = (n: Body): Body => ({
      ...n,
      positionY: n.positionY + 1.75
  });
}

const

    /**
     * state transducer
     * @param s input State
     * @param action type of action to apply to the State
     * @returns a new State 
     */
    reduceState = (s: State, action: Action) => action.apply(s);