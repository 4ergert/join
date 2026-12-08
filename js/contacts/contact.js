import { getData, putNewData, putEditData, deleteData } from "../shared/firebase.js";
import { createList } from "../shared/list.js";
import { getContactsListHeaderTemplate, getContactsListContentTemplate, getContactsInformationTemplate, getContactDialogTemplate, getContactDialogEditandDeleteMobileTemplate } from "../template/contacts_template.js";

/**
 * Initializes the contacts page data and UI.
 * 
 * Loads the persisted contacts, rebuilds the in-memory list,
 * renders the grouped sidebar, and restores the user badge.
 */
async function initContacts() {
    const data = await getData("/contacts");
    createList(data);
    renderContacts();
    userInitials();
}

/**
 * Validates a contact name field.
 * 
 * Requires a first and last name separated by a space.
 * 
 * @param {string} name - Contact full name.
 * @param {number} contactsIndex - Index of contact in list.
 * @returns {boolean} True when the name is valid.
 */
function validateName(name, contactsIndex) {
    const regex = /^[A-Za-z]+ [A-Za-z]+$/;
    if (!regex.test(name)) {
        showError(`name_error_${contactsIndex}`, "Please enter first & last name, letters only.");
        return false;
    }
    showError(`name_error_${contactsIndex}`, "");
    return true;
}

/**
 * Validates a contact phone field.
 * 
 * Accepts either international numbers with a leading plus sign
 * or local numbers beginning with zero.
 * 
 * @param {string} phone - Phone number.
 * @param {number} contactsIndex - Index of contact in list.
 * @returns {boolean} True when the phone number is valid.
 */
function validatePhone(phone, contactsIndex) {
    const regex = /^(\+\d{2}\s?|0)\d{5,}$/;
    if (!regex.test(phone)) {
        showError(`phone_error_${contactsIndex}`, "Please enter a valid phone number (f.e. +49184551984 or 0712353456)");
        return false;
    }
    showError(`phone_error_${contactsIndex}`, "");
    return true;
}

/**
 * Validates a contact email field.
 * 
 * @param {string} email - Email address.
 * @param {number} contactsIndex - Index of contact in list.
 * @returns {boolean} True when the email address is valid.
 */
function validateEmail(email, contactsIndex) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regex.test(email)) {
        showError(`email_error_${contactsIndex}`, "Please enter a valid email address");
        return false;
    }
    showError(`email_error_${contactsIndex}`, "");
    return true;
}

/**
 * Validates the full contact form for the current dialog.
 * 
 * @param {number} contactsIndex - Index of contact in list.
 * @returns {boolean} True when all fields are valid.
 */
function validateForm(contactsIndex) {
    let name = document.getElementById(`contact_dialog_input_name_${contactsIndex}`).value.trim();
    let email = document.getElementById(`contact_dialog_input_email_${contactsIndex}`).value.trim();
    let phone = document.getElementById(`contact_dialog_input_phone_${contactsIndex}`).value.trim();

    const validName = validateName(name, contactsIndex);
    const validEmail = validateEmail(email, contactsIndex);
    const validPhone = validatePhone(phone, contactsIndex);

    return validName && validEmail && validPhone;
}

/**
 * Saves changes to an existing contact when the form is valid.
 * 
 * @param {string} editOrAddNewContact - Action type.
 * @param {number} contactsIndex - Index of contact.
 */
function saveContact(editOrAddNewContact, contactsIndex) {
    if (!validateForm(contactsIndex)) return;
    editContact(editOrAddNewContact, contactsIndex);
}

/**
 * Saves a newly created contact when the form is valid.
 * 
 * @param {string} editOrAddNewContact - Action type.
 * @param {number} contactsIndex - Index of contact.
 */
function saveNewContact(editOrAddNewContact, contactsIndex) {
    if (!validateForm(contactsIndex)) return;
    addNewContact(editOrAddNewContact, contactsIndex);
}

/**
 * Creates a new contact and refreshes the contacts view.
 * 
 * Persists the new contact, re-renders the list, opens the newly
 * created detail view, and shows the success message.
 * 
 * @param {string} editOrAddNewContact - Action type.
 * @param {number} contactsIndex - Index of contact.
 */
