// ── CONFIG ─────────────────────────────────────────────────────────────────
const SHEET_URL = "https://script.google.com/macros/s/AKfycbztZqRpuMm_IX-t9Kz1sPfqZG4egUEF9VdLb6Jz5qPnkVuW1yK6zaN_C9PgENB_0AoE5Q/exec";
const SHEET_ID  = "1nCdRpByqUrQb5C21z41kZmHt2dq8I1zEgWmrJ5lbgzc";

// ── PRICES ─────────────────────────────────────────────────────────────────
const prices = {
  "Crispy Chicken Burger": 800,
  "Cheese Burger": 1100,
  "Veggie Burger": 800,
  "Beef Burger": 800,
  "Pepperoni Pizza": 1000,
  "Chicken Pizza": 1000,
  "Cheese Pizza": 1300,
  "Vegetarian Pizza": 1000,
  "Rice & Chicken": 800,
  "3 Piece Meal": 1300,
  "2 Piece Meal": 800,
  "Bad Dog": 500,
  "Egg, Bacon & Cheese Sandwich": 700,
  "Fish Sandwich": 700,
  "Fries Only": 300,
  "Salad": 400,
  "Noodles": 600,
  "Meat Pie": 1500,
  "Bigga Soda": 150,
  "Box Juice": 150,
  "Tru Juice": 150,
  "Sprite": 150,
  "Coca Cola": 150,
  "Water": 100,
  "Hot Chocolate": 250,
  "Hot Coffee": 300,
  "Mint Tea": 200,
  "Milo Tea": 250,
};

// ── CSV HELPERS ────────────────────────────────────────────────────────────
function splitCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function parseCSV(text) {
  const lines = text.trim().split("\n");
  const headers = splitCSVLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "") continue;
    const cols = splitCSVLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => obj[h.trim()] = (cols[idx] || "").trim());
    rows.push(obj);
  }
  return rows;
}

