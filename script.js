const inputForm = document.querySelector(".inputForm");
const inputTitle = document.querySelector(".inputTitle");
const inputdescp = document.querySelector(".inputdescp");
const addtaskPage = document.querySelector(".addTaskModule");
const addtaskBtn = document.querySelector(".addTaskBtn");

const TodoSection = document.querySelector(".tododrop");
const InprogSection = document.querySelector(".inprogdrop");
const completedSection = document.querySelector(".completedrop");
// =====================================
// DARK / LIGHT THEME SWITCHER
// =====================================

const themeToggle = document.querySelector(".themeToggle");

// Restore saved theme
const savedTheme = localStorage.getItem("kanbanTheme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
}

// Update button text
function updateThemeButton() {
    if (document.body.classList.contains("dark-mode")) {
        themeToggle.textContent = "Light";
    } else {
        themeToggle.textContent = "Dark";
    }
}

updateThemeButton();

// Toggle theme
themeToggle.addEventListener("click", () => {

    document.body.classList.toggle("dark-mode");

    const isDark = document.body.classList.contains("dark-mode");

    localStorage.setItem(
        "kanbanTheme",
        isDark ? "dark" : "light"
    );

    updateThemeButton();

});
const allSections = [
    TodoSection,
    InprogSection,
    completedSection
];

let draggedItem = null;
let taskdata = {};

function disableTextSelection() {
    document.body.style.userSelect = "none";
    document.body.style.webkitUserSelect = "none";
    window.getSelection()?.removeAllRanges();
}

function enableTextSelection() {
    document.body.style.userSelect = "";
    document.body.style.webkitUserSelect = "";
}

function makeTaskDraggable(task) {
    // 1. Desktop Drag & Drop
    task.addEventListener("dragstart", () => {
        draggedItem = task;
        disableTextSelection();
    });

    task.addEventListener("dragend", () => {
        enableTextSelection();
    });

    // 2. Mobile Touch Drag & Drop (Press & hold 200ms to drag)
    let holdTimer = null;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let offsetX = 0;
    let offsetY = 0;
    let autoScrollInterval = null;

    const board = document.querySelector(".board-lanes");
    const tabMap = {
        "#Todo": TodoSection,
        "#In-process": InprogSection,
        "#completed": completedSection
    };

    function clearHighlights() {
        allSections.forEach(sec => {
            sec.classList.remove("border-2", "border-dashed", "border-white", "scale-105");
        });
    }

    function getTargetSection(x, y) {
        const el = document.elementFromPoint(x, y);
        if (!el) return null;

        // Check if dropped onto a mobile tab pill (Todo / Active / Done)
        const tabLink = el.closest(".mobile-tabs a");
        if (tabLink && tabMap[tabLink.getAttribute("href")]) {
            return tabMap[tabLink.getAttribute("href")];
        }

        // Check if dropped directly onto a lane
        return allSections.find(sec => sec.contains(el) || sec === el) || null;
    }

    function stopAutoScroll() {
        if (autoScrollInterval) {
            clearInterval(autoScrollInterval);
            autoScrollInterval = null;
        }
    }

    task.addEventListener("touchstart", e => {
        if (e.target.closest("button")) return; // Allow Delete button taps

        const touch = e.touches[0];
        startX = touch.clientX;
        startY = touch.clientY;

        holdTimer = setTimeout(() => {
            isDragging = true;
            draggedItem = task;
            disableTextSelection();

            const rect = task.getBoundingClientRect();
            offsetX = touch.clientX - rect.left;
            offsetY = touch.clientY - rect.top;

            task.style.position = "fixed";
            task.style.width = `${rect.width}px`;
            task.style.left = `${rect.left}px`;
            task.style.top = `${rect.top}px`;
            task.style.zIndex = "100";
            task.style.pointerEvents = "none";
            task.style.opacity = "0.92";
            task.style.transform = "scale(1.03)";

            if (navigator.vibrate) navigator.vibrate(25);
        }, 200);
    }, { passive: true });

    task.addEventListener("touchmove", e => {
        const touch = e.touches[0];

        // Cancel drag if user is just scrolling/swiping normally
        if (!isDragging) {
            if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > 10) {
                clearTimeout(holdTimer);
            }
            return;
        }

        e.preventDefault(); // Prevent scrolling while dragging a card

        task.style.left = `${touch.clientX - offsetX}px`;
        task.style.top = `${touch.clientY - offsetY}px`;

        // Auto-scroll lanes horizontally when dragging near left/right screen edges
        stopAutoScroll();
        if (board && board.scrollWidth > board.clientWidth) {
            if (touch.clientX > window.innerWidth - 50) {
                autoScrollInterval = setInterval(() => {
                    board.scrollBy({ left: 18, behavior: "auto" });
                }, 16);
            } else if (touch.clientX < 50) {
                autoScrollInterval = setInterval(() => {
                    board.scrollBy({ left: -18, behavior: "auto" });
                }, 16);
            }
        }

        clearHighlights();
        const target = getTargetSection(touch.clientX, touch.clientY);
        if (target) {
            target.classList.add("border-2", "border-dashed", "border-white", "scale-105");
        }
    }, { passive: false });

    function endTouchDrag(e) {
        clearTimeout(holdTimer);
        stopAutoScroll();
        enableTextSelection();

        if (!isDragging) return;
        isDragging = false;

        const touch = e.changedTouches[0];
        const target = getTargetSection(touch.clientX, touch.clientY);

        // Reset floating styles
        task.style.position = "";
        task.style.width = "";
        task.style.left = "";
        task.style.top = "";
        task.style.zIndex = "";
        task.style.pointerEvents = "";
        task.style.opacity = "";
        task.style.transform = "";

        clearHighlights();

        if (target) {
            target.appendChild(task);
            updateCount();
            saveTask();
        }
        draggedItem = null;
    }

    task.addEventListener("touchend", endTouchDrag);
    task.addEventListener("touchcancel", endTouchDrag);
}

