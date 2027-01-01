/**
 * DOM Builder
 * Constructs the main table view DOM structure
 */

function ensureTableView(container) {
    if (tableView && tableView.container === container) return tableView;

    container.innerHTML = '';

    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    emptyState.textContent = 'No tables found';
    emptyState.style.display = 'none';

    const shell = document.createElement('div');
    shell.className = 'table-shell';

    // Full-screen hero media (background)
    const heroMedia = document.createElement('div');
    heroMedia.className = 'hero-media';

    // Bottom overlay with two distinct rows
    const bottomOverlay = document.createElement('div');
    bottomOverlay.className = 'bottom-overlay';

    // Row 1: Full-width carousel (fixed height)
    const carouselRow = document.createElement('div');
    carouselRow.className = 'carousel-row';
    
    const carousel = document.createElement('div');
    carousel.className = 'wheel-carousel';
    const selectionHalo = document.createElement('div');
    selectionHalo.className = 'wheel-selection-halo';
    const wheelTrack = createWheelTrack();
    carousel.appendChild(selectionHalo);
    carousel.appendChild(wheelTrack);
    carouselRow.appendChild(carousel);

    // Row 2: Info in 3 centered rows
    const infoRow = document.createElement('div');
    infoRow.className = 'info-row';
    infoRow.innerHTML = `
        <div class="info-line info-line-title">
            <span class="table-title"></span>
        </div>
        <div class="info-line info-line-meta">
            <span class="manufacturer"></span>
            <span class="info-separator manufacturer-separator">•</span>
            <span class="year"></span>
        </div>
    `;

    // Which list the wheel shows, and the button that changes it
    const collectionBar = document.createElement('div');
    collectionBar.className = 'collection-bar';
    collectionBar.style.display = 'none';
    collectionBar.innerHTML = `
        <span class="collection-tabs"></span>
        <span class="collection-hint"><kbd>Launch</kbd> next list</span>
    `;

    const legend = document.createElement('div');
    legend.className = 'button-legend';
    legend.innerHTML = `
        <span><kbd>Flippers</kbd> browse</span>
        <span><kbd>Magna Save</kbd> <span class="legend-jump"></span></span>
        <span><kbd>Start</kbd> play, hold for options</span>
    `;

    bottomOverlay.appendChild(carouselRow);
    bottomOverlay.appendChild(infoRow);
    bottomOverlay.appendChild(legend);

    shell.appendChild(heroMedia);
    shell.appendChild(bottomOverlay);
    container.appendChild(emptyState);
    container.appendChild(shell);
    container.appendChild(collectionBar); // outside the shell: an empty list keeps its tabs

    tableView = {
        container,
        emptyState,
        shell,
        wheelCarousel: carousel,
        wheelTrack,
        heroMedia,
        collectionBar,
        collectionTabs: collectionBar.querySelector('.collection-tabs'),
        collectionHint: collectionBar.querySelector('.collection-hint'),
        legendJump: legend.querySelector('.legend-jump'),
        title: infoRow.querySelector('.table-title'),
        manufacturer: infoRow.querySelector('.manufacturer'),
        manufacturerSeparator: infoRow.querySelector('.manufacturer-separator'),
        year: infoRow.querySelector('.year'),
    };
    return tableView;
}