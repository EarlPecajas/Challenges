const membershipStatus = document.querySelector("#membership-status");
const headerMembership = document.querySelector("#header-membership");
const vaultButton = document.querySelector("#vault-button");
const notice = document.querySelector("#notice");
const vaultResult = document.querySelector("#vault-result");
const vaultTitle = document.querySelector("#vault-title");
const exclusiveRewards = document.querySelector("#exclusive-rewards");
const flagButton = document.querySelector("#flag-button");
const flagPanel = document.querySelector("#flag-panel");
const flagValue = document.querySelector("#flag-value");
const copyButton = document.querySelector("#copy-button");
const copyStatus = document.querySelector("#copy-status");

let retrievedFlag = "";

async function requestApi(action, method = "GET") {
  const response = await fetch(`/api/cookie-monster?action=${encodeURIComponent(action)}`, {
    method,
    cache: "no-store",
    headers: method === "POST" ? { "Content-Type": "application/json" } : {},
    body: method === "POST" ? "{}" : undefined,
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || `The bakery responded with status ${response.status}.`);
  }

  return result;
}

function showNotice(message, isError = false) {
  notice.textContent = message;
  notice.classList.toggle("error", isError);
  notice.hidden = false;
}

async function loadMembership() {
  try {
    await requestApi("session");
    const result = await requestApi("membership");
    membershipStatus.textContent = result.membership;
    headerMembership.textContent = result.membership;
    vaultButton.disabled = false;
  } catch (error) {
    membershipStatus.textContent = "Card unavailable";
    headerMembership.textContent = "Club card unavailable";
    showNotice(`${error.message} Please refresh after clearing the club card cookie.`, true);
    console.error("Could not load the Cookie Club card:", error);
  }
}

async function enterVault() {
  vaultButton.disabled = true;
  notice.hidden = true;

  try {
    const result = await requestApi("vault", "POST");
    vaultTitle.textContent = result.message;
    exclusiveRewards.replaceChildren(...result.rewards.map((reward) => {
      const item = document.createElement("span");
      item.textContent = reward;
      return item;
    }));
    vaultResult.hidden = false;
    vaultResult.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (error) {
    showNotice(error.message, true);
    console.error("Could not enter the Cookie Vault:", error);
  } finally {
    vaultButton.disabled = false;
  }
}

async function revealFlag() {
  flagButton.disabled = true;
  flagButton.textContent = "Checking your club card…";

  try {
    const result = await requestApi("flag", "POST");
    if (typeof result.flag !== "string" || !result.flag) {
      throw new Error("The Cookie Vault did not return a flag.");
    }

    retrievedFlag = result.flag;
    flagValue.textContent = retrievedFlag;
    flagPanel.hidden = false;
    flagButton.hidden = true;
  } catch (error) {
    showNotice(error.message, true);
    console.error("Could not retrieve the Cookie Vault flag:", error);
    flagButton.disabled = false;
    flagButton.textContent = "Try again";
  }
}

async function copyFlag() {
  if (!retrievedFlag) {
    return;
  }

  try {
    await navigator.clipboard.writeText(retrievedFlag);
    copyStatus.textContent = "Copied to clipboard!";
  } catch (error) {
    copyStatus.textContent = "Copy failed. Please select and copy the flag.";
    console.error("Could not copy the Cookie Vault flag:", error);
  }
}

vaultButton.addEventListener("click", enterVault);
flagButton.addEventListener("click", revealFlag);
copyButton.addEventListener("click", copyFlag);
loadMembership();