async function addNewContact(editOrAddNewContact, contactsIndex) {
    let newContactId = await putNewData("/contacts/", contactsIndex);
    activeContact = null;
    renderContacts();
    closeContactDialog(contactsIndex);
    let newContactsIndex = contactsList.findIndex(contact => contact.id == newContactId);
    openContactInformation(newContactsIndex);
    openContactWasCreatedOrEditedSuccesfull(editOrAddNewContact);
}

/**
 * Deletes a contact and updates the list view.
 * 
 * @param {boolean} openDialog - Whether the edit dialog should be closed.
 * @param {boolean} openContactResponsive - Whether the mobile detail view should be closed.
 * @param {number} contactsIndex - Index of the contact to delete.
 */
async function deleteContact(openDialog, openContactResponsive, contactsIndex) {
    let deleteIndex = (contactsList[contactsIndex].id) - 1;
    await deleteData("/contacts/" + deleteIndex);
    contactsList = contactsList.filter(contact => contact.id !== deleteIndex + 1);
    renderContacts();
    closeContactInformation(contactsIndex);

    if (openDialog) {
        closeContactDialog(contactsIndex);
    }
    if (openContactResponsive) {
        closeContactInformationResponsive();
    }
}

/**
 * Updates an existing contact and refreshes view.
 * @param {string} editOrAddNewContact
 * @param {number} contactsIndex
 */
async function editContact(editOrAddNewContact, contactsIndex) {
    let currentContactId = await putEditData("/contacts/", contactsIndex);
    activeContact = null;
    renderContacts();

    let newContactsIndex = contactsList.findIndex(contact => contact.id == currentContactId);
    closeContactDialog(contactsIndex);
    openContactInformation(newContactsIndex);
    openContactWasCreatedOrEditedSuccesfull(editOrAddNewContact);
}

/**
 * Returns initials for a contact.
 * 
 * @param {number} contactsIndex - Contact index to inspect.
 * @returns {string|undefined} Derived initials for the contact.
 */
export function filterInitialsOfName(contactsIndex) {
    if (contactsIndex == contactsList.length) {
        return;
    } else {
        let contactName = contactsList[contactsIndex].name;
        let initials = contactName.split(' ').map(initial => initial.charAt(0)).join('');
        return initials;
    }
}

/**
 * Renders the full contacts list grouped by first letter.
 * 
 * Sorts contacts alphabetically, rebuilds all list groups,
 * and refreshes avatar colors for the current view.
 */
function renderContacts() {
    contentContactsListHeader.innerHTML = "";
    prenameInitialsList = [];
    intitialBackgroundcolors = [];

    contactsList.sort((a, b) => a.name.localeCompare(b.name));

    for (let contactsIndex = 0; contactsIndex < contactsList.length; contactsIndex++) {
        firstLetterOfPrenameIsEqual(contactsIndex);
        contactColor(contactsIndex);
    }
}

/**
 * Creates new group section when first letter changes.
 * @param {number} contactsIndex
 */
function firstLetterOfPrenameIsEqual(contactsIndex) {
    let firstLetterOfContact = contactsList[contactsIndex].name[0];

    if (!prenameInitialsList.includes(firstLetterOfContact)) {
        contentContactsListHeader.innerHTML += getContactsListHeaderTemplate(contactsIndex);
    }

    prenameInitialsList.push(firstLetterOfContact);
    pushContactIntoTableheader(contactsIndex);
}

/**
 * Appends contact into its letter group.
 * @param {number} contactsIndex
 */
function pushContactIntoTableheader(contactsIndex) {
    let contentContactsList = document.getElementById(`new_row_${contactsList[contactsIndex].name[0]}`);
    contentContactsList.innerHTML += getContactsListContentTemplate(contactsIndex);
}

/**
 * Assigns random background color to contact avatar.
 * @param {number} contactsIndex
 */
