import { Body, State, Action, NoteSpecification, RandomNoteSpecification, Constants, ActiveNote } from './types';
import { not, RNG } from "./util";
import * as Tone from "tone";

export { initialState, reduceState, CreateNote, PressNote, Tick };

/**
 * Action class to create a new note.
 */
class CreateNote implements Action {
    constructor(
        public readonly note: NoteSpecification,
    ) {}

    /**
     * Applies the CreateNote action to the game state.
     * @param s - The current game state.
     * @returns The updated game state with the new note added.
     */
    apply(s: State): State {
        const noteDuration = this.note.end - this.note.start;
        const column = noteDuration > 1 ? 2 : getColumnFromPitch(this.note.pitch);
        const newNote: Body = {
            noteId: `note-${s.objCount}`,
            positionX: getPositionXFromColumn(column),
            positionY: 0,
            radius: Constants.RADIUS,
            fillColor: getFillColorFromColumn(column),
            viewType: 'note',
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
            note: s.note.concat(newNote),
            objCount: s.objCount + 1
        };
    }
}

/**
 * Action class for handling note presses.
 */
class PressNote implements Action {
    constructor(
        public readonly column: number,
        public readonly samples: { [key: string]: Tone.Sampler },
        private readonly activeKeys: Map<string, ActiveNote>
    ) {}

    /**
     * Applies the NotePress action to the game state.
     * @param s - The current game state.
     * @returns The updated game state based on the note press.
     */
    apply(s: State): State {
        // Find a note to play based on the current column and position
        const noteToPlay = s.note.find(
            note =>
                note.positionX === this.column &&
                note.positionY >= 320 &&
                note.positionY <= 360 &&
                note.user_played &&
                note.end - note.start < 1000
        );

        // Find a long note to play if no short note is found
        const longNoteToPlay = s.note.find(
            note =>
                note.positionX === this.column &&
                note.positionY >= 320 &&
                note.positionY <= 360 &&
                note.user_played &&
                note.end - note.start > 1000
        );

        const newConsecutiveCount = s.consecutiveNoteCount + 1;
        const newMultiplier = 1 + Math.floor(newConsecutiveCount / 10) * 0.2;
        const newScore = s.score + 10 * newMultiplier;

        if (noteToPlay) {
            playNote(noteToPlay, this.samples);

            return {
                ...s,
                score: newScore,
                consecutiveNoteCount: newConsecutiveCount,
                multiplier: newMultiplier
            };
        } 
        else if (longNoteToPlay) {
            return {
                ...s,
                score: newScore,
                consecutiveNoteCount: newConsecutiveCount,
                multiplier: newMultiplier
            };

        } 
        else {
            // If no note was pressed correctly and no active keys, play a random note
            if (this.activeKeys.size === 0) {
                const currentPositionY = s.note.length > 0 ? s.note[0].positionY : 0;
                const randomNote = RandomNoteFunction(currentPositionY);
                playRandomNote(randomNote, this.samples);

                return {
                    ...s,
                    consecutiveNoteCount: 0,
                    multiplier: 1
                };
            }
            return {
                ...s,
                consecutiveNoteCount: 0,
                multiplier: 1
            };
        }
    }
}

/**
 * Plays a note using the Tone.js Sampler.
 * @param note - The note specification to play.
 * @param samples - A dictionary of Tone.js Samplers for different instruments.
 */
function playNote(note: NoteSpecification, samples: { [key: string]: Tone.Sampler }) {
    const noteName = Tone.Frequency(note.pitch, "midi").toNote();
    const sample = samples[note.instrument_name];
    if (sample) {
        sample.triggerAttackRelease(
            noteName,
            (note.end - note.start) / 1000, // Duration in seconds
            undefined,
            note.velocity / 5 // Normalized velocity
        );
    }
}

/**
 * Determines the column based on the pitch of the note.
 * @param pitch - The pitch of the note.
 * @returns The column number for the note.
 */
