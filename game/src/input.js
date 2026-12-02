// Keyboard and mouse input for Ember Harvest.
//
// The basket follows the mouse, and the arrow keys (or A / D) nudge it. The
// class only records what happened; the world decides what each press means
// (start, restart, mute, dash), so the same input works on the title screen,
// in play and on the game-over screen. Space, either Shift, or a right-click
// is a dash; a left-click starts or restarts the game.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    // Basket target in canvas pixels, or null until the mouse has moved.
    this.mouseX = null;
    this.leftHeld = false;
    this.rightHeld = false;
    // Edge-triggered presses, consumed once per frame by the world.
    this.pressed = new Set();
    this.clicked = false;
    this.rightClicked = false;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.pressed.add(event.code);
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') this.leftHeld = true;
      if (event.code === 'ArrowRight' || event.code === 'KeyD') this.rightHeld = true;
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'Space') {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') this.leftHeld = false;
      if (event.code === 'ArrowRight' || event.code === 'KeyD') this.rightHeld = false;
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scale = canvas.width / rect.width;
      this.mouseX = (event.clientX - rect.left) * scale;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scale = canvas.width / rect.width;
      this.mouseX = (event.clientX - rect.left) * scale;
      if (event.button === 0) this.clicked = true;
      if (event.button === 2) this.rightClicked = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('blur', () => {
      this.leftHeld = false;
      this.rightHeld = false;
    });
  }

  // True once if the key was pressed since the last frame.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // True once if the canvas was clicked since the last frame.
  wasClicked() {
    return this.clicked;
  }

  // True once if the canvas was right-clicked since the last frame.
  wasRightClicked() {
    return this.rightClicked;
  }

  // Clear the edge-triggered presses at the end of each frame.
  endFrame() {
    this.pressed.clear();
    this.clicked = false;
    this.rightClicked = false;
  }
}