function contactColor(contactsIndex) {
    let contentInitialBackgroundColor = document.getElementById(`initial_bg_color_${contactsIndex}`);
    let randomColor = backgroundColors[Math.floor(Math.random() * backgroundColors.length)];

    contentInitialBackgroundColor.style.backgroundColor = randomColor;
    intitialBackgroundcolors.push(randomColor);
}

/**
 * Opens the contact information panel.
 * 
 * Handles toggling the active state, closing the previous selection,
 * and rendering the selected contact detail view.
 * 
 * @param {number} contactsIndex - Contact index to open.
 */
function openContactInformation(contactsIndex) {
    if (isActiveContact(contactsIndex)) return closeCurrentContact(contactsIndex);

    closePreviousContact(contactsIndex);
    activateContactView(contactsIndex);
    createContentInformation(contactsIndex);
    createEditButtonResponsive(contactsIndex);

    activeContact = contactsIndex;
}

/**
 * Closes contact information panel.
 * @param {number} contactsIndex
 */
function closeContactInformation(contactsIndex) {
    let contentContactWrapper = document.getElementById(`contact_wrapper_${contactsIndex}`);
    contentContactMain.style.overflow = "";
    contentContactWrapper.classList.remove('contact_wrapper_active');
    contentContactInformation.classList.add("contact_information_deactive");
    activeContact = null;
}

/**
 * Renders contact detail view.
 * @param {number} contactsIndex
 */
function createContentInformation(contactsIndex) {
    contentContactInformation.innerHTML = getContactsInformationTemplate(contactsIndex);
    contactColorInContactInformation(contactsIndex);
}

/**
 * Applies stored avatar color in detail view.
 * @param {number} contactsIndex
 */
function contactColorInContactInformation(contactsIndex) {
    let contentInitialBackgroundColorContactInformation = document.getElementById(`initial_bg_color_contact_information_${contactsIndex}`);
    let initialsColor = intitialBackgroundcolors[contactsIndex];

    contentInitialBackgroundColorContactInformation.style.backgroundColor = initialsColor;
}

/**
 * Applies avatar color in contact dialog.
 * @param {number} contactsIndex
 */
function contactColorInContactDialog(contactsIndex) {
    let contentInitialBackgroundColorContactDialog = document.getElementById(`initial_bg_color_contact_dialog_${contactsIndex}`);
    let contentInitialImageAddNewContact = document.getElementById(`initial_img_${(contactsIndex)}`);
    let contentInitialText = document.getElementById(`initial_text_${(contactsIndex)}`);
    let initialsColor = intitialBackgroundcolors[contactsIndex];

    if (initialsColor == undefined) {
        contentInitialBackgroundColorContactDialog.style.backgroundColor = "rgba(209, 209, 209, 1)";
        contentInitialImageAddNewContact.classList.remove("display_none_button_or_img");
        contentInitialText.style.display = "none";
    } else {
        contentInitialBackgroundColorContactDialog.style.backgroundColor = initialsColor;
    }
}

/**
 * Opens the edit contact dialog.
 * 
 * Creates the edit dialog markup, shows the modal, restores avatar color,
 * and pre-fills the current contact data.
 * 
 * @param {number} contactsIndex - Contact index to edit.
 * @param {Event} event - Optional triggering event.
 */
function openEditContactDialog(contactsIndex, event) {
    if (event) event.stopPropagation();

    contentDialogOfEditContact.innerHTML = getContactDialogTemplate(contactsIndex);

    let contentDialogContact = document.getElementById(`contact_dialog_${contactsIndex}`);
    contentDialogContact.showModal();
    contentDialogContact.classList.add("dialog_opend");
    contentDialogContact.classList.remove("dialog_closed");

    contactColorInContactDialog(contactsIndex);
    getCurrentContactData(contactsIndex);
}

/**
 * Loads current contact data into dialog.
 * @param {number} contactsIndex
 */
function getCurrentContactData(contactsIndex) {
    let contactInputEmail = document.getElementById(`contact_dialog_input_email_${contactsIndex}`);
    let contactInputName = document.getElementById(`contact_dialog_input_name_${contactsIndex}`);
    let contactInputPhone = document.getElementById(`contact_dialog_input_phone_${contactsIndex}`);

    contactInputName.value = contactsList[contactsIndex].name;
    contactInputEmail.value = contactsList[contactsIndex].email;
    contactInputPhone.value = contactsList[contactsIndex].phone;
}