function createTask(title, desc) {
    const task = document.createElement("div");

    task.className =
        "task bg-blue-400 rounded-2xl p-4 flex justify-between gap-4 cursor-grab shrink-0";

    task.draggable = true;

    task.innerHTML = `
        <div>
            <h2 class="font-bold text-xl">${title}</h2>
            <p class="mt-2">${desc}</p>
        </div>

        <div class="flex items-end">
            <button class="bg-red-500 px-4 py-2 rounded-xl text-white deleteBtn">
                Delete
            </button>
        </div>
    `;

    makeTaskDraggable(task);

    task.querySelector(".deleteBtn").addEventListener("click", () => {
        task.remove();
        updateCount();
        saveTask();
    });

    return task;
}

function updateCount() {
    allSections.forEach(section => {
        const count = section.parentElement.querySelector(".count");
        count.textContent = section.querySelectorAll(".task").length;
    });
}

function saveTask() {
    taskdata = {};

    allSections.forEach(section => {
        taskdata[section.classList[0]] = Array.from(
            section.querySelectorAll(".task")
        ).map(task => ({
            title: task.querySelector("h2").textContent,
            desc: task.querySelector("p").textContent
        }));
    });

    localStorage.setItem("taskdata", JSON.stringify(taskdata));
}

function loadTask() {
    const data = JSON.parse(localStorage.getItem("taskdata"));

    if (!data) return;

    for (const sectionName in data) {
        const section = document.querySelector(`.${sectionName}`);

        data[sectionName].forEach(taskData => {
            const task = createTask(taskData.title, taskData.desc);
            section.appendChild(task);
        });
    }

    updateCount();
}

function onDragFeature(section) {
    section.addEventListener("dragover", e => {
        e.preventDefault();
    });

    section.addEventListener("dragenter", e => {
        e.preventDefault();

        section.classList.add(
            "border-2",
            "border-dashed",
            "border-white",
            "scale-105",
            "transition-all",
            "duration-200"
        );
    });

    section.addEventListener("dragleave", () => {
        section.classList.remove(
            "border-2",
            "border-dashed",
            "border-white",
            "scale-105",
            "transition-all",
            "duration-200"
        );
    });

    section.addEventListener("drop", e => {
        e.preventDefault();

        section.appendChild(draggedItem);

        section.classList.remove(
            "border-2",
            "border-dashed",
            "border-white",
            "scale-105",
            "transition-all",
            "duration-200"
        );

        enableTextSelection();
        updateCount();
        saveTask();
    });
}

function formInputFeature() {
    addtaskBtn.addEventListener("click", () => {
        addtaskPage.style.display = "block";
    });

    inputForm.addEventListener("submit", e => {
        e.preventDefault();

        const title = inputTitle.value.trim();
        const desc = inputdescp.value.trim();

        if (!title || !desc) return;

        const task = createTask(title, desc);

        TodoSection.appendChild(task);

        updateCount();
        saveTask();

        inputForm.reset();
        addtaskPage.style.display = "none";
    });
}

allSections.forEach(onDragFeature);

formInputFeature();

loadTask();

updateCount();
