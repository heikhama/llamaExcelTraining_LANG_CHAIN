/**
 * Show a Bootstrap alert popup with a message
 * @param {string} message - Message to display
 * @param {string} type - Bootstrap alert type (success, danger, warning, info)
 */
function showPopup(message, type = "info") {
  let popup = document.getElementById("popup");
  popup.className = `alert alert-${type} alert-dismissible fade show mt-3`;
  popup.innerHTML = `
    ${message}
    <button type="button" class="btn-close" onclick="this.parentElement.classList.add('d-none')"></button>
  `;
  popup.classList.remove("d-none");
}

/**
 * Show loading spinner modal
 */
function showLoading() {
  let modalEl = document.getElementById("loadingModal");
  let loadingModal = new bootstrap.Modal(modalEl, { backdrop: "static", keyboard: false });
  loadingModal.show();
  return loadingModal;
}

/**
 * Hide loading spinner modal
 */
function hideLoading() {
  let modalEl = document.getElementById("loadingModal");
  let loadingModal = bootstrap.Modal.getInstance(modalEl);
  if (loadingModal) loadingModal.hide();
}

/**
 * Copy response text to clipboard
 * @param {string} elementId - ID of the element containing the text
 */
function copyText(elementId) {
  let text = document.getElementById(elementId).innerText;
  navigator.clipboard.writeText(text).then(() => {
    showPopup("Copied to clipboard!", "success");
  }).catch(err => {
    showPopup("Failed to copy: " + err, "danger");
  });
}

/**
 * Upload Excel file to backend for training
 */
async function uploadFile() {
  try {
    let fileInput = document.getElementById("fileInput");
    if (fileInput.files.length === 0) {
      return showPopup("Please select a file first", "warning");
    }

    let formData = new FormData();
    formData.append("file", fileInput.files[0]);

    let res = await fetch("/upload", { method: "POST", body: formData });
    let data = await res.json();

    if (data.error) return showPopup(data.error, "danger");
    showPopup(data.message + ` (Rows: ${data.rows})`, "success");
  } catch (err) {
    showPopup("Upload failed: " + err, "danger");
  }
}

/**
 * Query the trained Excel (vector-based QA)
 */
async function sendQuery() {
  try {
    let query = document.getElementById("queryInput").value;
    if (!query) return showPopup("Please enter a query", "warning");

    // Show busy spinner
    showLoading();

    let res = await fetch("/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
    let data = await res.json();

    // Hide spinner
    hideLoading();

    if (data.error) return showPopup(data.error, "danger");

    document.getElementById("responseBox").textContent = data.reply;
    showPopup("Query successful!", "success");
  } catch (err) {
    hideLoading();
    showPopup("Query failed: " + err, "danger");
  }
}

/**
 * Ask a general question directly to the LLaMA model
 * (independent of uploaded Excel data)
 */
async function askLLM() {
  const query = document.getElementById("llmQuery").value;
  if (!query) return showPopup("Please enter a query.", "warning");

  try {
    // Show busy spinner
    showLoading();

    const response = await fetch("/llm_query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });

    const data = await response.json();

    // Hide spinner
    hideLoading();

    const outputDiv = document.getElementById("llmResponse");
    if (data.success) {
      outputDiv.innerText = data.reply;
      showPopup("LLM replied successfully!", "success");
    } else {
      outputDiv.innerText = "❌ Error: " + (data.error || "Unknown error");
      showPopup("LLM query failed: " + (data.error || "Unknown error"), "danger");
    }
  } catch (err) {
    hideLoading();
    document.getElementById("llmResponse").innerText =
      "⚠️ Request failed: " + err.message;
    showPopup("LLM query failed: " + err, "danger");
  }
}


/**
 * Clear the contents of a response box
 * @param {string} elementId - ID of the element to clear
 */
function clearText(elementId) {
  document.getElementById(elementId).innerText = "";
  showPopup("Response cleared.", "info");
}

// Copy Query Response
function copyResponse() {
  const text = document.getElementById("responseBox").innerText;
  if (text) {
    navigator.clipboard.writeText(text);
    showPopup("Response copied to clipboard!", "success");
  } else {
    showPopup("Nothing to copy!", "warning");
  }
}

// Clear Query Response
function clearResponse() {
  document.getElementById("responseBox").innerText = "";
  showPopup("Response cleared", "info");
}

// Copy LLaMA Response
function copyLLM() {
  const text = document.getElementById("llmResponse").innerText;
  if (text) {
    navigator.clipboard.writeText(text);
    showPopup("LLM response copied!", "success");
  } else {
    showPopup("Nothing to copy!", "warning");
  }
}

// Clear LLaMA Response
function clearLLM() {
  document.getElementById("llmResponse").innerText = "";
  showPopup("LLM response cleared", "info");
}


