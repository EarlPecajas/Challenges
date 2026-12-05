const API_URL = "/api/challenges/the-proxy-knows/preview";
const previewForm = document.querySelector("#preview-form");
const urlInput = document.querySelector("#url-input");
const previewButton = document.querySelector("#preview-button");
const loading = document.querySelector("#loading");
const errorMessage = document.querySelector("#error-message");
const previewResult = document.querySelector("#preview-result");
const resultTitle = document.querySelector("#result-title");
const resultDescription = document.querySelector("#result-description");
const resultUrl = document.querySelector("#result-url");
const resultStatus = document.querySelector("#result-status");
const resultContent = document.querySelector("#result-content");

if (window.location.protocol === "http:" || window.location.protocol === "https:") {
  urlInput.placeholder = new URL("/Arcade/", window.location.origin).href;
}

function renderPreview(preview) {
  resultTitle.textContent = preview.title || "Untitled page";
  resultDescription.textContent = preview.description || "No description was returned.";
  resultUrl.textContent = preview.url || "";
  resultStatus.textContent = `HTTP ${preview.statusCode || "—"}`;
  resultContent.textContent = preview.content || "No response details were returned.";
  previewResult.hidden = false;
}

previewForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = urlInput.value.trim();
  if (!url || previewButton.disabled) return;

  previewButton.disabled = true;
  loading.hidden = false;
  errorMessage.hidden = true;
  previewResult.hidden = true;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ url }),
    });
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("Vector could not read the preview response. Please try again.");
    }

    if (result.preview) renderPreview(result.preview);
    if (!response.ok || result.success !== true || !result.preview) {
      if (result.preview) {
        errorMessage.textContent = result.error || `The destination returned HTTP ${result.preview.statusCode}.`;
        errorMessage.hidden = false;
        return;
      }
      throw new Error(result.error || "Vector could not retrieve that page.");
    }
  } catch (error) {
    errorMessage.textContent = error.message || "Vector could not retrieve that page.";
    errorMessage.hidden = false;
    console.error("Vector preview request failed:", error);
  } finally {
    loading.hidden = true;
    previewButton.disabled = false;
    urlInput.focus();
  }
});
