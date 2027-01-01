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
const savedTheme = localStorage.getItem("kanbanTheme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
}

function updateThemeButton() {
    if (!themeToggle) return;
    themeToggle.textContent = document.body.classList.contains("dark-mode")
        ? "Light"
        : "Dark";
}

updateThemeButton();

themeToggle?.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    const isDark = document.body.classList.contains("dark-mode");
    localStorage.setItem("kanbanTheme", isDark ? "dark" : "light");
    updateThemeButton();
});

const allSections = [TodoSection, InprogSection, completedSection];

let draggedItem = null;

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
    task.addEventListener("dragstart", (e) => {
        draggedItem = task;
        task.classList.add("opacity-60");
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", "");
        }
        disableTextSelection();
    });

    task.addEventListener("dragend", () => {
        task.classList.remove("opacity-60");
        draggedItem = null;
        enableTextSelection();
    });

    // 2. Mobile Touch Drag & Drop (Press & hold 200ms to drag)
    let holdTimer = null;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let offsetX = 0;
    let offsetY = 0;
    let autoScrollDir = 0;
    let autoScrollRaf = null;

    const board = document.querySelector(".board-lanes");
    const tabMap = {
        "#Todo": TodoSection,
        "#In-process": InprogSection,
        "#completed": completedSection
    };

    function clearHighlights() {
        allSections.forEach((sec) => {
            sec.classList.remove("border-2", "border-dashed", "border-white", "scale-[1.02]");
        });
    }

    function getTargetSection(x, y) {
        const el = document.elementFromPoint(x, y);
        if (!el) return null;

        const tabLink = el.closest(".mobile-tabs a");
        if (tabLink && tabMap[tabLink.getAttribute("href")]) {
            return tabMap[tabLink.getAttribute("href")];
        }

        return allSections.find((sec) => sec.contains(el) || sec === el) || null;
    }

    function stepAutoScroll() {
        if (autoScrollDir !== 0 && board && board.scrollWidth > board.clientWidth) {
            board.scrollBy({ left: autoScrollDir * 14, behavior: "auto" });
            autoScrollRaf = requestAnimationFrame(stepAutoScroll);
        } else {
            autoScrollRaf = null;
        }
    }

    function setAutoScroll(dir) {
        autoScrollDir = dir;
        if (dir !== 0 && !autoScrollRaf) {
            autoScrollRaf = requestAnimationFrame(stepAutoScroll);
        }
    }

    function stopAutoScroll() {
        autoScrollDir = 0;
        if (autoScrollRaf) {
            cancelAnimationFrame(autoScrollRaf);
            autoScrollRaf = null;
        }
    }

    task.addEventListener("touchstart", (e) => {
        if (e.target.closest("button")) return;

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

    task.addEventListener("touchmove", (e) => {
        const touch = e.touches[0];

        if (!isDragging) {
            if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > 10) {
                clearTimeout(holdTimer);
            }
            return;
        }

        e.preventDefault();

        task.style.left = `${touch.clientX - offsetX}px`;
        task.style.top = `${touch.clientY - offsetY}px`;

        if (touch.clientX > window.innerWidth - 50) {
            setAutoScroll(1);
        } else if (touch.clientX < 50) {
            setAutoScroll(-1);
        } else {
            stopAutoScroll();
        }

        clearHighlights();
        const target = getTargetSection(touch.clientX, touch.clientY);
        if (target) {
            target.classList.add("border-2", "border-dashed", "border-white", "scale-[1.02]");
        }
    }, { passive: false });

    function endTouchDrag(e) {
        clearTimeout(holdTimer);
        stopAutoScroll();
        enableTextSelection();

        if (!isDragging) return;
        isDragging = false;

        const touch = e.changedTouches[0];
        const target = touch ? getTargetSection(touch.clientX, touch.clientY) : null;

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
    task.className = "task bg-blue-400 rounded-2xl p-4 flex justify-between gap-4 cursor-grab shrink-0";
    task.draggable = true;

    const textWrap = document.createElement("div");
    const heading = document.createElement("h2");
    heading.className = "font-bold text-xl";
    heading.textContent = title;

    const paragraph = document.createElement("p");
    paragraph.className = "mt-2";
    paragraph.textContent = desc;

    textWrap.append(heading, paragraph);

    const actionWrap = document.createElement("div");
    actionWrap.className = "flex items-end";

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "bg-red-500 px-4 py-2 rounded-xl text-white deleteBtn";
    deleteBtn.type = "button";
    deleteBtn.textContent = "Delete";

    deleteBtn.addEventListener("click", () => {
        task.remove();
        updateCount();
        saveTask();
    });

    actionWrap.appendChild(deleteBtn);
    task.append(textWrap, actionWrap);

    makeTaskDraggable(task);
    return task;
}

function updateCount() {
    allSections.forEach((section) => {
        const count = section.parentElement?.querySelector(".count");
        if (count) {
            count.textContent = section.querySelectorAll(".task").length;
        }
    });
}

function saveTask() {
    const taskdata = {};

    allSections.forEach((section) => {
        const key = section.classList[0];
        taskdata[key] = Array.from(section.querySelectorAll(".task")).map((task) => ({
            title: task.querySelector("h2")?.textContent ?? "",
            desc: task.querySelector("p")?.textContent ?? ""
        }));
    });

    localStorage.setItem("taskdata", JSON.stringify(taskdata));
}

function loadTask() {
    let data = null;
    try {
        data = JSON.parse(localStorage.getItem("taskdata"));
    } catch {
        return;
    }

    if (!data || typeof data !== "object") return;

    for (const sectionName in data) {
        const section = document.querySelector(`.${sectionName}`);
        if (!section || !Array.isArray(data[sectionName])) continue;

        data[sectionName].forEach((taskData) => {
            if (!taskData?.title) return;
            const task = createTask(taskData.title, taskData.desc ?? "");
            section.appendChild(task);
        });
    }

    updateCount();
}

function onDragFeature(section) {
    let dragDepth = 0;

    section.addEventListener("dragover", (e) => {
        e.preventDefault();
    });

    section.addEventListener("dragenter", (e) => {
        e.preventDefault();
        dragDepth += 1;
        section.classList.add(
            "border-2",
            "border-dashed",
            "border-white",
            "scale-[1.02]",
            "transition-all",
            "duration-200"
        );
    });

    section.addEventListener("dragleave", () => {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) {
            section.classList.remove("border-2", "border-dashed", "border-white", "scale-[1.02]");
        }
    });

    section.addEventListener("drop", (e) => {
        e.preventDefault();
        dragDepth = 0;
        section.classList.remove("border-2", "border-dashed", "border-white", "scale-[1.02]");

        if (draggedItem) {
            section.appendChild(draggedItem);
            draggedItem = null;
        }

        enableTextSelection();
        updateCount();
        saveTask();
    });
}

function closeModal() {
    addtaskPage.classList.add("hidden");
    addtaskPage.style.display = "";
}

function formInputFeature() {
    addtaskBtn?.addEventListener("click", () => {
        addtaskPage.classList.remove("hidden");
        addtaskPage.style.display = "block";
        inputTitle?.focus();
    });

    addtaskPage?.addEventListener("click", (e) => {
        if (e.target === addtaskPage) {
            closeModal();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !addtaskPage.classList.contains("hidden")) {
            closeModal();
        }
    });

    inputForm?.addEventListener("submit", (e) => {
        e.preventDefault();

        const title = inputTitle.value.trim();
        const desc = inputdescp.value.trim();

        if (!title || !desc) return;

        const task = createTask(title, desc);
        TodoSection.appendChild(task);

        updateCount();
        saveTask();

        inputForm.reset();
        closeModal();
    });
}

allSections.forEach(onDragFeature);
formInputFeature();
loadTask();
updateCount();
