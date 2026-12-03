// input.js — keyboard and on-screen buttons for Anagram Cascade.
// The game logic owns the actions; this file only translates keys and
// taps into named moves: left, right, down, drop, pause, restart.

/**
 * Wire the controls. `actions` maps each move name to a function the game
 * calls when the player makes that move. Returns a cleanup function.
 */
export function bindInput(actions) {
  const onKey = (event) => {
    if (event.repeat && (event.key === ' ' || event.key === 'p' || event.key === 'P' || event.key === 'r' || event.key === 'R')) return;
    switch (event.key) {
      case 'ArrowLeft': event.preventDefault(); actions.left(); break;
      case 'ArrowRight': event.preventDefault(); actions.right(); break;
      case 'ArrowDown': event.preventDefault(); actions.down(); break;
      case ' ': event.preventDefault(); actions.drop(); break;
      case 'p': case 'P': actions.pause(); break;
      case 'r': case 'R': actions.restart(); break;
      default: break;
    }
  };
  document.addEventListener('keydown', onKey);

  const padButtons = [...document.querySelectorAll('#pad button')];
  const onTap = (event) => {
    const move = event.currentTarget.dataset.move;
    if (move === 'left') actions.left();
    else if (move === 'right') actions.right();
    else if (move === 'down') actions.down();
    else if (move === 'drop') actions.drop();
  };
  for (const btn of padButtons) btn.addEventListener('click', onTap);

  const pauseBtn = document.getElementById('pause-btn');
  const restartBtn = document.getElementById('restart-btn');
  pauseBtn.addEventListener('click', actions.pause);
  restartBtn.addEventListener('click', actions.restart);

  return () => {
    document.removeEventListener('keydown', onKey);
    for (const btn of padButtons) btn.removeEventListener('click', onTap);
    pauseBtn.removeEventListener('click', actions.pause);
    restartBtn.removeEventListener('click', actions.restart);
  };
}
