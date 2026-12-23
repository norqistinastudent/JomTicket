// ===================================
// JOMTICKET - SUPABASE CONFIG
// ===================================
const SUPABASE_URL = "https://ygblahikithxkcdodipl.supabase.co";
const SUPABASE_KEY = "sb_publishable_QQoaDCbcAmQGAUAZPa-U1g_mU2ltyR5";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let attractions = [];
let selectedAttraction = null;
let authMode = "login";

// ===================================
// INIT
// ===================================
async function init() {
  const { data } = await db.auth.getSession();
  currentUser = data.session?.user || null;
  updateAccountArea();
  await loadAttractions();
  if (currentUser) await loadBookings();
  db.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    updateAccountArea();
    if (currentUser) await loadBookings();
    else document.getElementById("bookingList").innerHTML = "<p>Please login to view your bookings.</p>";
  });
}

// ===================================
// LOAD ATTRACTIONS
// ===================================
async function loadAttractions() {
  const container = document.getElementById("attractionList");
  container.innerHTML = "<p>Loading attractions...</p>";
  const { data, error } = await db.from("attractions").select("*").order("name");
  if (error) {
    container.innerHTML = "<p>Unable to load attractions. Please check your database setup.</p>";
    console.error(error);
    return;
  }
  attractions = data || [];
  renderAttractions();
}

function renderAttractions() {
  const container = document.getElementById("attractionList");
  const search = document.getElementById("search").value.toLowerCase();
  const state = document.getElementById("stateFilter").value;
  const category = document.getElementById("categoryFilter").value;
  const filtered = attractions.filter(place => {
    const matchSearch = place.name.toLowerCase().includes(search) || (place.description || "").toLowerCase().includes(search) || (place.location || "").toLowerCase().includes(search);
    const matchState = !state || place.state === state;
    const matchCategory = !category || place.category === category;
    return matchSearch && matchState && matchCategory;
  });
  if (!filtered.length) {
    container.innerHTML = "<p>No attractions found.</p>";
    return;
  }
  container.innerHTML = `<p style="margin-bottom:15px"><b>${filtered.length} places found</b></p>` + filtered.map(place => `
    <div class="card">
      <img src="${escapeHTML(place.image_url || "")}" alt="${escapeHTML(place.name)}" onerror="this.src='https://placehold.co/600x400?text=JomTicket'">
      <div class="card-body">
        <h3>${escapeHTML(place.name)}</h3>
        <p>📍 ${escapeHTML(place.location || place.state)}</p>
        <p style="font-size:13px;color:#777">${escapeHTML(place.address || "")}</p>
        <p>🏷️ ${escapeHTML(place.category)} | ${escapeHTML(place.state)}</p>
        <p>${escapeHTML(place.description || "")}</p>
        <p class="price">RM ${Number(place.price).toFixed(2)}</p>
        <a href="https://www.google.com/maps/search/${encodeURIComponent(place.name + ' ' + (place.location || place.state))}" target="_blank" style="display:block;text-align:center;margin:8px 0;color:#1459b8;font-weight:bold;text-decoration:none">📍 View Location on Map</a>
        <button onclick="openBooking(${Number(place.id)})">Book Ticket</button>
      </div>
    </div>
  `).join("");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

// ===================================
// LOGIN / REGISTER
// ===================================
function showAuth() {
  authMode = "login";
  document.getElementById("authTitle").textContent = "Login";
  document.querySelector("#authModal .main-btn").textContent = "Login";
  document.getElementById("authMessage").textContent = "";
  document.querySelector(".switch").textContent = "Don't have an account? Register";
  document.getElementById("authModal").style.display = "flex";
}
function toggleAuth() {
  authMode = authMode === "login" ? "register" : "login";
  document.getElementById("authTitle").textContent = authMode === "login" ? "Login" : "Create Account";
  document.querySelector("#authModal .main-btn").textContent = authMode === "login" ? "Login" : "Register";
  document.querySelector(".switch").textContent = authMode === "login" ? "Don't have an account? Register" : "Already have an account? Login";
  document.getElementById("authMessage").textContent = "";
}
async function authenticate() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const message = document.getElementById("authMessage");
  if (!email || password.length < 6) { message.textContent = "Enter a valid email and password (at least 6 characters)."; return; }
  message.textContent = "Please wait...";
  let result;
  if (authMode === "login") result = await db.auth.signInWithPassword({ email, password });
  else result = await db.auth.signUp({ email, password });
  if (result.error) { message.textContent = result.error.message; return; }
  if (authMode === "register" && !result.data.session) { message.textContent = "Registration successful. Please check your email to confirm your account, then login."; return; }
  currentUser = result.data.user;
  closeModal("authModal");
  updateAccountArea();
  await loadBookings();
}
function updateAccountArea() {
  const area = document.getElementById("accountArea");
  if (currentUser) {
    area.innerHTML = `<span class="user-email">${escapeHTML(currentUser.email)}</span>
      <button onclick="showProfile()">Profile</button>
      <button onclick="logout()">Logout</button>`;
  } else {
    area.innerHTML = `<button onclick="showAuth()">Login / Register</button>`;
  }
}
async function logout() {
  const { error } = await db.auth.signOut();
  if (error) return alert(error.message);
  currentUser = null;
  updateAccountArea();
}

