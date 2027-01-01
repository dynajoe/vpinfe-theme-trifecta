/**
 * Collections
 * The lists the wheel can show (all tables, Favorites, Last Played, ...) as
 * tabs that are always on screen. One button steps to the next tab; there is
 * no menu to open. The button is VPinFE's "up" action (Launch on the cab).
 */

const ALL_TABLES = { key: "None", label: "All tables" };
let collectionTabs = [ALL_TABLES];
let selectedCollection = ALL_TABLES.key; // the highlighted tab
let shownCollection = ALL_TABLES.key; // what the wheel currently holds
let placeInAllTables = "";
let collectionSwitching = false;
let collectionButtonMapped = false;

async function loadCollections() {
  try {
    const lists = (await vpin.call("get_collections_metadata")) || [];
    const names = lists
      .filter((list) => list.is_filter || Number(list.table_count) > 0)
      .map((list) => list.name)
      .sort((a, b) => (b === "Favorites") - (a === "Favorites"));
    collectionTabs = [ALL_TABLES].concat(
      names.map((name) => ({ key: name, label: name })),
    );
    const buttons = (await vpin.call("get_joymaping")) || {};
    collectionButtonMapped = String(buttons.joyup || "").trim() !== "";
  } catch (error) {
    vpin.call("console_out", `collections: ${error && error.message}`);
  }
  renderCollectionTabs();
}

function renderCollectionTabs() {
  if (windowName !== "table") return;
  const container = document.getElementById("rootContainer");
  const view = ensureTableView(container);
  const many = collectionTabs.length > 1;
  view.collectionBar.style.display = many ? "" : "none";
  view.collectionHint.style.display = collectionButtonMapped ? "" : "none";
  const titles = (vpin.tableData || []).map(tableSortTitle);
  setNodeText(
    view.legendJump,
    hasLetterGroups(titles) ? "jump by letter" : "skip ahead",
  );
  view.collectionTabs.replaceChildren(
    ...collectionTabs.map((tab) => {
      const node = document.createElement("span");
      node.className =
        tab.key === selectedCollection
          ? "collection-tab selected"
          : "collection-tab";
      node.textContent = tab.label;
      return node;
    }),
  );
}

// The highlight moves with the press; the list follows. Presses made while a
// list is loading are not lost, the loop goes on to the last one chosen.
async function nextCollection() {
  if (collectionTabs.length < 2) return;
  const at = collectionTabs.findIndex((tab) => tab.key === selectedCollection);
  selectedCollection = collectionTabs[(at + 1) % collectionTabs.length].key;
  renderCollectionTabs();
  if (collectionSwitching) return;
  collectionSwitching = true;
  try {
    while (shownCollection !== selectedCollection) {
      await showCollection(selectedCollection);
    }
  } catch (error) {
    vpin.call("console_out", `collections: ${error && error.message}`);
    selectedCollection = shownCollection;
  } finally {
    collectionSwitching = false;
  }
  await loadCollections(); // a list made in the manager shows up without a restart
}

async function showCollection(key, at = 0) {
  if (shownCollection === ALL_TABLES.key) {
    const leaving = (vpin.tableData || [])[currentTableIndex];
    placeInAllTables = leaving ? leaving.tableDirName : "";
  }
  if (key === ALL_TABLES.key) {
    await vpin.getTableData(true);
  } else {
    await vpin.call("set_tables_by_collection", key);
    await vpin.getTableData();
  }
  shownCollection = key;

  // A list opens at its first table (the latest one in Last Played). Back in
  // all tables you are where you left.
  const index =
    key === ALL_TABLES.key
      ? vpin.tableData.findIndex((t) => t.tableDirName === placeInAllTables)
      : Math.min(at, vpin.tableData.length - 1);
  currentTableIndex = Math.max(0, index);
  vpin.sendMessageToAllWindows({
    type: "TableDataChange",
    collection: key,
    index: currentTableIndex,
  });
  updateScreen();
  renderCollectionTabs();
}

// A launch from outside (voice) can name a table the current list does not
// have. Go back to all tables so the wheel can show it.
async function findLaunchedTable(tableDir) {
  const find = () =>
    (vpin.tableData || []).findIndex((t) => t.tableDirName === tableDir);
  let index = find();
  if (index < 0) {
    await vpin.getTableData(true);
    selectedCollection = shownCollection = ALL_TABLES.key;
    renderCollectionTabs();
    index = find();
  }
  return index;
}