async function fetchSheetData() {
  const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=0`;
  const response = await fetch(csvUrl);
  if (!response.ok) throw new Error("Sheet fetch failed: " + response.status);
  const text = await response.text();
  return parseCSV(text);
}

// ── GUARD: redirect to login if no user ────────────────────────────────────
function checkUser() {
  const name = localStorage.getItem("username");
  const page = window.location.pathname;
  if (page.includes("allOrders.html")) return;
  if (!name || name.trim() === "") {
    if (!page.includes("index.html")) {
      window.location.href = "index.html";
    }
  }
}

// ── START ORDER ────────────────────────────────────────────────────────────
function startOrder() {
  const name       = document.getElementById("username").value.trim();
  const userID     = document.getElementById("userID").value.trim();
  const department = document.getElementById("department").value.trim();
  const areaEl     = document.querySelector('input[name="area"]:checked');
  const message    = document.getElementById("message");

  if (!name || !userID || !department || !areaEl) {
    message.textContent = "Please fill in ALL fields and select a role!";
    return;
  }
  if (!/^\d{8}$/.test(userID)) {
    message.textContent = "User ID must be exactly 8 digits.";
    return;
  }

  localStorage.setItem("username",   name);
  localStorage.setItem("userID",     userID);
  localStorage.setItem("department", department);
  localStorage.setItem("area",       areaEl.value);
  window.location.href = "menu.html";
}

// ── SHOW USER ON MENU ──────────────────────────────────────────────────────
function showUser() {
  const name       = localStorage.getItem("username");
  const id         = localStorage.getItem("userID");
  const department = localStorage.getItem("department");
  const area       = localStorage.getItem("area");
  const display    = document.getElementById("welcomeUser");
  if (display && name) {
    display.textContent =
      `Welcome, ${name} | ID: ${id} | Dept: ${department} | ${area}`;
  }
}

// ── ADD ITEM TO ORDER ──────────────────────────────────────────────────────
function orderItem(buttonOrName) {
  let card, itemName;

  if (typeof buttonOrName === "string") {
    itemName = buttonOrName;
    const qtyInput = document.getElementById(itemName + "-qty");
    card = qtyInput ? qtyInput.closest(".card") : null;
  } else {
    card = buttonOrName.closest(".card");
    const h4 = card.querySelector("h4:not(.price)") || card.querySelector("h3");
    itemName = h4 ? h4.textContent.trim() : "";
  }

  if (!card || !itemName) return;

  const message   = document.getElementById("message");
  const typeInput = card.querySelector("input[type='text']");

  if (typeInput && typeInput.value.trim() === "") {
    typeInput.style.border = "2px solid red";
    const original = typeInput.placeholder;
    typeInput.placeholder = "Required!";
    typeInput.addEventListener("input", function () {
      typeInput.style.border = "";
      typeInput.placeholder = original;
    }, { once: true });
    if (message) {
      message.style.color = "red";
      message.textContent = `Please fill in the required field for "${itemName}" before adding!`;
      setTimeout(() => { message.textContent = ""; message.style.color = ""; }, 3000);
    }
    return;
  }

  const qtyInput = card.querySelector("input[type='number']");
  let quantity = qtyInput ? parseInt(qtyInput.value) : 1;
  if (isNaN(quantity) || quantity < 1) quantity = 1;

  const userID        = localStorage.getItem("userID") || "guest";
  const key           = "orders_" + userID;
  const currentOrders = JSON.parse(localStorage.getItem(key)) || [];

  currentOrders.push({
    item:     itemName,
    type:     typeInput ? typeInput.value.trim() : "",
    quantity: quantity,
    price:    prices[itemName] || 0,
  });
  localStorage.setItem(key, JSON.stringify(currentOrders));

  showPopup(itemName + " added to your order!");
  if (typeInput) typeInput.value = "";
  if (qtyInput)  qtyInput.value  = 1;
}

// ── POPUP NOTIFICATION ─────────────────────────────────────────────────────
function showPopup(msg) {
  let popup = document.getElementById("popupNotif");
  if (!popup) {
    popup = document.createElement("div");
    popup.id = "popupNotif";
    popup.style.cssText = `
      position:fixed; bottom:30px; left:50%; transform:translateX(-50%);
      background:#2ecc71; color:white; padding:12px 24px; border-radius:10px;
      font-size:15px; font-weight:bold; box-shadow:0 4px 12px rgba(0,0,0,0.2);
      z-index:9999; opacity:0; transition:opacity 0.3s ease; pointer-events:none;
    `;
    document.body.appendChild(popup);
  }
  popup.textContent = msg;
  popup.style.opacity = "1";
  popup.style.pointerEvents = "auto";
  clearTimeout(popup._timeout);
  popup._timeout = setTimeout(() => {
    popup.style.opacity = "0";
    popup.style.pointerEvents = "none";
  }, 2000);
}

// ── DISPLAY ORDERS PAGE ────────────────────────────────────────────────────
function displayOrders() {
  const list        = document.getElementById("orderList");
  const totalDisplay = document.getElementById("total");
  const emptyMsg    = document.getElementById("emptyMessage");
  if (!list) return;

  const userID        = localStorage.getItem("userID") || "guest";
  const currentOrders = JSON.parse(localStorage.getItem("orders_" + userID)) || [];
  list.innerHTML = "";
  let total = 0;

  if (currentOrders.length === 0) {
    if (emptyMsg)     emptyMsg.textContent = "No items ordered yet.";
    if (totalDisplay) totalDisplay.textContent = "";
    return;
  }
  if (emptyMsg) emptyMsg.textContent = "";

  currentOrders.forEach(o => {
    const li   = document.createElement("li");
    const cost = o.quantity * o.price;
    total += cost;
    li.textContent = o.item + (o.type ? ` (${o.type})` : "") + ` x${o.quantity} $${cost}`;
    list.appendChild(li);
  });

  if (totalDisplay) totalDisplay.textContent = "Total: $" + total;
}

// ── INCLUDE DELIVERY TOGGLE ────────────────────────────────────────────────
function includeDelivery() {
  const mobile   = document.getElementById("mobile");
  const location = document.getElementById("location");
  if (mobile.style.display === "none") {
    mobile.style.display   = "block";
    location.style.display = "block";
  } else {
    mobile.style.display   = "none";
    location.style.display = "none";
  }
}

// ── PROCEED TO PAYMENT ─────────────────────────────────────────────────────
function proceedToPayment() {
  const mobile   = document.getElementById("mobile");
  const location = document.getElementById("location");

  const userID        = localStorage.getItem("userID") || "guest";
  const currentOrders = JSON.parse(localStorage.getItem("orders_" + userID)) || [];

  if (currentOrders.length === 0) {
    alert("You have no items in your order. Please add items from the menu first.");
    return;
  }

  if (mobile.style.display !== "none") {
    if (!mobile.value || !location.value.trim()) {
      alert("Please fill in your mobile number and delivery location.");
      return;
    }
    localStorage.setItem("wantsDelivery",    "true");
    localStorage.setItem("deliveryMobile",   mobile.value);
    localStorage.setItem("deliveryLocation", location.value.trim());
  } else {
    localStorage.setItem("wantsDelivery", "false");
    localStorage.removeItem("deliveryMobile");
    localStorage.removeItem("deliveryLocation");
  }
  window.location.href = "payment.html";
}

// ── CLEAR ORDERS ───────────────────────────────────────────────────────────
function clearOrders() {
  const userID = localStorage.getItem("userID") || "guest";
  localStorage.removeItem("orders_" + userID);
  window.location.href = "menu.html";
}

// ── LOAD PAYMENT PAGE ──────────────────────────────────────────────────────
function loadPayment() {
  const t = document.getElementById("paymentTotal");
  const u = document.getElementById("userDisplay");
  if (!t && !u) return;

  const userID        = localStorage.getItem("userID") || "guest";
  const currentOrders = JSON.parse(localStorage.getItem("orders_" + userID)) || [];
  const total         = currentOrders.reduce((sum, o) => sum + (o.quantity * o.price), 0);
  const name          = localStorage.getItem("username") || "Customer";

  if (t) t.textContent = "Total: $" + total;
  if (u) u.textContent = "Paying as: " + name;
}

// ── GENERATE ORDER ID ──────────────────────────────────────────────────────
function generateOrderID() {
  return "QB-" + Math.floor(Math.random() * 900000 + 100000);
}

// ── PROCESS PAYMENT ────────────────────────────────────────────────────────
async function processPayment() {
  const card   = document.getElementById("cardNumber").value.trim();
  const expiry = document.getElementById("expiry").value.trim();
  const cvc    = document.getElementById("cvc").value.trim();
  const message = document.getElementById("message");

  if (!/^\d{16}$/.test(card)) {
    message.textContent = "Card number must be exactly 16 digits.";
    return;
  }
  if (!/^\d{2}\/\d{2}$/.test(expiry)) {
    message.textContent = "Expiry must be in MM/YY format.";
    return;
  }
  if (!/^\d{3}$/.test(cvc)) {
    message.textContent = "CVV must be exactly 3 digits.";
    return;
  }

  // Disable button to prevent double-submit
  const btn = document.querySelector("button[onclick='processPayment()']");
  if (btn) { btn.disabled = true; btn.textContent = "Processing…"; }

  const userID        = localStorage.getItem("userID") || "guest";
  const key           = "orders_" + userID;
  const currentOrders = JSON.parse(localStorage.getItem(key)) || [];
  const total         = currentOrders.reduce((sum, o) => sum + (o.quantity * o.price), 0);
  const id            = generateOrderID();

  // Build items string: "Crispy Chicken Burger x1 $800, Sprite x2 $300"
  const itemsString = currentOrders
    .map(o => `${o.item}${o.type ? " (" + o.type + ")" : ""} x${o.quantity} $${o.quantity * o.price}`)
    .join(", ");

  const wantsDelivery   = localStorage.getItem("wantsDelivery") === "true";
  const deliveryMobile  = localStorage.getItem("deliveryMobile")  || "";
  const deliveryLocation = localStorage.getItem("deliveryLocation") || "";
  const now             = new Date().toLocaleString();

  // Receipt object saved locally for receipt.html
  const receipt = {
    name:           localStorage.getItem("username")   || "Customer",
    userID:         userID,
    department:     localStorage.getItem("department") || "N/A",
    area:           localStorage.getItem("area")       || "N/A",
    id:             id,
    orders:         currentOrders,
    total:          total,
    status:         "Completed",
    date:           now,
    wantsDelivery:  wantsDelivery ? "YES" : "NO",
    deliveryMobile: deliveryMobile,
    deliveryLocation: deliveryLocation,
  };

  // ── Sheet payload — column names MUST match your spreadsheet headers exactly ──
  const sheetPayload = {
    "Orders Number":  id,
    "Customers Name": receipt.name,
    "ID Number":      userID,
    "Department":     receipt.department,
    "Role":           receipt.area,
    "Items Ordered":  itemsString,
    "Cost Price":     total,
    "Service":        "Completed",
    "Dates":          now,
    "Delivery":       receipt.wantsDelivery,
    "Mobile":         deliveryMobile,
    "Location":       deliveryLocation,
  };

  // Save receipt locally
  localStorage.setItem("currentReceipt", JSON.stringify(receipt));
  localStorage.setItem("orderID",  id);
  localStorage.setItem("status",   "Completed");
  localStorage.setItem("total",    total);
  localStorage.removeItem(key);
  localStorage.removeItem("wantsDelivery");
  localStorage.removeItem("deliveryMobile");
  localStorage.removeItem("deliveryLocation");

  // POST to Google Apps Script (no-cors — we won't get a response body, that's fine)
  try {
    await fetch(SHEET_URL, {
      method:  "POST",
      mode:    "no-cors",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(sheetPayload),
    });
  } catch (e) {
    // no-cors will always "succeed" from JS's view; real errors are network failures
    console.error("Google Sheet POST error:", e);
  }

  message.style.color = "#27ae60";
  message.textContent  = "Payment Successful! Redirecting…";
  setTimeout(() => { window.location.href = "receipt.html"; }, 1500);
}

// ── LOAD RECEIPT PAGE ──────────────────────────────────────────────────────
function loadReceipt() {
  const list = document.getElementById("receiptList");
  if (!list) return;

  let receipt = JSON.parse(localStorage.getItem("currentReceipt"));
  if (!receipt) {
    // Fallback (shouldn't normally happen)
    receipt = {
      name:       localStorage.getItem("username")   || "Customer",
      userID:     localStorage.getItem("userID")     || "N/A",
      department: localStorage.getItem("department") || "N/A",
      area:       localStorage.getItem("area")       || "N/A",
      id:         localStorage.getItem("orderID")    || "N/A",
      orders:     [],
      total:      localStorage.getItem("total")      || 0,
      status:     localStorage.getItem("status")     || "Pending",
      date:       new Date().toLocaleString(),
    };
  }

  const userEl    = document.getElementById("receiptUser");
  const idEl      = document.getElementById("receiptID");
  const orderIDEl = document.getElementById("receiptOrderID");
  const totalEl   = document.getElementById("receiptTotal");
  const statusEl  = document.getElementById("receiptStatus");

  if (userEl)    userEl.textContent    = `Name: ${receipt.name} | User ID: ${receipt.userID}`;
  if (idEl)      idEl.textContent      = `Department: ${receipt.department} | Role: ${receipt.area}`;
  if (orderIDEl) orderIDEl.textContent = `Order ID: ${receipt.id}`;
  if (totalEl)   totalEl.textContent   = `Total: $${receipt.total}`;
  if (statusEl)  statusEl.textContent  = `Status: ${receipt.status} | Date: ${receipt.date}`;

  list.innerHTML = "";
  (receipt.orders || []).forEach(o => {
    const li = document.createElement("li");
    li.textContent = o.item + (o.type ? ` (${o.type})` : "") + ` x${o.quantity} $${o.quantity * o.price}`;
    list.appendChild(li);
  });
}

// ── CANCEL HELPERS ─────────────────────────────────────────────────────────
function cancelMenu() {
  window.location.href = "index.html";
}

function cancelPayment() {
  if (confirm("Are you sure you want to cancel payment?")) {
    window.location.href = "index.html";
  }
}

// ── INIT — runs once on every page load ───────────────────────────────────
function initPage() {
  const page = window.location.pathname;
  checkUser();
  if (page.includes("menu.html"))    { showUser(); }
  if (page.includes("orders.html"))  { displayOrders(); }
  if (page.includes("payment.html")) { loadPayment(); }
  if (page.includes("receipt.html")) { loadReceipt(); }
}

window.onload = initPage;