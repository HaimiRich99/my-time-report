document.addEventListener('DOMContentLoaded', () => {
    const timeLabelsContainer = document.getElementById('time-labels');
    const gridContainer = document.getElementById('grid-container');
    const paletteSwatches = document.querySelectorAll('.color-swatch');
    const clearBtn = document.getElementById('clear-btn');
    const exportBtn = document.getElementById('export-btn');

    const DAYS = 14; 
    const START_HOUR = 8; // 8 AM
    const END_HOUR = 20; // 8 PM
    const NUM_COLS = END_HOUR - START_HOUR;
    document.documentElement.style.setProperty('--num-cols', NUM_COLS);

    const STORAGE_KEY = 'chronoGridState';

    let currentColor = 'work'; // Default color
    let isMouseDown = false;

    // Load state
    const savedState = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    const labelsData = JSON.parse(localStorage.getItem('chronoLabels')) || {};
    const notesData = JSON.parse(localStorage.getItem('chronoNotes')) || {};

    // Modal elements
    const noteModalOverlay = document.getElementById('note-modal-overlay');
    const noteTextarea = document.getElementById('note-textarea');
    const saveNoteBtn = document.getElementById('save-note-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const deleteNoteBtn = document.getElementById('delete-note-btn');
    const tooltip = document.getElementById('note-tooltip');
    
    let activeSquareIdForNote = null;

    // Load custom labels
    document.querySelectorAll('.swatch-label').forEach(labelSpan => {
        const colorKey = labelSpan.parentElement.dataset.color;
        if (labelsData[colorKey]) {
            labelSpan.textContent = labelsData[colorKey];
        }

        labelSpan.addEventListener('blur', () => {
            labelsData[colorKey] = labelSpan.textContent.trim();
            localStorage.setItem('chronoLabels', JSON.stringify(labelsData));
        });

        labelSpan.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                labelSpan.blur();
            }
        });
    });

    // 1. Generate Time Labels
    // Empty corner label
    const cornerLabel = document.createElement('div');
    cornerLabel.className = 'time-label';
    timeLabelsContainer.appendChild(cornerLabel);

    for (let h = START_HOUR; h < END_HOUR; h++) {
        const label = document.createElement('div');
        label.className = 'time-label';
        // Format to '00', '01'...
        label.textContent = h.toString().padStart(2, '0');
        timeLabelsContainer.appendChild(label);
    }

    // 2. Generate Grid
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let d = -3; d <= 10; d++) {
        // currentDate is d days before today
        const currentDate = new Date(today.getTime());
        currentDate.setDate(today.getDate() - d);

        const yyyy = currentDate.getFullYear();
        const mm = String(currentDate.getMonth() + 1).padStart(2, '0');
        const dd = String(currentDate.getDate()).padStart(2, '0');
        const dateKey = `${yyyy}-${mm}-${dd}`;

        const displayLabel = currentDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

        const row = document.createElement('div');
        row.className = 'grid-row';
        row.style.animationDelay = `${d * 0.03}s`;

        // Day Label
        const dayLabel = document.createElement('div');
        dayLabel.className = 'day-label';
        dayLabel.textContent = displayLabel;
        row.appendChild(dayLabel);

        // Hour Squares
        for (let h = START_HOUR; h < END_HOUR; h++) {
            const squareId = `${dateKey}-h${h}`;
            const square = document.createElement('div');
            square.className = 'grid-square';
            square.dataset.id = squareId;
            square.dataset.hour = h;

            // Apply saved color if exists
            if (savedState[squareId]) {
                const activityColor = savedState[squareId];
                square.dataset.activity = activityColor;
                square.style.backgroundColor = `var(--color-${activityColor})`;
            }
            
            if (notesData[squareId]) {
                square.classList.add('has-note');
            }

            // By default user asked: "By default squares are blue (work)"
            // So if NOT saved, we initially set them all to "work"
            // Wait, the user said "By default squares are blue (work)". Let's initialize empty state with 'work'.
            if (!savedState[squareId] && Object.keys(savedState).length === 0) {
                // First time load: fill with work
                square.dataset.activity = 'work';
                square.style.backgroundColor = `var(--color-work)`;
                savedState[squareId] = 'work';
            } else if (!savedState[squareId]) {
                // For cleared grids, we might still want default behavior if we clear them or they are just empty
                // But let's just use the transparent default if there's no state, unless it's a completely fresh load. 
                // Actually, let's keep it strictly 'work' on fresh load according to prompt.
            }


            // Interactions
            square.addEventListener('mousedown', (e) => {
                // Prevent painting on right click
                if (e.button !== 0) return;
                isMouseDown = true;
                paintSquare(square);
            });

            square.addEventListener('mouseover', (e) => {
                if (isMouseDown) {
                    paintSquare(square);
                }
                
                // Show tooltip if square has note and modal is not open
                if (square.classList.contains('has-note') && noteModalOverlay.classList.contains('hidden')) {
                    tooltip.textContent = notesData[squareId];
                    tooltip.classList.remove('hidden');
                    
                    // Position Tooltip
                    const rect = square.getBoundingClientRect();
                    tooltip.style.left = `${rect.left + rect.width / 2}px`;
                    tooltip.style.top = `${rect.top - 5}px`;
                }
            });
            
            square.addEventListener('mouseout', () => {
                tooltip.classList.add('hidden');
            });

            square.addEventListener('contextmenu', (e) => {
                e.preventDefault(); // Prevent default browser context menu
                openNoteModal(squareId);
            });

            row.appendChild(square);
        }

        gridContainer.appendChild(row);
    }

    // Save initial full-work state if it was a fresh load
    if (Object.keys(savedState).length === DAYS * (END_HOUR - START_HOUR)) {
        saveState();
    }

    // 3. Global Mouse Up to stop drag painting
    document.addEventListener('mouseup', () => {
        if (isMouseDown) {
            isMouseDown = false;
            saveState(); // Save batched paints
        }
    });

    // Handle mouse leaving the window while dragging
    document.addEventListener('mouseleave', () => {
        if (isMouseDown) {
            isMouseDown = false;
            saveState();
        }
    });

    // 4. Painting Logic
    function paintSquare(square) {
        if (currentColor === 'eraser') {
            square.removeAttribute('data-activity');
            square.style.backgroundColor = 'var(--color-default)';
            delete savedState[square.dataset.id];
            return;
        }

        square.dataset.activity = currentColor;
        square.style.backgroundColor = `var(--color-${currentColor})`;
        savedState[square.dataset.id] = currentColor;
    }

    // 5. Palette Selection
    paletteSwatches.forEach(swatch => {
        swatch.addEventListener('click', () => {
            // Remove active class from all
            paletteSwatches.forEach(s => s.classList.remove('active'));
            // Add to clicked
            swatch.classList.add('active');

            // Set current tool color
            currentColor = swatch.dataset.color;
        });
    });

    // 6. Clear Button
    clearBtn.addEventListener('click', () => {
        const confirmClear = confirm('Are you sure you want to clear the entire grid? Action cannot be undone.');
        if (confirmClear) {
            const tempState = {}; // clear internal state
            const squares = document.querySelectorAll('.grid-square');
            squares.forEach(sq => {
                // What to clear TO? Empty? Or default Work?
                // Let's clear to default transparent color (color-default) which is "unpainted"
                sq.removeAttribute('data-activity');
                sq.style.backgroundColor = 'var(--color-default)';

                // Clear state
                delete savedState[sq.dataset.id];
                delete notesData[sq.dataset.id];
                sq.classList.remove('has-note');
            });
            saveState();
            saveNotes();
        }
    });

    // 7. Utility function to save to localStorage
    function saveState() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
    }
    
    function saveNotes() {
        localStorage.setItem('chronoNotes', JSON.stringify(notesData));
    }
    
    // Notes Modal Logic
    function openNoteModal(squareId) {
        activeSquareIdForNote = squareId;
        tooltip.classList.add('hidden'); // Hide tooltip
        
        if (notesData[squareId]) {
            noteTextarea.value = notesData[squareId];
            deleteNoteBtn.classList.remove('hidden');
        } else {
            noteTextarea.value = '';
            deleteNoteBtn.classList.add('hidden');
        }
        
        noteModalOverlay.classList.remove('hidden');
        noteTextarea.focus();
    }
    
    function closeNoteModal() {
        noteModalOverlay.classList.add('hidden');
        activeSquareIdForNote = null;
        noteTextarea.value = '';
    }
    
    saveNoteBtn.addEventListener('click', () => {
        if (!activeSquareIdForNote) return;
        
        const text = noteTextarea.value.trim();
        const sq = document.querySelector(`[data-id="${activeSquareIdForNote}"]`);
        
        if (text) {
            notesData[activeSquareIdForNote] = text;
            if (sq) sq.classList.add('has-note');
        } else {
            delete notesData[activeSquareIdForNote];
            if (sq) sq.classList.remove('has-note');
        }
        
        saveNotes();
        closeNoteModal();
    });
    
    deleteNoteBtn.addEventListener('click', () => {
        if (!activeSquareIdForNote) return;
        
        const sq = document.querySelector(`[data-id="${activeSquareIdForNote}"]`);
        delete notesData[activeSquareIdForNote];
        if (sq) sq.classList.remove('has-note');
        
        saveNotes();
        closeNoteModal();
    });
    
    closeModalBtn.addEventListener('click', closeNoteModal);
    
    // Auto-close on overlay click
    noteModalOverlay.addEventListener('mousedown', (e) => {
        if (e.target === noteModalOverlay) {
            closeNoteModal();
        }
    });

    // 8. Export Data
    exportBtn.addEventListener('click', () => {
        const dataToExport = {
            labels: labelsData,
            gridState: savedState,
            notes: notesData
        };
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataToExport, null, 2));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "chrono_grid_export.json");
        document.body.appendChild(downloadAnchorNode); // required for firefox
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    });
});
