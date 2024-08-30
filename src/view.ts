export { updateView };

import { State } from './types';
import { attr } from './util';

/**
 * Creates a new SVG element with the given namespace, name, and attributes.
 * @param namespace - The namespace URI for the SVG element.
 * @param name - The name of the SVG element to create.
 * @param props - A record of attributes to set on the SVG element.
 * @returns The newly created SVG element.
 */
function createSvgElement<T extends SVGElement>(
  namespace: string | null,
  name: string,
  props: Record<string, string> = {}
): T {
  const elem = document.createElementNS(namespace, name) as T;
  Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, v));
  return elem;
}

/**
 * Updates the view of the game based on the current state.
 * @param onFinish - A callback function to be called when the game is over.
 * @returns A function that takes the current game state and updates the view.
 */
function updateView(onFinish: () => void) {
  return (s: State): void => {
    // Get the SVG canvas element where game elements are rendered
    const svgCanvas = document.getElementById('svgCanvas');
    if (!svgCanvas) return; // Exit if the SVG canvas is not found

    /**
     * Updates the text content of an element with the specified ID.
     * @param id - The ID of the element to update.
     * @param text - The new text content to set.
     */
    const updateTextContentbyId = (id: string, text: string) => {
      const element = document.getElementById(id);
      if (element) {
        element.textContent = text;
      }
    };

    // Update the score and multiplier text elements
    updateTextContentbyId('scoreText', `${s.score}`);
    updateTextContentbyId('multiplierText', `${s.multiplier}`);

    // Show or hide the "Game Over" element based on the game state
    const gameOverElement = document.getElementById('gameOver');
    if (gameOverElement) {
      gameOverElement.setAttribute('visibility', s.gameOver ? 'visible' : 'hidden');
    }

    // Call the onFinish callback if the game is over
    if (s.gameOver) {
      onFinish();
    }

    // Remove elements for notes that have exited the screen
    s.exit.forEach(note => {
      /**
       * Removes an SVG element by its ID.
       * @param id - The ID of the element to remove.
       */
      const removeElementById = (id: string) => {
        const element = document.getElementById(id);
        if (element) {
          svgCanvas.removeChild(element);
        }
      };
      removeElementById(note.noteId);
      removeElementById(`${note.noteId}-tail`);
    });

    // Update or create elements for notes that are still active
    s.note.forEach(note => {
      if (note.user_played) {
        let noteElement: SVGCircleElement | null = document.getElementById(note.noteId);
        const noteDuration = note.end - note.start;

        // Hide the note if it has moved past the visible area
        if (note.positionY >= 360 && noteElement) {
          noteElement.style.visibility = 'hidden';
        }

        // Handle long notes with a tail
        if (noteDuration > 1000) {
          let noteTailElement: SVGRectElement | null = document.getElementById(`${note.noteId}-tail`);
          if (!noteTailElement) {
            // Create a new tail element if it doesn't exist
            noteTailElement = createSvgElement<SVGRectElement>('http://www.w3.org/2000/svg', 'rect', {
              id: `${note.noteId}-tail`,
              fill: note.fillColor,
            });
            svgCanvas.appendChild(noteTailElement);
          }

          // Calculate the visible part of the tail and update its attributes
          const fullTailHeight = noteDuration / 10;
          const tailTopY = note.positionY - fullTailHeight;
          const tailVisibleHeight = Math.max(0, Math.min(fullTailHeight, 360 - tailTopY));

          attr(noteTailElement, {
            x: note.positionX - note.radius,
            y: Math.min(note.positionY - fullTailHeight, 360),
            width: note.radius * 2,
            height: tailVisibleHeight,
          });
        }

        // Create or update the note element
        if (!noteElement) {
          noteElement = createSvgElement<SVGCircleElement>('http://www.w3.org/2000/svg', 'circle', {
            id: note.noteId,
            r: String(note.radius),
            fill: note.fillColor,
          });
          svgCanvas.appendChild(noteElement);
        }

        attr(noteElement, {
          cx: note.positionX,
          cy: note.positionY,
        });

        // Call the onFinish callback if the game is over
        if (s.gameOver) {
          onFinish();
        }
      }
    });
  };
}
