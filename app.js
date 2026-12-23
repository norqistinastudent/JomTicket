
// ===================================
// JOMTICKET - SUPABASE CONFIGURATION
// ===================================

const SUPABASE_URL = "https://ygblahikithxkcdodipl.supabase.co";
const SUPABASE_KEY = "sb_publishable_QQoaDCbcAmQGAUAZPa-U1g_mU2ltyR5";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

let currentUser = null;
let attractions = [];
let selectedAttraction = null;
let authMode = "login";

// ===================================
// INITIALIZE WEBSITE
// ===================================

async function init() {
  const { data } = await db.auth.getSession();
  currentUser = data.session?.user || null;

  updateAccountArea();
  await loadAttractions();

  if (currentUser) {
    await loadBookings();
  }

  db.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    updateAccountArea();

    if (currentUser) {
      await loadBookings();
    } else {
      document.getElementById("bookingList").innerHTML =
        "<p>Please login to view your bookings.</p>";
    }
  });
}

// ===================================
// LOAD ATTRACTIONS FROM DATABASE
// ===================================

async function loadAttractions() {
  const container = document.getElementById("attractionList");
  container.innerHTML = "<p>Loading attractions...</p>";

  const { data, error } = await db
    .from("attractions")
    .select("*")
    .order("name");

  if (error) {
    container.innerHTML =
      "<p>Unable to load attractions. Please check your database setup.</p>";
    console.error(error);
    return;
  }

  attractions = data || [];
  renderAttractions();
}

// ===================================
// DISPLAY ATTRACTIONS
// ===================================

function renderAttractions() {
  const container = document.getElementById("attractionList");
  const search = document.getElementById("search").value.toLowerCase();
  const state = document.getElementById("stateFilter").value;
  const category = document.getElementById("categoryFilter").value;

  const filtered = attractions.filter(place => {
    const matchSearch =
      place.name.toLowerCase().includes(search) ||
      (place.description || "").toLowerCase().includes(search);

    const matchState = !state || place.state === state;
    const matchCategory = !category || place.category === category;

    return matchSearch && matchState && matchCategory;
  });

  if (!filtered.length) {
    container.innerHTML = "<p>No attractions found.</p>";
    return;
  }

  container.innerHTML = filtered.map(place => `
    <div class="card">
      <img src="${escapeHTML(place.image_url || "")}"
           alt="${escapeHTML(place.name)}"
           onerror="this.src='https://placehold.co/600x400?text=JomTicket'">
      <div class="card-body">
        <h3>${escapeHTML(place.name)}</h3>
        <p>📍 ${escapeHTML(place.state)}</p>
        <p>🏷️ ${escapeHTML(place.category)}</p>
        <p>${escapeHTML(place.description || "")}</p>
        <p class="price">RM ${Number(place.price).toFixed(2)}</p>
        <button onclick="openBooking(${Number(place.id)})">
          Book Ticket
        </button>
      </div>
    </div>
  `).join("");
}

// Escape database text before displaying it as HTML
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// ===================================
// LOGIN / REGISTER
// ===================================

function showAuth() {
  authMode = "login";
  document.getElementById("authTitle").textContent = "Login";
  document.querySelector("#authModal .main-btn").textContent = "Login";
  document.getElementById("authMessage").textContent = "";
  document.querySelector(".switch").textContent =
    "Don't have an account? Register";

  document.getElementById("authModal").style.display = "flex";
}

function toggleAuth() {
  authMode = authMode === "login" ? "register" : "login";

  document.getElementById("authTitle").textContent =
    authMode === "login" ? "Login" : "Create Account";

  document.querySelector("#authModal .main-btn").textContent =
    authMode === "login" ? "Login" : "Register";

  document.querySelector(".switch").textContent =
    authMode === "login"
      ? "Don't have an account? Register"
      : "Already have an account? Login";

  document.getElementById("authMessage").textContent = "";
}

