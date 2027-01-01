/**
 * Letter Jump
 * The page buttons (Magna Save on the cab) jump to the next/previous letter.
 *
 * VPinFE core can do this itself, but it asks the backend where to land and
 * drops every press that arrives before the answer, so quick presses moved
 * fewer letters than they should. The table list is already here: work the
 * target out on the spot, one press = one letter, always.
 */

const LETTER_JUMP_FALLBACK_STEP = 10;
let letterJumpAnimation = null;

function tableSortTitle(table) {
  const meta = (table && table.meta) || {};
  const title =
    (meta.Info && meta.Info.Title) || (table && table.tableDirName) || "";
  return String(title).trim();
}

// Same groups as the backend: everything that is not a letter shares "#".
function letterGroup(title) {
  const first = title.charAt(0);
  return first.toLowerCase() !== first.toUpperCase() ? first.toUpperCase() : "#";
}

// Letters only make sense in a list that is in title order.
function hasLetterGroups(titles) {
  const lower = titles.map((title) => title.toLowerCase());
  const ordered = lower.every((title, i) => i === 0 || lower[i - 1] <= title);
  return ordered && new Set(titles.map(letterGroup)).size > 1;
}

/**
 * Where a press lands. Forward: first table of the next letter. Back: first
 * table of the previous letter. Both wrap around. A list that is not in title
 * order (sorted by last played, say) has no letters to jump between, so it
 * moves a fixed number of tables and returns no letter.
 */
function letterJumpTarget(titles, index, step) {
  const count = titles.length;
  if (count <= 1) return { index, letter: null };

  const keys = titles.map(letterGroup);
  if (!hasLetterGroups(titles)) {
    const size = Math.min(
      LETTER_JUMP_FALLBACK_STEP,
      Math.max(1, Math.floor(count / 2)),
    );
    return { index: wrapIndex(index + step * size, count), letter: null };
  }

  let pos = wrapIndex(index + step, count);
  while (keys[pos] === keys[index]) pos = wrapIndex(pos + step, count);
  if (step < 0) {
    while (pos > 0 && keys[pos - 1] === keys[pos]) pos -= 1;
  }
  return { index: pos, letter: keys[pos] };
}

function jumpByLetter(step) {
  if (!vpin.tableData || vpin.tableData.length < 2) return;
  const target = letterJumpTarget(
    vpin.tableData.map(tableSortTitle),
    currentTableIndex,
    step,
  );
  currentTableIndex = target.index;
  vpin.sendMessageToAllWindows({
    type: "TableIndexUpdate",
    index: currentTableIndex,
  });
  updateScreen();
  if (target.letter) showJumpLetter(target.letter);
}

function showJumpLetter(letter) {
  if (!tableView) return;
  let node = tableView.shell.querySelector(".jump-letter");
  if (!node) {
    node = document.createElement("div");
    node.className = "jump-letter";
    tableView.shell.appendChild(node);
  }
  node.textContent = letter;
  if (letterJumpAnimation) letterJumpAnimation.cancel();
  letterJumpAnimation = node.animate(
    [{ opacity: 1 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }],
    { duration: 1100, easing: "linear" },
  );
}
