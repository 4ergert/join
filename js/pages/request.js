const webhookUrl = "http://localhost:5678/webhook-test/stakeholder-request";
const form = document.getElementById("request_form");
const emailInput = form.elements.namedItem("email");
const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const submitButton = form.querySelector("button[type=submit]");
const status = document.getElementById("request_status");
const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

submitButton.disabled = !isLocal;
// Normalize the email before running the form's native constraint checks.
form.noValidate = true;
if (!isLocal) status.textContent = "Request submission is currently available for local testing only.";

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;

  emailInput.value = emailInput.value.trim();
  emailInput.setCustomValidity(emailInput.value && !emailPattern.test(emailInput.value)
    ? "Enter an email address such as name@example.com, without internal spaces."
    : "");
  if (!form.reportValidity()) return;

  const fields = new FormData(form);
  for (const [key, value] of fields) {
    if (!value.trim()) {
      status.textContent = `Please enter a value for ${key}.`;
      form.elements.namedItem(key).focus();
      return;
    }
    fields.set(key, value.trim());
  }
  fields.set("email", emailInput.value.toLowerCase());

  submitButton.disabled = true;
  status.textContent = "Sending test request...";
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      body: new URLSearchParams(fields),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Webhook returned HTTP ${response.status}.`);
    const receipt = await response.json();
    if (receipt.received !== true) throw new Error("Unexpected webhook response.");
    status.textContent = "Test request received by n8n. No ticket was created.";
    form.reset();
  } catch (error) {
    console.error("Stakeholder test request was not confirmed:", error);
    status.textContent = "No confirmation from n8n. Check the local workflow and select 'Listen for test event' before retrying.";
  } finally {
    submitButton.disabled = false;
  }
});