/**
 * Closes contact dialog.
 * @param {number} contactsIndex
 */
function closeContactDialog(contactsIndex) {
    let contentDialogContact = document.getElementById(`contact_dialog_${contactsIndex}`);
    contentDialogContact.classList.remove("dialog_opend");
    contentDialogContact.classList.add("dialog_closed");

    setTimeout(function () {
        contentDialogContact.close();
    }, 125);
}

/**
 * Stops event bubbling inside dialog.
 * @param {Event} event
 */
function closeDialogOnBodyclick(event) {
    event.stopPropagation();
}

/**
 * Opens the dialog for creating a new contact.
 * 
 * Reuses the contact dialog shell in create mode and switches
 * the form controls to the add-contact state.
 * 
 * @param {number} contactsIndex - Ignored incoming index placeholder.
 * @param {Event} event - Optional triggering event.
 */
function openAddNewContactDialog(contactsIndex, event) {
    contactsIndex = contactsList.length;

    if (event) event.stopPropagation();

    contentDialogOfEditContact.innerHTML = getContactDialogTemplate(contactsIndex);

    let contentDialogContact = document.getElementById(`contact_dialog_${contactsIndex}`);
    contentDialogContact.showModal();
    contentDialogContact.classList.add("dialog_opend");
    contentDialogContact.classList.remove("dialog_closed");

    if (contactsIndex == contactsList.length) {
        createAddNewContactDialog(contactsIndex);
    }

    contactColorInContactDialog(contactsIndex);
}

/**
 * Switches dialog to "add new contact" mode.
 * @param {number} contactsIndex
 */
function createAddNewContactDialog(contactsIndex) {
    let contentDialogContactHeader = document.getElementById('edit_or_addNew_headline');
    let contentDialogContactDescription = document.getElementById('addNew_description_text');
    let contentDialogContactButtonDelete = document.getElementById(`contact_dialog_button_delete_${contactsIndex}`);
    let contentDialogContactButtonSave = document.getElementById(`contact_dialog_button_save_${contactsIndex}`);
    let contentDialogContactButtonCancel = document.getElementById(`contact_dialog_button_cancel_${contactsIndex}`);
    let contentDialogContactButtonCreate = document.getElementById(`contact_dialog_button_create_${contactsIndex}`);

    styleAddNewContactDialog(
        contentDialogContactHeader,
        contentDialogContactDescription,
        contact_dialog_header_direction,
        contentDialogContactButtonDelete,
        contentDialogContactButtonSave,
        contentDialogContactButtonCancel,
        contentDialogContactButtonCreate
    );
}

/**
 * Applies UI style for add-contact dialog.
 */
function styleAddNewContactDialog(headerText, descriptionText, directionOfHeaderAndDescription, deleteButton, saveButton, cancelButton, createButton) {
    headerText.innerText = "Add contact";
    descriptionText.style.display = "block";
    deleteButton.classList.add("display_none_button_or_img");
    saveButton.classList.add("display_none_button_or_img");
    cancelButton.classList.remove("display_none_button_or_img");
    createButton.classList.remove("display_none_button_or_img");
}

/**
 * Shows success message after create/edit.
 * @param {string} editOrAddNewContact
 */
function openContactWasCreatedOrEditedSuccesfull(editOrAddNewContact) {
    if (editOrAddNewContact == 'addNewContact') {
        styleOfCreadedOrEditedSuccessfully();
    }
    if (editOrAddNewContact == 'editContact') {
        let contentContactEditedTextSuccessfully = document.getElementById("contact_etited_text");
        let contentContactCreatedTextSuccessfully = document.getElementById("contact_created_text");

        contentContactEditedTextSuccessfully.classList.remove("contact_etited_text_deactive");
        contentContactCreatedTextSuccessfully.classList.add("contact_etited_text_deactive");

        styleOfCreadedOrEditedSuccessfully();
    }
}