// ===================================
// BOOKING + PAYMENT SIMULASI
// ===================================
function openBooking(id) {
  if (!currentUser) { alert("Please login before booking a ticket."); showAuth(); return; }
  selectedAttraction = attractions.find(p => Number(p.id) === Number(id));
  if (!selectedAttraction) return;
  document.getElementById("selectedName").textContent = selectedAttraction.name;
  document.getElementById("selectedPrice").textContent = "Ticket price: RM " + Number(selectedAttraction.price).toFixed(2);
  document.getElementById("selectedLocation").textContent = "📍 " + (selectedAttraction.location || selectedAttraction.state) + " - " + (selectedAttraction.address || "");
  const dateInput = document.getElementById("visitDate");
  dateInput.min = new Date().toLocaleDateString("en-CA");
  document.getElementById("quantity").value = 1;
  document.getElementById("bookingMessage").textContent = "";
  updatePayTotal();
  document.getElementById("bookingModal").style.display = "flex";
  document.getElementById("quantity").oninput = updatePayTotal;
  document.getElementById("payMethod").onchange = updatePayTotal;
}
function updatePayTotal() {
  if (!selectedAttraction) return;
  const qty = Number(document.getElementById("quantity").value || 1);
  const method = document.getElementById("payMethod")?.value || "Card";
  document.getElementById("payTotal").textContent = "Total to Pay (" + method + "): RM " + (Number(selectedAttraction.price) * qty).toFixed(2);
}
async function confirmBooking() {
  if (!currentUser || !selectedAttraction) return alert("Please login first.");
  const visitDate = document.getElementById("visitDate").value;
  const quantity = Number(document.getElementById("quantity").value);
  const payMethod = document.getElementById("payMethod")?.value || "Card";
  const message = document.getElementById("bookingMessage");
  const today = new Date().toLocaleDateString("en-CA");
  if (!visitDate || visitDate < today) { message.textContent = "Please select a valid visit date."; return; }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) { message.textContent = "Quantity must be between 1 and 20."; return; }
  message.textContent = "Processing payment (simulasi)...";
  const { data: booking, error } = await db.from("bookings").insert({
    user_id: currentUser.id,
    attraction_id: selectedAttraction.id,
    quantity: quantity,
    visit_date: visitDate,
    payment_method: payMethod,
    payment_status: 'Paid'
  }).select().single();
  if (error) { message.textContent = error.message; console.error(error); return; }
  const total = Number(selectedAttraction.price) * quantity;
  await db.from("payments").insert({ booking_id: booking.id, user_id: currentUser.id, amount: total, method: payMethod, status: 'Paid' });
  alert("Payment successful! Booking saved. Total RM " + total.toFixed(2));
  closeModal("bookingModal");
  await loadBookings();
}

// ===================================
// MY BOOKINGS + CANCEL + REFUND
// ===================================
async function loadBookings() {
  const container = document.getElementById("bookingList");
  if (!currentUser) { container.innerHTML = "<p>Please login to view your bookings.</p>"; return; }
  container.innerHTML = "<p>Loading your bookings...</p>";
  const { data, error } = await db.from("bookings").select(`id, quantity, visit_date, total_price, status, created_at, payment_method, payment_status, refund_status, refund_amount, attractions (name, state, location, address)`).order("created_at", { ascending: false });
  if (error) { container.innerHTML = "<p>Unable to load bookings.</p>"; console.error(error); return; }
  if (!data || data.length === 0) { container.innerHTML = "<p>You have no bookings yet.</p>"; return; }
  container.innerHTML = data.map(b => `
    <div class="booking-item">
      <h3>${escapeHTML(b.attractions?.name || "Attraction")}</h3>
      <p>📍 ${escapeHTML(b.attractions?.location || b.attractions?.state || "")}</p>
      <p>📅 Visit Date: ${escapeHTML(b.visit_date)}</p>
      <p>🎟️ Tickets: ${b.quantity}</p>
      <p>💰 Total: RM ${Number(b.total_price).toFixed(2)} | Paid via ${escapeHTML(b.payment_method || "Card")} - ${escapeHTML(b.payment_status || "Paid")}</p>
      <p>Status: <strong>${escapeHTML(b.status)}</strong></p>
      ${b.status === 'Cancelled'
        ? `<p style="color:green"><b>Refund: RM ${Number(b.refund_amount || 0).toFixed(2)} - ${escapeHTML(b.refund_status || "")}</b></p>`
        : `<button onclick="cancelBooking(${b.id},'${b.visit_date}',${b.total_price})" style="background:#d94d32;margin-top:8px">Cancel Ticket & Request Refund</button>`}
      <p>Booking ID: JT-${b.id}</p>
    </div>
  `).join("");
}

