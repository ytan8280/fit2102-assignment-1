export { not, attr, RNG };
import { NoteSpecification } from "./types";

/**
 * Parses CSV content to extract an array of NoteSpecifications.
 * Assumes the CSV format: user_played, instrument_name, velocity, pitch, start, end.
 * @param csvContent - The CSV content as a string.
 * @returns An array of NoteSpecification objects parsed from the CSV content.
 */
export function parseCSV(csvContent: string): NoteSpecification[] {
    // Split the CSV content into rows, removing any leading/trailing whitespace and ignoring the header row
    const rows = csvContent.trim().split("\n").slice(1);

    // Map each row to a NoteSpecification object
    return rows.map((row) => {
        const [user_played, instrument_name, velocity, pitch, start, end] = row.split(",");

        return {
            user_played: user_played.toLowerCase() === 'true',
            instrument_name,
            velocity: parseFloat(velocity) / 127, // Normalize velocity to the range [0, 1]
            pitch,
            start: parseFloat(start),
            end: parseFloat(end),
        };
    });
}

abstract class RNG {
    // Constants for Linear Congruential Generator (LCG)
    private static m = 0x80000000; // 2**31 (modulus)
    private static a = 1103515245; // multiplier
    private static c = 12345; // increment

    /**
     * Generates a hash value based on the seed using a Linear Congruential Generator (LCG).
     * @param seed - The seed value to generate the hash.
     * @returns A hash value derived from the seed.
     */
    public static hash = (seed: number) => (RNG.a * seed + RNG.c) % RNG.m;

    /**
     * Scales a hash value to the range [-1, 1].
     * @param hash - The hash value to be scaled.
     * @returns The scaled value in the range [-1, 1].
     */
    public static scale = (hash: number) => (2 * hash) / (RNG.m - 1) - 1;

    /**
     * Scales a hash value to the range [0, 1].
     * @param hash - The hash value to be scaled.
     * @returns The scaled value in the range [0, 1].
     */
    public static scaleToRange01 = (hash: number) => hash / RNG.m;

    /**
     * Scales a hash value to a specified range [min, max].
     * @param hash - The hash value to be scaled.
     * @param min - The minimum value of the target range.
     * @param max - The maximum value of the target range.
     * @returns The scaled value within the range [min, max].
     */
    public static scaleToRange = (hash: number, min: number, max: number) => {
        return RNG.scaleToRange01(hash) * (max - min) + min;
    }
}

/**
 * Inverts the boolean result of a given function.
 * @param f - A function that returns a boolean value.
 * @param x - The value to be tested by the function.
 * @returns A function that returns the inverse of the boolean result of f(x).
 */
const not = <T>(f: (x: T) => boolean) => (x: T) => !f(x);

/**
 * Sets multiple attributes on an SVG or DOM element at once.
 * @param e - The element to which attributes will be added.
 * @param o - A property bag where each key-value pair represents an attribute and its value.
 */
const attr = (e: Element, o: { [p: string]: unknown }) => { 
    for (const k in o) {
        e.setAttribute(k, String(o[k])); 
    }
}