/**
 * Animates success banner.
 */
function styleOfCreadedOrEditedSuccessfully() {
    let contentContactCreatedSuccesfully = document.getElementById("contact_createdSuccesfully");

    contentContactCreatedSuccesfully.classList.remove("contact_createdSuccesfully_deactive");
    contentContactCreatedSuccesfully.classList.add("contact_createdSuccesfully_animation");

    setTimeout(function () {
        contentContactCreatedSuccesfully.classList.add("contact_createdSuccesfully_deactive_animation");
    }, 2000);

    setTimeout(function () {
        contentContactCreatedSuccesfully.classList.add("contact_createdSuccesfully_deactive");
    }, 4000);
}

/**
 * Hides contact info on mobile.
 */
function closeContactInformationResponsive() {
    contentContact.classList.add('responsive_contactInformation_none');
}

/**
 * Renders edit/delete buttons for mobile.
 * @param {number} contactsIndex
 */
function createEditButtonResponsive(contactsIndex) {
    contentEditButton.innerHTML = getContactDialogEditandDeleteMobileTemplate(contactsIndex);
}

/**
 * Toggles mobile action menu.
 * @param {Event} event
 */
function addEditAndDeleteResponisve(event) {
    if (event) event.stopPropagation();

    let editAndDeleteMenu = document.getElementById('edit_and_delete_mobile_menu');

    if (menuStatus == 'on') return openResponsiveActionMenu(editAndDeleteMenu);
    if (!editAndDeleteMenu || menuStatus == 'off') closeResponsiveActionMenu(editAndDeleteMenu);
}

/**
 * Returns whether contact is active.
 * @param {number} contactsIndex
 * @returns {boolean}
 */
function isActiveContact(contactsIndex) {
    return activeContact == contactsIndex;
}

/**
 * Closes currently active contact.
 * @param {number} contactsIndex
 */
function closeCurrentContact(contactsIndex) {
    closeContactInformation(contactsIndex);
}

/**
 * Closes previous active contact.
 * @param {number} contactsIndex
 */
function closePreviousContact(contactsIndex) {
    if (activeContact === null || activeContact === contactsIndex) return;
    closeContactInformation(activeContact);
}

/**
 * Activates contact view.
 * @param {number} contactsIndex
 */
function activateContactView(contactsIndex) {
    let contentContactWrapper = document.getElementById(`contact_wrapper_${contactsIndex}`);
    contentContactMain.style.overflow = "hidden";
    contentContactWrapper.classList.add('contact_wrapper_active');
    contentContactInformation.classList.remove("contact_information_deactive");
    contentContactInformation.classList.add("contact_information_animation");
    contentContact.classList.remove('responsive_contactInformation_none');
}

/**
 * Opens responsive action menu.
 * @param {HTMLElement} editAndDeleteMenu
 */
function openResponsiveActionMenu(editAndDeleteMenu) {
    contentContact.style.overflow = "hidden";
    editAndDeleteMenu.classList.remove('close');
    editAndDeleteMenu.classList.add('open');
    menuStatus = 'off';
}

/**
 * Closes responsive action menu.
 * @param {HTMLElement} editAndDeleteMenu
 */
function closeResponsiveActionMenu(editAndDeleteMenu) {
    editAndDeleteMenu.classList.add('close');
    menuStatus = 'on';
    setTimeout(() => {
        contentContact.style.overflow = "";
        editAndDeleteMenu.classList.remove('open');
    }, 125);
}

window.initContacts = initContacts;
window.openContactInformation = openContactInformation;
window.openAddNewContactDialog = openAddNewContactDialog;
window.openEditContactDialog = openEditContactDialog;
window.closeContactDialog = closeContactDialog;
window.closeDialogOnBodyclick = closeDialogOnBodyclick;
window.saveNewContact = saveNewContact;
window.saveContact = saveContact;
window.deleteContact = deleteContact;
window.closeContactInformationResponsive = closeContactInformationResponsive;
window.addEditAndDeleteResponisve = addEditAndDeleteResponisve;
window.createEditButtonResponsive = createEditButtonResponsive;