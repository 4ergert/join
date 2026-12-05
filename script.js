const BASE_URL =
    "https://join---kanban-board-5501a-default-rtdb.europe-west1.firebasedatabase.app/";

const backgroundColors = [
    "#FF6B6B",
    "#4ECDC4",
    "#556270",
    "#C7F464",
    "#C44D58",
    "#FFA500",
    "#1E90FF",
    "#8A2BE2"
];

let intitialBackgroundcolors = [];
let contactsList = [];

let contactID = document.getElementById("contact_id");
let contentContactsListHeader = document.getElementById("list_content");
let contentContactInformation = document.getElementById("contact_information");

let prenameInitialsList = [];
let activeContact = null;

let contentContactMain = document.getElementById("contact_main");

let contentDialogOfEditContact =
    document.getElementById("contact_dialog_content");

let contentDialogOfAddNewContact =
    document.getElementById("addNew_contact_dialog_content");

let contentContact =
    document.getElementById("contact_content");

let contentEditButton =
    document.getElementById("contact_dialog_edit_button_content");

let contentMobileSummary =
    document.getElementById("responsive_menu_button_summary");

let contentMobileAddTask =
    document.getElementById("responsive_menu_button_addTask");

let logoutMenu =
    document.getElementById("logout_menu");

let contentSection =
    document.getElementById("content");

let menuStatus = "on";

const userName =
    localStorage.getItem("userName") || "Guest";

const refSummeryUser =
    document.getElementById("good_morning");

const main =
    document.getElementById("main_framework");

const refUser =
    document.getElementById("user");

const mq =
    window.matchMedia("(max-width: 1115px)");

let contentBody =
    document.getElementById("body");

let contentDialogOfAddTask =
    document.getElementById("add_task_dialog_content");

let contentSearchInput =
    document.getElementById("search_input_value");

let currentTasks = [];

let isFiltering = false;

let filteredColumns = null;

let contentSearchInformation =
    document.getElementById("search_information");

let contentShowButton =
    document.getElementById("show_all_button");

let boardIsFiltered = false;

/* ---------------- LOGOUT ---------------- */

/**
 * Clears the current session and redirects the user to the login page.
 * 
 * Removes user-related information from localStorage and sessionStorage
 * before navigating back to the login screen.
 */
function logout() {
    localStorage.removeItem("user");
    localStorage.removeItem("greetingShown");
    sessionStorage.removeItem("user");

    window.location.href = "../index.html";
}

/* ---------------- USER INITIALS ---------------- */

/**
 * Updates the user badge in the header with the current user's initials.
 * 
 * If the logged-in user is not a guest, the initials are generated
 * from the user name and rendered into the header element.
 */
function userInitials() {
    if (userName !== "Guest") {
        let initials = getInitials(userName);
        refUser.innerHTML = initials;
    }
}

/**
 * Extracts initials from a full user name.
 * 
 * Creates initials based on the provided full name.
 * Returns a single "G" for guest users.
 * 
 * @param {string} fullName - The full name of the current user.
 * @returns {string} The generated initials in uppercase letters.
 */
function getInitials(fullName) {
    if (fullName == "Guest") return "G";

    const names =
        String(fullName || "")
            .trim()
            .split(" ")
            .filter(Boolean);

    if (!names.length) return "G";

    if (names.length === 1) {
        return names[0].slice(0, 2).toUpperCase();
    }

    return (
        names[0][0].toUpperCase() +
        names[1][0].toUpperCase()
    );
}

/* ---------------- FORM VALIDATION ---------------- */


/**
 * Displays or clears a validation error message.
 * 
 * Adds the "show" class when an error message exists
 * and removes it when the message is empty.
 * 
 * @param {string} errorId - The id of the error message element.
 * @param {string} message - The validation message to display.
 */
function showError(errorId, message) {
    const el = document.getElementById(errorId);
    if (!el) return;

    el.textContent = message;

    if (message) {
        el.classList.add("show");
    } else {
        el.classList.remove("show");
    }
}


/* ---------------- ADD TASK TEMPLATE ---------------- */

/**
 * Renders the Add Task form template into the page container.
 * 
 * Loads the generated Add Task HTML template and inserts it
 * into the corresponding container element.
 * 
 * @param {string} path - The current path or context for the task form.
 */
function getAddTaskFormTemplate(path) {
    document.getElementById("addTaskContainer").innerHTML =
        createAddTaskFormTemplate(path);
}

/* ---------------- MOBILE MENU ---------------- */

/**
 * Toggles the mobile logout menu visibility.
 * 
 * Opens and closes the responsive logout menu
 * while locking or restoring page scrolling.
 */
function addMenu() {
    if (menuStatus === "on") {
        contentSection.style.overflow = "hidden";
        contentBody.style.overflow = "hidden";

        logoutMenu.classList.remove("close");
        logoutMenu.classList.add("open");

        menuStatus = "off";
    } else {
        logoutMenu.classList.add("close");
        menuStatus = "on";

        setTimeout(() => {
            contentSection.style.overflow = "";
            contentBody.style.overflow = "";

            logoutMenu.classList.remove("open");
        }, 125);
    }
}

/**
 * Returns the current page filename.
 *
 * Uses the last pathname segment so desktop and responsive
 * navigation can compare against the same normalized value.
 *
 * @returns {string} Current page filename.
 */
function getCurrentPageName() {
    return window.location.pathname.split("/").pop();
}

/**
 * Returns the target page filename for a navigation link.
 *
 * @param {HTMLAnchorElement} link - Navigation link to inspect.
 * @returns {string} Linked page filename.
 */
function getNavTargetPage(link) {
    return new URL(link.href, window.location.href).pathname.split("/").pop();
}

/**
 * Updates a sidebar icon to its active or inactive asset.
 *
 * @param {HTMLImageElement | null} icon - Sidebar icon element.
 * @param {boolean} isActive - Whether the icon should be active.
 */
function updateSidebarIconState(icon, isActive) {
    if (!icon?.src) return;

    const currentState = isActive ? "_off.svg" : "_on.svg";
    const nextState = isActive ? "_on.svg" : "_off.svg";

    icon.src = icon.src.replace(currentState, nextState);
}

/**
 * Highlights the active sidebar navigation button for the current page.
 */
function highlightActiveSidebarButton() {
    const sidebarNav = document.querySelector(".sidebar .nav");
    if (!sidebarNav) return;

    const currentPage = getCurrentPageName();
    const menuLinks = sidebarNav.querySelectorAll("a[href]");

    menuLinks.forEach((link) => {
        const isActive = getNavTargetPage(link) === currentPage;
        link.classList.toggle("sidebar_nav_link_active", isActive);
        updateSidebarIconState(link.querySelector("img"), isActive);
    });
}

/**
 * Highlights the active responsive menu button for the current page.
 * 
 * Compares the current pathname with the footer navigation targets
 * and applies the shared mobile active-state class to the match.
 */
function highlightActiveResponsiveMenuButton() {
    const responsiveMenu = document.getElementById("responsive_menu");
    if (!responsiveMenu) return;

    const currentPage = getCurrentPageName();
    const menuButtons = responsiveMenu.querySelectorAll(".responsive_menu_button");

    menuButtons.forEach((button) => {
        button.classList.toggle("responsive_menu_button_onClick", getNavTargetPage(button) === currentPage);
    });
}

highlightActiveSidebarButton();
highlightActiveResponsiveMenuButton();