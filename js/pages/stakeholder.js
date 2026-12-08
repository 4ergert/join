const quotaUrl = "https://join-hergert.app.n8n.cloud/webhook/join-daily-quota";
const refreshInterval = 5 * 60 * 1000;
const status = document.getElementById("quota_status");
const limitPage = document.body.classList.contains("stakeholder_limit_reached");
let refreshing = false;

/**
 * Refreshes the displayed quota and redirects when the limit state changes.
 * A failed lookup is reported without changing the current page.
 *
 * @returns {Promise<void>}
 */
async function refreshQuota() {
  if (refreshing) return;
  refreshing = true;

  try {
    const response = await fetch(quotaUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Quota webhook returned HTTP ${response.status}.`);
    const quota = await response.json();
    if (!Number.isSafeInteger(quota.used) || quota.used < 0 ||
        !Number.isSafeInteger(quota.limit) || quota.limit < 1) {
      throw new Error("Invalid quota response.");
    }

    const reached = quota.used >= quota.limit;
    if (reached !== limitPage) {
      window.location.replace(reached ? "./stakeholder_limit_reached.html" : "./stakeholder.html");
      return;
    }

    const used = document.createElement("strong");
    const limit = document.createElement("strong");
    used.textContent = quota.used;
    limit.textContent = quota.limit;
    status.replaceChildren(used, " of ", limit, " requests used today");
    if (limitPage) {
      document.getElementById("limit_notice").hidden = false;
      document.getElementById("limit_description").hidden = false;
    }
  } catch (error) {
    console.error("Could not retrieve the daily request limit:", error);
    status.textContent = "The daily request limit is currently unavailable.";
    if (limitPage) {
      document.getElementById("limit_notice").hidden = true;
      document.getElementById("limit_description").hidden = true;
    }
  } finally {
    refreshing = false;
  }
}

refreshQuota();
setInterval(() => {
  if (!document.hidden) refreshQuota();
}, refreshInterval);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshQuota();
});
