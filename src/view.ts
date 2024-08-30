export { updateView }

import { State, Body, Note, Constants, NoteSpecification } from './types';
import { attr, isNotNullOrUndefined } from './util';
import * as Tone from "tone";
import { SampleLibrary } from "./tonejs-instruments";
import { Instrument } from "tone/build/esm/instrument/Instrument";
import { Samples } from "tone/build/esm/core/type/Units";
import { interval } from 'rxjs';
import { scan, takeWhile } from 'rxjs/operators';

let samples: { [key: string]: Tone.Sampler } = {};

function createSvgElement<T extends SVGElement>(
  namespace: string | null,
  name: string,
  props: Record<string, string> = {}
): T {
  const elem = document.createElementNS(namespace, name) as T;
  Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, v));
  return elem;
}

function updateView(onFinish: () => void) {
  return function (s: State): void {
    const svg = document.getElementById('svgCanvas');
    if (!svg) return;

    const scoreText = document.getElementById('scoreText');
    if (scoreText) {
      scoreText.textContent = `${s.score}`;
    }

    const multiplierText = document.getElementById('multiplierText');
    if (multiplierText) {
      multiplierText.textContent = `${s.multiplier}`;
    }

    // Handle game over state
    const gameOverElement = document.getElementById('gameOver');
    if (s.gameOver) {
      if (gameOverElement) {
        gameOverElement.setAttribute('visibility', 'visible');
      }
      onFinish();
    } else {
      if (gameOverElement) {
        gameOverElement.setAttribute('visibility', 'hidden');
      }
    }

    s.exit.forEach(note => {
      const noteElement = document.getElementById(note.noteId);
      if (noteElement) {
        svg.removeChild(noteElement);
      }

      const tailElement = document.getElementById(`${note.noteId}-tail`);
      if (tailElement) {
        svg.removeChild(tailElement);
      }
    });

    s.note.forEach(note => {
      if (note.user_played) {
        let noteElement = document.getElementById(note.noteId);

        const noteDuration = note.end - note.start;
        if (note.positionY >= 360 && noteElement) {
          noteElement.style.visibility = 'hidden';
        }
        if (noteDuration > 1000) {
          let tailElement: SVGRectElement | null = document.getElementById(`${note.noteId}-tail`) as SVGRectElement;

          if (!tailElement) {
            tailElement = createSvgElement<SVGRectElement>('http://www.w3.org/2000/svg', 'rect', {
              id: `${note.noteId}-tail`,
              fill: note.fillColor,
            });
            svg.appendChild(tailElement);
          }

          const fullTailHeight = noteDuration / 10;
          let visibleTailHeight = fullTailHeight;
          const tailTopY = note.positionY - fullTailHeight;
          if (tailTopY > 360) {
            visibleTailHeight = 0;
          } else if (note.positionY > 360) {
            visibleTailHeight = 360 - tailTopY;
          }

          attr(tailElement, {
            x: note.positionX - note.radius,
            y: Math.min(note.positionY - fullTailHeight, 360),
            width: note.radius * 2,
            height: visibleTailHeight,
          });
        }

        if (!noteElement) {
          noteElement = createSvgElement<SVGCircleElement>('http://www.w3.org/2000/svg', 'circle', {
            id: note.noteId,
            r: String(note.radius),
            fill: note.fillColor,
          });
          svg.appendChild(noteElement);
        }

        attr(noteElement, {
          cx: note.positionX,
          cy: note.positionY
        });
        if (s.gameOver) {
          onFinish();
      }
      }
    });
  };
}

/**
 * Function to update element attributes
 * @param element The DOM element
 * @param attributes Attributes to update
 */
function attrs(element: Element, attributes: { [key: string]: any }) {
    Object.keys(attributes).forEach(key => {
        element.setAttribute(key, attributes[key]);
    });
}