async function cancelBooking(id, visitDate, total) {
  if (!confirm("Cancel this ticket? Refund akan dikira automatik.\n>3 hari sebelum visit = 100% refund\n<3 hari = 50% refund")) return;
  const daysLeft = (new Date(visitDate) - new Date()) / (1000*60*60*24);
  const refund = daysLeft > 3 ? Number(total) : Number(total) * 0.5;
  const { error } = await db.from("bookings").update({ status: 'Cancelled', refund_status: 'Refunded', refund_amount: refund }).eq("id", id).eq("user_id", currentUser.id);
  if (error) return alert(error.message);
  alert("Cancelled. Refund RM " + refund.toFixed(2) + " akan dikreditkan (simulasi).");
  await loadBookings();
}

// ===================================
// PROFILE
// ===================================
async function showProfile() {
  if (!currentUser) return showAuth();
  const { data: prof } = await db.from("profiles").select("*").eq("id", currentUser.id).single();
  const { data: books } = await db.from("bookings").select("*").eq("user_id", currentUser.id);
  const totalSpent = (books || []).filter(b => b.status !== 'Cancelled').reduce((s, b) => s + Number(b.total_price), 0);
  const totalRefund = (books || []).reduce((s, b) => s + Number(b.refund_amount || 0), 0);
  document.getElementById("profileContent").innerHTML = `
    <h2>My Profile 👤</h2>
    <p><b>Email:</b> ${escapeHTML(currentUser.email)}</p>
    <p><b>Total Bookings:</b> ${(books || []).length}</p>
    <p><b>Total Spent:</b> RM ${totalSpent.toFixed(2)}</p>
    <p><b>Total Refund:</b> RM ${totalRefund.toFixed(2)}</p>
    <label>Full Name</label>
    <input id="profName" placeholder="Full Name" value="${escapeHTML(prof?.full_name || "")}">
    <label>Phone</label>
    <input id="profPhone" placeholder="Phone e.g. 012-3456789" value="${escapeHTML(prof?.phone || "")}">
    <button class="main-btn full" onclick="saveProfile()">Save Profile</button>
  `;
  document.getElementById("profileModal").style.display = "flex";
}
async function saveProfile() {
  const { error } = await db.from("profiles").upsert({ id: currentUser.id, full_name: document.getElementById("profName").value, phone: document.getElementById("profPhone").value });
  if (error) return alert(error.message);
  alert("Profile saved!");
  closeModal("profileModal");
}

// ===================================
// PAYMENTS / REFUNDS PAGE
// ===================================
async function showPayments() {
  if (!currentUser) return showAuth();
  const { data } = await db.from("bookings").select("*, attractions(name)").eq("user_id", currentUser.id).order("created_at", { ascending: false });
  document.getElementById("profileContent").innerHTML = `
    <h2>Payments & Refunds 💳</h2>
    ${(data || []).map(b => `
      <div class="booking-item">
        <b>${escapeHTML(b.attractions?.name || "Attraction")}</b>
        <p>Booking JT-${b.id} | ${b.visit_date} | Qty ${b.quantity}</p>
        <p>Paid: RM ${Number(b.total_price).toFixed(2)} via ${escapeHTML(b.payment_method || "Card")} - ${escapeHTML(b.payment_status || "Paid")}</p>
        <p>Refund: RM ${Number(b.refund_amount || 0).toFixed(2)} - ${escapeHTML(b.refund_status || "None")}</p>
        <p>Status: ${escapeHTML(b.status)}</p>
      </div>`).join("") || "<p>No payments yet.</p>"}
  `;
  document.getElementById("profileModal").style.display = "flex";
}

// ===================================
// MODAL
// ===================================
function closeModal(id) { document.getElementById(id).style.display = "none"; }
window.addEventListener("click", function(event) {
  ["authModal", "bookingModal", "profileModal"].forEach(id => {
    const modal = document.getElementById(id);
    if (event.target === modal) modal.style.display = "none";
  });
});

init();