function getColumnFromPitch(pitch: string): number {
    const parsedPitch = parseInt(pitch, 10);
    if (parsedPitch >= 59 && parsedPitch <= 65) {
        return 0; // Column 0 for pitches in range [59, 65]
    } else if (parsedPitch >= 66 && parsedPitch <= 68) {
        return 1; // Column 1 for pitches in range [66, 68]
    } else if (parsedPitch === 69) {
        return 2; // Column 2 for pitch 69
    } else if (parsedPitch >= 70 && parsedPitch <= 71) {
        return 3; // Column 3 for pitches in range [70, 71]
    } else {
        return 1; // Default column if pitch does not match any range
    }
}

/**
 * Maps a column number to its corresponding X position on the screen.
 * @param column - The column number.
 * @returns The X position for the column.
 */
function getPositionXFromColumn(column: number): number {
    const positions = [40, 80, 120, 160];
    return positions[column];
}

/**
 * Maps a column number to its corresponding fill color.
 * @param column - The column number.
 * @returns The fill color for the column.
 */
function getFillColorFromColumn(column: number): string {
    const positions = ['url(#greenGradient)', 'url(#redGradient)', 'url(#blueGradient)', 'url(#yellowGradient)'];
    return positions[column];
}

/**
 * Generates a random note specification based on a seed value.
 * @param seed - The seed value to base the random generation on.
 * @returns A random note specification.
 */
function RandomNoteFunction(seed: number): RandomNoteSpecification {
    const instruments = ["bass-electric", "violin", "piano", "trumpet", "saxophone", "trombone", "flute"];
    const hash1 = RNG.hash(seed);
    const hash2 = RNG.hash(hash1);
    const hash3 = RNG.hash(hash2);
    const hash4 = RNG.hash(hash3);
    const hash5 = RNG.hash(hash4);
    const user_played = hash1 % 2 === 0;
    const instrument_name = instruments[Math.floor(RNG.scaleToRange(hash2, 0, instruments.length))];
    const pitch = Math.floor(RNG.scaleToRange(hash3, 21, 108));
    const velocity = RNG.scaleToRange(hash4, 0, 1);
    const duration = RNG.scaleToRange(hash5, 0, 0.5);

    return {
        user_played,
        instrument_name,
        velocity,
        pitch: pitch.toString(),
        duration
    };
}

/**
 * Plays a random note using the Tone.js Sampler.
 * @param note - The random note specification to play.
 * @param samples - A dictionary of Tone.js Samplers for different instruments.
 */
function playRandomNote(note: RandomNoteSpecification, samples: { [key: string]: Tone.Sampler }) {
    const noteName = Tone.Frequency(note.pitch, "midi").toNote();
    const sample = samples[note.instrument_name];
    if (sample) {
        sample.triggerAttackRelease(
            noteName,
            note.duration, // Duration in seconds
            undefined,
            note.velocity / 10 // Normalized velocity
        );
    }
}

/**
 * Initial state of the game.
 */
const initialState: State = {
    time: 0,
    note: [],
    exit: [],
    objCount: 0,
    score: 0,
    multiplier: 1,
    consecutiveNoteCount: 0,
    gameOver: false,
};

/**
 * Action class for updating the game state based on elapsed time.
 */
class Tick implements Action {
    constructor(public readonly elapsed: number) {}

    /**
     * Applies the Tick action to the game state.
     * @param s - The current game state.
     * @returns The updated game state based on the elapsed time.
     */
    apply(s: State): State {
        const expired = (n: Body) => {
            const tailHeight = n.tailHeight || 0;
            return n.positionY >= (360 + tailHeight);
        };

        const expiredNotes: Body[] = s.note.filter(expired);
        const activeNotes = s.note.filter(not(expired));
        const gameOver = this.elapsed > 500 && activeNotes.length === 0;

        return {
            ...s,
            note: activeNotes.map(Tick.moveNote),
            exit: s.exit.concat(expiredNotes),
            time: this.elapsed,
            score: s.score,
            multiplier: s.multiplier,
            gameOver: gameOver
        };
    }

    /**
     * Moves a note down by a fixed amount.
     * 1.75 - movePerFrame
     * @param n - The note to move.
     * @returns The note with its Y position updated.
     */
    static moveNote = (n: Body): Body => ({
        ...n,
        positionY: n.positionY + 1.75
    });
}

/**
 * Reduces the state based on an action.
 * @param s - The current state.
 * @param action - The action to apply.
 * @returns The updated state.
 */
const reduceState = (s: State, action: Action) => action.apply(s);
