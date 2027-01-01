/**
 * Table Menu and Favorites
 * Tap Start: play. Hold Start: a small menu for the table under the wheel. The
 * legend at the bottom says so. Favorites are kept by the cab's admin server
 * (wheelfavorites.py), which edits VPinFE's own Favorites collection.
 */

const FAVORITES_URL = "http://localhost:7445/api/wheel/favorites";
const FAVORITES_LIST = "Favorites";
const HOLD_MS = 500;
const TABLE_MENU_IDLE_MS = 20000;

let favoriteTables = new Set(); // table folder names
let favoritesKnown = false; // no server, no stars and no menu entry
let selectButtons = []; // gamepad buttons that mean Start
let holdingSelect = false;
let tableMenu = null; // { node, items, at, table, timer, busy }

async function loadFavorites() {
  try {
    const answer = await (await fetch(FAVORITES_URL)).json();
    favoriteTables = new Set(answer.favorites);
    favoritesKnown = true;
  } catch (error) {
    favoritesKnown = false;
    setTimeout(loadFavorites, 30000); // the server may start later than the wheel
    return;
  }
  updateTableWindowCarousel();
}

async function loadSelectButtons() {
  const buttons = (await vpin.call("get_joymaping")) || {};
  selectButtons = String(buttons.joyselect || "")
    .split(",")
    .map((n) => parseInt(n, 10))
    .filter((n) => n >= 0);
}

function selectIsDown() {
  return Array.from(navigator.getGamepads()).some(
    (pad) =>
      pad && selectButtons.some((n) => pad.buttons[n] && pad.buttons[n].pressed),
  );
}

// Start went down. Let go soon = play, keep holding = menu. The Enter key has no
// hold: it plays at once.
function selectPressed(play) {
  if (!selectIsDown()) {
    play();
    return;
  }
  holdingSelect = true;
  const since = performance.now();
  const watch = setInterval(() => {
    if (!holdingSelect) {
      clearInterval(watch); // a launch from outside came in between
    } else if (!selectIsDown()) {
      clearInterval(watch);
      holdingSelect = false;
      play();
    } else if (performance.now() - since >= HOLD_MS) {
      clearInterval(watch);
      holdingSelect = false;
      openTableMenu(play);
    }
  }, 15);
}

function openTableMenu(play) {
  const table = (vpin.tableData || [])[currentTableIndex];
  if (!table || !tableView) return;
  closeTableMenu();

  const marked = favoriteTables.has(table.tableDirName);
  const items = [{ label: "Play", run: play }];
  if (favoritesKnown) {
    items.push({
      label: marked ? "★ Remove from Favorites" : "★ Add to Favorites",
      run: () => setFavorite(table, !marked),
      stays: true,
    });
  }
  items.push({ label: "Close", run: () => {} });

  const node = document.createElement("div");
  node.className = "table-menu";
  const title = document.createElement("div");
  title.className = "table-menu-title";
  title.textContent = tableSortTitle(table);
  const list = document.createElement("div");
  items.forEach((item) => {
    item.node = document.createElement("div");
    item.node.className = "table-menu-item";
    item.node.textContent = item.label;
    list.appendChild(item.node);
  });
  const foot = document.createElement("div");
  foot.className = "table-menu-foot";
  foot.innerHTML =
    "<span><kbd>Flippers</kbd> move</span><span><kbd>Start</kbd> choose</span>";
  node.append(title, list, foot);
  tableView.container.appendChild(node);

  tableMenu = { node, items, foot, at: 0, timer: null, busy: false };
  moveTableMenu(0);
}

function closeTableMenu() {
  holdingSelect = false;
  if (!tableMenu) return;
  clearTimeout(tableMenu.timer);
  tableMenu.node.remove();
  tableMenu = null;
}

function moveTableMenu(step) {
  tableMenu.at = wrapIndex(tableMenu.at + step, tableMenu.items.length);
  tableMenu.items.forEach((item, i) =>
    item.node.classList.toggle("selected", i === tableMenu.at),
  );
  clearTimeout(tableMenu.timer);
  tableMenu.timer = setTimeout(closeTableMenu, TABLE_MENU_IDLE_MS);
}

// While the menu is open it gets every button.
function tableMenuInput(input) {
  if (tableMenu.busy) return;
  if (input === "joyleft") moveTableMenu(-1);
  else if (input === "joyright") moveTableMenu(1);
  else if (input === "joyback") closeTableMenu();
  else if (input === "joyselect") {
    const item = tableMenu.items[tableMenu.at];
    if (!item.stays) closeTableMenu();
    item.run();
  }
}

async function setFavorite(table, on) {
  const menu = tableMenu;
  menu.busy = true;
  let message = on ? "Added to Favorites" : "Removed from Favorites";
  try {
    // text/plain: no preflight request for the server to answer
    const answer = await (
      await fetch(FAVORITES_URL, {
        method: "POST",
        body: JSON.stringify({ table: table.tableDirName, on }),
      })
    ).json();
    if (answer.error) throw new Error(answer.error);
    favoriteTables = new Set(answer.favorites);
    if (answer.reread) {
      // VPinFE reads a table's .info again when it writes the rating: write the
      // same one, so that it learns the id the table was just given.
      const rating = await vpin.call("get_table_rating", currentTableIndex);
      await vpin.call("set_table_rating", currentTableIndex, rating);
    }
    await favoritesChanged();
  } catch (error) {
    vpin.call("console_out", `favorites: ${error && error.message}`);
    message = "Could not save, try again";
  }
  menu.foot.textContent = message;
  menu.foot.classList.add("is-message");
  setTimeout(() => {
    if (tableMenu === menu) closeTableMenu();
  }, 1100);
}

// The list on screen may be the one that changed.
async function favoritesChanged() {
  if (shownCollection === FAVORITES_LIST) {
    const at = currentTableIndex;
    await showCollection(
      favoriteTables.size ? FAVORITES_LIST : ALL_TABLES.key,
      at,
    );
    selectedCollection = shownCollection;
  } else {
    updateTableWindowCarousel();
  }
  await loadCollections();
}
