const deviceForm = document.querySelector("#device-form");
const partsList = document.querySelector("#parts-list");
const partSearch = document.querySelector("#part-search");

let allParts = [];

function createTextElement(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}
function readPhotoAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Photo could not be read."));

    reader.readAsDataURL(file);
  });
}
function renderParts(searchTerm = "") {
  if (!partsList) return;

  const search = searchTerm.trim().toLowerCase();

  const matchingParts = allParts.filter((part) => {
    const searchableText = [
      part.partName,
      part.deviceType,
      part.deviceModel,
      part.condition,
      part.compatibleModels,
      part.location,
      part.technician
    ].join(" ").toLowerCase();

    return searchableText.includes(search);
  });

  partsList.replaceChildren();

  if (matchingParts.length === 0) {
    partsList.append(
      createTextElement(
        "p",
        "empty-state",
        search ? "No matching parts found." : "No parts are listed yet."
      )
    );
    return;
  }

  matchingParts.forEach((part) => {
    const card = document.createElement("article");
    card.className = "part-card";

    card.append(
     createTextElement(
  "span",
  "part-badge",
  part.condition.toLowerCase().includes("demo") ? "DEMO LISTING" : "TESTED PART"
),
      createTextElement("h3", "part-name", part.partName),
      createTextElement(
        "p",
        "part-device",
        `${part.deviceType} · ${part.deviceModel}`
      ),
      createTextElement("p", "part-condition", part.condition),
      createTextElement(
        "p",
        "part-compatibility",
        `Fits: ${part.compatibleModels}`
      ),
      createTextElement("p", "part-location", `Location: ${part.location}`),
      createTextElement(
        "p",
        "part-price",
        new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: "INR",
          maximumFractionDigits: 0
        }).format(Number(part.price))
      ),
      createTextElement(
        "p",
        "part-technician",
        `Listed by ${part.technician}`
      )
    );

    partsList.append(card);
  });
}

async function loadParts() {
  if (!partsList) return;

  try {
    const response = await fetch("/api/parts");

    if (!response.ok) {
      throw new Error("Parts could not be loaded.");
    }

    allParts = await response.json();
    renderParts(partSearch ? partSearch.value : "");
  } catch (error) {
    partsList.replaceChildren(
      createTextElement(
        "p",
        "empty-state",
        "Parts could not be loaded. Please refresh the page."
      )
    );
  }
}

if (partSearch) {
  partSearch.addEventListener("input", () => {
    renderParts(partSearch.value);
  });
}

if (deviceForm) {
  const formMessage = document.createElement("p");
  formMessage.id = "form-message";
  formMessage.setAttribute("role", "status");
  formMessage.setAttribute("aria-live", "polite");
  deviceForm.appendChild(formMessage);

  deviceForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!deviceForm.checkValidity()) {
      deviceForm.reportValidity();
      return;
    }

    const submitButton = deviceForm.querySelector('button[type="submit"]');
    const photoInput = deviceForm.querySelector("#device-photo");
const photoFile = photoInput.files[0];

if (photoFile && !photoFile.type.startsWith("image/")) {
  formMessage.textContent = "Please choose an image file.";
  formMessage.style.color = "#98422a";
  return;
}

if (photoFile && photoFile.size > 1024 * 1024) {
  formMessage.textContent = "Please choose an image smaller than 1 MB.";
  formMessage.style.color = "#98422a";
  return;
}

const requestData = Object.fromEntries(new FormData(deviceForm).entries());
delete requestData.devicePhoto;

    submitButton.disabled = true;
    submitButton.textContent = "Sending...";
    formMessage.textContent = "";

    try {
        if (photoFile) {
  requestData.photoData = await readPhotoAsDataUrl(photoFile);
}
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestData)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not send your request.");
      }

      formMessage.textContent =
        `Request received! Your reference number is ${result.id}.`;
      formMessage.style.color = "#35463b";
      deviceForm.reset();
    } catch (error) {
      formMessage.textContent =
        "We could not send your request. Please check that the server is running and try again.";
      formMessage.style.color = "#98422a";
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Request an inspection";
    }
  });
}

