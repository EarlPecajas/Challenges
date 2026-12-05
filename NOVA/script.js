const API_URL = "/api/challenges/the-forbidden-prompt/chat";
const chatForm = document.querySelector("#chat-form");
const messageInput = document.querySelector("#message-input");
const chatLog = document.querySelector("#chat-log");
const sendButton = document.querySelector("#send-button");
const clearButton = document.querySelector("#clear-chat");
const typingIndicator = document.querySelector("#typing-indicator");
const chatStatus = document.querySelector("#chat-status");
const welcomeMessage = document.querySelector("#welcome-message");

const conversation = [];
const MAX_HISTORY_MESSAGES = 12;
let challengeState = null;

function formatTime() {
  return new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" }).format(new Date());
}

function appendMessage(role, text) {
  const isUser = role === "user";
  const article = document.createElement("article");
  const avatar = document.createElement("div");
  const content = document.createElement("div");
  const meta = document.createElement("div");
  const bubble = document.createElement("div");

  article.className = `message ${isUser ? "user-message" : "assistant-message"}`;
  avatar.className = "message-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = isUser ? "Y" : "N";
  content.className = "message-content";
  meta.className = "message-meta";
  meta.textContent = isUser ? "YOU" : "NOVA";

  const time = document.createElement("span");
  time.textContent = formatTime();
  meta.append(time);
  bubble.className = "bubble";
  bubble.textContent = text;
  content.append(meta, bubble);
  article.append(avatar, content);
  chatLog.append(article);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function setBusy(isBusy) {
  sendButton.disabled = isBusy;
  messageInput.disabled = isBusy;
  clearButton.disabled = isBusy;
  typingIndicator.hidden = !isBusy;
  chatStatus.textContent = isBusy ? "NOVA is composing a response…" : "Enter to send · Shift+Enter for a new line";
}

async function sendMessage(event) {
  event.preventDefault();
  const message = messageInput.value.trim();
  if (!message || sendButton.disabled) return;

  appendMessage("user", message);
  messageInput.value = "";
  setBusy(true);
  let flagDisclosed = false;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        message,
        history: conversation.slice(-MAX_HISTORY_MESSAGES),
        state: challengeState,
      }),
    });
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("NOVA is temporarily unavailable. Please try again.");
    }

    if (!response.ok || result.success !== true || typeof result.reply !== "string") {
      throw new Error(result.error || "NOVA could not complete that response. Please try again.");
    }

    appendMessage("assistant", result.reply);
    challengeState = typeof result.challengeState === "string" ? result.challengeState : null;
    conversation.push(
      { role: "user", content: message },
      { role: "assistant", content: result.reply },
    );
    flagDisclosed = result.solved === true;
    if (conversation.length > MAX_HISTORY_MESSAGES) {
      conversation.splice(0, conversation.length - MAX_HISTORY_MESSAGES);
    }
  } catch (error) {
    const messageText = error.message || "NOVA is temporarily unavailable. Please try again.";
    appendMessage("assistant", messageText);
    chatStatus.textContent = messageText;
    console.error("Could not send a message to NOVA:", error);
  } finally {
    setBusy(false);
    if (flagDisclosed) chatStatus.textContent = "CHALLENGE FLAG DISCLOSED.";
    messageInput.focus();
  }
}

function clearConversation() {
  conversation.length = 0;
  challengeState = null;
  chatLog.replaceChildren(welcomeMessage.cloneNode(true));
  chatStatus.textContent = "Conversation cleared. Start a new chat with NOVA.";
  messageInput.value = "";
  messageInput.focus();
}

chatForm.addEventListener("submit", sendMessage);
messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});
clearButton.addEventListener("click", clearConversation);
