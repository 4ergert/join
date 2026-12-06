/**
 * Initializes the legal notice page header state.
 * 
 * Restores the current user's initials in the page header
 * when the legal notice view is loaded.
 */
async function initLegalNotice() {
    userInitials();
}

function updateLegalNavigation() {
    document.body.classList.toggle("legal_public", !localStorage.getItem("user"));
    userInitials();
}

if (document.body.classList.contains("legal_page")) {
    updateLegalNavigation();
    window.addEventListener("storage", (event) => {
        if (event.key === "user" || event.key === "userName" || event.key === null) {
            updateLegalNavigation();
        }
    });
}

/**
 * Updates the user badge with the current user's initials.
 * 
 * Reads the stored user name and renders initials into the header badge
 * as long as the current session is not the guest user.
 */
function userInitials() {
    const userName = localStorage.getItem("userName");
    const refUser = document.getElementById("user");
    refUser.textContent = userName && userName !== "Guest" ? getInitials(userName) : "G";
}

/**
 * Extracts initials from a full name.
 * 
 * Splits the provided name into parts and returns the uppercase
 * initials of the first two name segments.
 * 
 * @param {string} fullName - Full name used to derive initials.
 * @returns {string} Two-letter initials.
 */
function getInitials(fullName) {
    const names = fullName.trim().split(/\s+/).filter(Boolean);
    if (!names.length) return "G";
    if (names.length === 1) return names[0].slice(0, 2).toUpperCase();
    return (names[0][0] + names[1][0]).toUpperCase();
}