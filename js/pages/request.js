const webhookUrl = "http://localhost:5678/webhook-test/join";
const form = document.getElementById("request_form");
const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const submitButton = form.querySelector("button[type=submit]");
const status = document.getElementById("request_status");
const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

submitButton.disabled = !isLocal;
if (!isLocal) status.textContent = "Request submission is currently available for local testing only.";

/**
 * Validates the trimmed value and updates the inline error and aria-invalid state.
 *
 * @param {HTMLInputElement|HTMLTextAreaElement} field - Request field to validate.
 * @returns {boolean} Whether the value meets the required, length and applicable email rules.
 */
function validateField(field) {
  const value = field.value.trim();
  let message = "";
  if (!value) message = `Please enter your ${field.name}.`;
  else if (value.length > field.maxLength) message = `Use at most ${field.maxLength} characters.`;
  else if (field.name === "email" && !emailPattern.test(value)) {
    message = "Enter an email address such as name@example.com, without internal spaces.";
  }
  document.getElementById(`${field.name}_error`).textContent = message;
  field.setAttribute("aria-invalid", String(Boolean(message)));
  return !message;
}

form.addEventListener("input", /** Revalidates a previously invalid field as the user edits it. */ ({ target }) => {
  if (target.getAttribute("aria-invalid") === "true") validateField(target);
});

/**
 * Validates all form fields and collects their trimmed values.
 * The email address is converted to lowercase.
 *
 * @returns {{fields: URLSearchParams, firstInvalid: (HTMLElement|undefined)}} Request body and the first invalid field, if any.
 */
function collectFields() {
  const fields = new URLSearchParams();
  let firstInvalid;
  for (const field of form.querySelectorAll("input, textarea")) {
    if (!validateField(field) && !firstInvalid) firstInvalid = field;
    const value = field.value.trim();
    fields.set(field.name, field.name === "email" ? value.toLowerCase() : value);
  }
  return { fields, firstInvalid };
}

/**
 * Posts the fields to the n8n test webhook and checks the receipt.
 *
 * @param {URLSearchParams} fields - Validated request body.
 * @returns {Promise<void>} Resolves when n8n confirms receipt, rejects otherwise.
 */
async function sendRequest(fields) {
  const response = await fetch(webhookUrl, {
    method: "POST",
    body: fields,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Webhook returned HTTP ${response.status}.`);
  const receipt = await response.json();
  if (receipt.received !== true) throw new Error("Unexpected webhook response.");
}

/**
 * Handles the form submission without navigating away.
 * Focuses the first invalid field and resets the form only after n8n confirms receipt.
 *
 * @param {SubmitEvent} event - Form submission to handle.
 * @returns {Promise<void>}
 */
async function handleSubmit(event) {
  event.preventDefault();
  if (submitButton.disabled) return;

  status.textContent = "";
  const { fields, firstInvalid } = collectFields();
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  submitButton.disabled = true;
  status.textContent = "Sending test request...";
  try {
    await sendRequest(fields);
    status.textContent = "Test request received by n8n. No ticket was created.";
    form.reset();
  } catch (error) {
    console.error("Stakeholder test request was not confirmed:", error);
    status.textContent = "No confirmation from n8n. Check the local workflow and select 'Listen for test event' before retrying.";
  } finally {
    submitButton.disabled = false;
  }
}

form.addEventListener("submit", handleSubmit);