async function authenticate() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const message = document.getElementById("authMessage");

  if (!email || password.length < 6) {
    message.textContent = "Enter a valid email and password (at least 6 characters).";
    return;
  }

  message.textContent = "Please wait...";

  let result;

  if (authMode === "login") {
    result = await db.auth.signInWithPassword({
      email,
      password
    });
  } else {
    result = await db.auth.signUp({
      email,
      password
    });
  }

  if (result.error) {
    message.textContent = result.error.message;
    return;
  }

  if (authMode === "register" && !result.data.session) {
    message.textContent =
      "Registration successful. Please check your email to confirm your account, then login.";
    return;
  }

  currentUser = result.data.user;
  closeModal("authModal");
  updateAccountArea();
  await loadBookings();
}

function updateAccountArea() {
  const area = document.getElementById("accountArea");

  if (currentUser) {
    area.innerHTML = `
      <span class="user-email">${escapeHTML(currentUser.email)}</span>
      <button onclick="logout()">Logout</button>
    `;
  } else {
    area.innerHTML = `
      <button onclick="showAuth()">Login / Register</button>
    `;
  }
}

async function logout() {
  const { error } = await db.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  currentUser = null;
  updateAccountArea();
}

// ===================================
// BOOKING
// ===================================

function openBooking(id) {
  if (!currentUser) {
    alert("Please login before booking a ticket.");
    showAuth();
    return;
  }

  selectedAttraction = attractions.find(
    place => Number(place.id) === Number(id)
  );

  if (!selectedAttraction) return;

  document.getElementById("selectedName").textContent =
    selectedAttraction.name;

  document.getElementById("selectedPrice").textContent =
    "Ticket price: RM " + Number(selectedAttraction.price).toFixed(2);

  const dateInput = document.getElementById("visitDate");
  dateInput.min = new Date().toLocaleDateString("en-CA");

  document.getElementById("quantity").value = 1;
  document.getElementById("bookingMessage").textContent = "";
  document.getElementById("bookingModal").style.display = "flex";
}

async function confirmBooking() {
  if (!currentUser || !selectedAttraction) {
    alert("Please login first.");
    return;
  }

  const visitDate = document.getElementById("visitDate").value;
  const quantity = Number(document.getElementById("quantity").value);
  const message = document.getElementById("bookingMessage");

  const today = new Date().toLocaleDateString("en-CA");

  if (!visitDate || visitDate < today) {
    message.textContent = "Please select a valid visit date.";
    return;
  }

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    message.textContent = "Quantity must be between 1 and 20.";
    return;
  }

  message.textContent = "Saving your booking...";

  const { error } = await db
    .from("bookings")
    .insert({
      user_id: currentUser.id,
      attraction_id: selectedAttraction.id,
      quantity: quantity,
      visit_date: visitDate
    });

  if (error) {
    message.textContent = error.message;
    console.error(error);
    return;
  }

  alert("Booking successfully saved!");
  closeModal("bookingModal");
  await loadBookings();
}

// ===================================
// MY BOOKINGS
// ===================================

async function loadBookings() {
  const container = document.getElementById("bookingList");

  if (!currentUser) {
    container.innerHTML = "<p>Please login to view your bookings.</p>";
    return;
  }

  container.innerHTML = "<p>Loading your bookings...</p>";

  const { data, error } = await db
    .from("bookings")
    .select(`
      id,
      quantity,
      visit_date,
      total_price,
      status,
      created_at,
      attractions (
        name,
        state
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    container.innerHTML = "<p>Unable to load bookings.</p>";
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>You have no bookings yet.</p>";
    return;
  }

  container.innerHTML = data.map(booking => `
    <div class="booking-item">
      <h3>${escapeHTML(booking.attractions?.name || "Attraction")}</h3>
      <p>📍 ${escapeHTML(booking.attractions?.state || "")}</p>
      <p>📅 Visit Date: ${escapeHTML(booking.visit_date)}</p>
      <p>🎟️ Tickets: ${booking.quantity}</p>
      <p>💰 Total: RM ${Number(booking.total_price).toFixed(2)}</p>
      <p>Status: <strong>${escapeHTML(booking.status)}</strong></p>
      <p>Booking ID: JT-${booking.id}</p>
    </div>
  `).join("");
}

// ===================================
// MODAL
// ===================================

function closeModal(id) {
  document.getElementById(id).style.display = "none";
}

window.addEventListener("click", function(event) {
  ["authModal", "bookingModal"].forEach(id => {
    const modal = document.getElementById(id);
    if (event.target === modal) {
      modal.style.display = "none";
    }
  });
});

// START WEBSITE
init();