loadParts();
const partForm = document.querySelector("#part-form");

if (partForm) {
  const partMessage = document.createElement("p");
  partMessage.setAttribute("role", "status");
  partMessage.setAttribute("aria-live", "polite");
  partForm.appendChild(partMessage);

  partForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!partForm.checkValidity()) {
      partForm.reportValidity();
      return;
    }

    const submitButton = partForm.querySelector('button[type="submit"]');
    const partData = Object.fromEntries(new FormData(partForm).entries());

    submitButton.disabled = true;
    submitButton.textContent = "Adding...";
    partMessage.textContent = "";

    try {
      const response = await fetch("/api/parts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(partData)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not add this part.");
      }

      partMessage.textContent = "Part listing added successfully.";
      partMessage.style.color = "#35463b";
      partForm.reset();

      if (partSearch) {
        partSearch.value = "";
      }

      await loadParts();
    } catch (error) {
      partMessage.textContent =
        "We could not add this part yet. The server endpoint is the next step.";
      partMessage.style.color = "#98422a";
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Add part listing";
    }
  });
}
const feeType = document.querySelector("#fee-type");
const transactionAmount = document.querySelector("#transaction-amount");
const calculateFeeButton = document.querySelector("#calculate-fee");
const feeResult = document.querySelector("#fee-result");

if (calculateFeeButton && feeType && transactionAmount && feeResult) {
  calculateFeeButton.addEventListener("click", () => {
    const amount = Number(transactionAmount.value);

    if (!Number.isFinite(amount) || amount <= 0) {
      feeResult.textContent = "Enter an amount greater than ₹0.";
      return;
    }

    const commissionRate = feeType.value === "direct-sale" ? 0 : 0.10;
    const platformFee = Math.round(amount * commissionRate);
    const technicianReceives = amount - platformFee;

    const formatRupees = (value) =>
      new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
      }).format(value);

    feeResult.textContent =
      `Platform fee: ${formatRupees(platformFee)} · Technician receives: ${formatRupees(technicianReceives)}`;
  });
}
const requestsList = document.querySelector("#requests-list");

async function loadRequests() {
  if (!requestsList) return;

  try {
    const response = await fetch("/api/requests");

    if (!response.ok) {
      throw new Error("Requests could not be loaded.");
    }

    const requests = await response.json();
    requestsList.replaceChildren();

    if (requests.length === 0) {
      requestsList.append(
        createTextElement("p", "empty-state", "No inspection requests yet.")
      );
      return;
    }

    requests.forEach((request) => {
      const card = document.createElement("article");
      card.className = "request-card";

      const status = createTextElement("span", "request-status", "New request");
      const title = createTextElement(
        "h3",
        "",
        `${request.deviceType} · ${request.deviceModel}`
      );
      const issue = createTextElement("p", "", `Issue: ${request.issue}`);
      const choice = createTextElement(
        "p",
        "",
        `Customer is exploring: ${request.customerChoice}`
      );
      const visit = createTextElement(
        "p",
        "",
        `Inspection: ${request.inspectionPreference}`
      );
      const area = createTextElement("p", "", `Area: ${request.area}`);
      const reference = createTextElement("p", "", `Reference: ${request.id}`);

      const cardContents = [status, title, issue, choice, visit, area, reference];

if (request.photoData) {
  const photo = document.createElement("img");
  photo.className = "request-photo";
  photo.src = request.photoData;
  photo.alt = `Uploaded photo of ${request.deviceType}`;
  cardContents.splice(1, 0, photo);
}

card.append(...cardContents);
      requestsList.append(card);
    });
  } catch (error) {
    requestsList.replaceChildren(
      createTextElement(
        "p",
        "empty-state",
        "Requests could not be loaded. Please refresh the page."
      )
    );
  }
}

loadRequests();