/**
 * Playfield in 3D
 *
 * Lays the cab's admin server page wheel.html over the table's movie: the 3D
 * model of the chosen table, seen from where the player's head is. Whether that
 * is wanted is a setting on the admin UI's Displays page; the page knows it, not
 * this theme. As long as the page has no picture (movie chosen, model still
 * loading, no model, server away) the movie underneath simply plays.
 *
 * "localhost" on purpose, not 127.0.0.1 like the wheel itself: to Chrome that is
 * another site, so the page gets a process of its own and unpacking a model does
 * not make the wheel stutter.
 *
 * Messages: see main.ts of wheel.html (virtualpin-admin, web/src/wheel).
 */

const PLAYFIELD_MODEL_ORIGIN = "http://localhost:7445";
const PLAYFIELD_MODEL_FADE = 1000; // let the launch / idle fade (800ms) finish first

let playfieldModelAway = false; // from the start of a launch until the game is over
let playfieldModel = null; // { frame, alive, table, sleepTimer, asleep }

function playfieldModelSend(message) {
  if (!playfieldModel || !playfieldModel.alive) return;
  playfieldModel.frame.contentWindow.postMessage(message, PLAYFIELD_MODEL_ORIGIN);
}

function playfieldModelFrame() {
  if (playfieldModel) return;
  const frame = document.createElement("iframe");
  frame.className = "playfield-model";
  frame.tabIndex = -1; // never takes the keys away from the wheel
  playfieldModel = { frame, alive: false, table: null, sleepTimer: null, asleep: false };

  window.addEventListener("message", (event) => {
    if (event.source !== frame.contentWindow || event.origin !== PLAYFIELD_MODEL_ORIGIN) return;
    const m = event.data || {};
    if (m.wheel === "hello") {
      playfieldModel.alive = true;
      if (playfieldModel.table && !playfieldModel.asleep) {
        playfieldModelSend({ wheel: "show", table: playfieldModel.table });
      }
    } else if (m.wheel === "model" && m.table === playfieldModel.table && !playfieldModel.asleep) {
      frame.classList.add("is-shown");
      // the movie cannot be seen any more: stop decoding it
      setTimeout(() => {
        if (frame.classList.contains("is-shown")) playfieldMovies((v) => v.pause());
      }, 400);
    } else if (m.wheel === "movie") {
      playfieldModelHide();
    }
  });

  // The admin server may start later than the wheel, or be restarted.
  const open = () => {
    if (playfieldModel.alive) return;
    if (!isIdle && !isGameRunning) frame.src = `${PLAYFIELD_MODEL_ORIGIN}/wheel.html`;
    setTimeout(open, 30000);
  };
  tableView.heroMedia.after(frame);
  open();
}

function playfieldMovies(act) {
  tableView.heroMedia.querySelectorAll("video").forEach(act);
}

function playfieldModelHide() {
  if (!playfieldModel.frame.classList.contains("is-shown")) return;
  playfieldModel.frame.classList.remove("is-shown");
  if (!playfieldModel.asleep && !isGameRunning) playfieldMovies((v) => v.play().catch(() => {}));
}

/** The wheel rests on this table. */
function playfieldModelShow(tableDirName) {
  if (windowName !== "table" || !tableView || !tableDirName) return;
  // a refresh that was still pending must not bring it back under a game or a dark screen
  if (playfieldModelAway || isIdle) return;
  playfieldModelFrame();
  clearTimeout(playfieldModel.sleepTimer);
  playfieldModel.asleep = false;
  if (playfieldModel.table !== tableDirName) playfieldModelHide();
  playfieldModel.table = tableDirName;
  playfieldModelSend({ wheel: "show", table: tableDirName });
}

/** A game starts, or nobody is there: once the screen is black, give the graphics card back. */
function playfieldModelSleep() {
  if (!playfieldModel) return;
  clearTimeout(playfieldModel.sleepTimer);
  playfieldModel.asleep = true;
  playfieldModel.sleepTimer = setTimeout(() => {
    playfieldModelHide();
    playfieldModelSend({ wheel: "sleep" });
  }, PLAYFIELD_MODEL_FADE);
}
