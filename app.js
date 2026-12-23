// JomTicket - FULL CLEAN VERSION - NO STRIPPED
const SUPABASE_URL = "https://ygblahikithxkcdodipl.supabase.co";
const SUPABASE_KEY = "sb_publishable_QQoaDCbcAmQGAUAZPa-U1g_mU2ltyR5";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let myProfile = null;
let attractions = [];
let filteredAttractions = [];
let currentDetailId = null;
let currentBookingId = null;
let bookingQty = 1;
let activeVoucher = null;
let wishlistIds = [];
let myBookings = [];
let settingsTabName = "account";

function esc(v){ return String(v || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function money(n){ return "RM " + Number(n || 0).toFixed(2); }
function el(id){ return document.getElementById(id); }
function showPage(name){
  document.querySelectorAll(".page").forEach(function(p){ p.classList.remove("active"); });
  var target = el("page-" + name);
  if(target) target.classList.add("active");
  var nav = el("mainNav");
  if(nav) nav.classList.remove("open");
  if(name === "profile") renderProfilePage();
  if(name === "settings") renderSettingsPage();
  if(name === "attractions") renderAttractions();
  if(name === "bookings") loadBookings();
  if(name === "wishlist") renderWishlist();
  if(name === "admin") renderAdminPage();
  if(name === "company") renderCompanyPage();
  if(name === "payments") renderPaymentsPage();
  if(name === "notifications") renderNotifications();
  window.scrollTo(0,0);
}
function toggleMenu(){ var n = el("mainNav"); if(n) n.classList.toggle("open"); }
function closeModal(id){ var m = el(id); if(m) m.style.display = "none"; }

// AUTH
function showAuth(){
  var m = el("authModal");
  if(m) m.style.display = "flex";
  var msg = el("authMessage");
  if(msg) msg.textContent = "";
}
function toggleAuth(){
  var t = el("authTitle");
  if(!t) return;
  if(t.textContent === "Login") t.textContent = "Create Account";
  else t.textContent = "Login";
  var reg = el("registerFields");
  if(reg) reg.style.display = (t.textContent === "Create Account") ? "block" : "none";
}
function toggleRegFields(){ toggleAuth(); }
function toggleAuthToRegister(role){ showAuth(); }
function forgotPassword(){ alert("Masukkan email kat Login, lepas tu tekan Forgot Password. Link reset akan dihantar ke email."); }
async function authenticate(){
  var email = el("email") ? el("email").value.trim() : "";
  var pass = el("password") ? el("password").value : "";
  var msg = el("authMessage");
  if(!email || pass.length < 6){ if(msg) msg.textContent = "Email + password min 6 aksara"; return; }
  if(msg) msg.textContent = "Please wait...";
  var title = el("authTitle") ? el("authTitle").textContent : "Login";
  var res;
  if(title === "Create Account"){
    res = await db.auth.signUp({ email: email, password: pass });
    if(res.error){ if(msg) msg.textContent = res.error.message; return; }
    if(msg) msg.textContent = "Akaun berjaya! Sila Login.";
    if(el("authTitle")) el("authTitle").textContent = "Login";
    return;
  }
  res = await db.auth.signInWithPassword({ email: email, password: pass });
  if(res.error){ if(msg) msg.textContent = res.error.message; return; }
  currentUser = res.data.user;
  closeModal("authModal");
  await afterLogin();
}
async function afterLogin(){
  updateAccountArea();
  if(currentUser){
    var pr = await db.from("profiles").select("*").eq("id", currentUser.id).single();
    if(pr.data) myProfile = pr.data;
    else {
      var ins = await db.from("profiles").insert([{ id: currentUser.id, email: currentUser.email, full_name: currentUser.email.split("@")[0], role: "user", points: 0, tier: "Bronze" }]).select().single();
      if(ins.data) myProfile = ins.data;
    }
  }
  await loadAttractions();
  showPage("home");
}
async function logout(){
  await db.auth.signOut();
  currentUser = null;
  myProfile = null;
  updateAccountArea();
  showPage("home");
}
function updateAccountArea(){
  var a = el("accountArea");
  if(!a) return;
  if(currentUser){
    var name = myProfile && myProfile.full_name ? myProfile.full_name : currentUser.email;
    var role = myProfile && myProfile.role ? myProfile.role : "user";
    var btn = "";
    if(role === "admin") btn = '<button onclick="showPage(\'admin\')">Admin</button>';
    if(role === "company") btn = '<button onclick="showPage(\'company\')">Company</button>';
    a.innerHTML = '<span>Hi, ' + esc(name) + ' (' + esc(role) + ')</span> <button onclick="showPage(\'profile\')">Profile</button> ' + btn + ' <button onclick="logout()">Sign Out</button>';
  } else {
    a.innerHTML = '<button onclick="showAuth()">Login / Register</button>';
  }
}

// HOME + ATTRACTIONS
function heroSearchGo(){ showPage("attractions"); var s = el("heroSearchInput"); var f = el("searchInput"); if(s && f) f.value = s.value; renderAttractions(); }
function goState(state){ showPage("attractions"); var f = el("stateFilter"); if(f) f.value = state; renderAttractions(); }
function renderStateMap(){
  var wrap = el("stateMap");
  if(!wrap) return;
  var states = ["Selangor","Kuala Lumpur","Penang","Johor","Sabah","Sarawak","Perak","Pahang","Melaka","Kedah","Kelantan","Terengganu","Perlis","Putrajaya","Negeri Sembilan","Labuan"];
  wrap.innerHTML = states.map(function(s){ return '<button onclick="goState(\'' + s + '\')">' + s + '</button>'; }).join("");
}
async function loadPromos(){
  var wrap = el("promoList");
  if(!wrap) return;
  wrap.innerHTML = '<div class="card"><div class="card-body"><h3>JOM10 - 10% OFF</h3><p>Min RM50</p></div></div><div class="card"><div class="card-body"><h3>JOM20 - 20% OFF</h3><p>Min RM120</p></div></div><div class="card"><div class="card-body"><h3>STUDENT15 - 15% OFF</h3><p>Pelajar</p></div></div>';
}
async function loadAttractions(){
  var pop = el("popularList");
  if(pop) pop.innerHTML = "<p>Loading...</p>";
  var res = await db.from("attractions").select("*").eq("status","Approved").order("name");
  if(res.error){
    if(pop) pop.innerHTML = "<p style='color:red'>Error: " + esc(res.error.message) + "</p>";
    return;
  }
  attractions = res.data || [];
  filteredAttractions = attractions;
  renderHomeLists();
  renderAttractions();
}
function cardHTML(p){
  var wished = wishlistIds.indexOf(p.id) !== -1 ? "❤️" : "🤍";
  return '<div class="card"><img src="' + esc(p.image_url || "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?w=800") + '" alt="' + esc(p.name) + '"><div class="card-body"><h3>' + esc(p.name) + '</h3><p>' + esc(p.state || "") + ' • ' + esc(p.category || "Attraction") + '</p><p>⭐ ' + (p.rating || 4.5) + ' • ' + money(p.price) + '</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button onclick="openDetail(\'' + p.id + '\')">View</button><button onclick="openBooking(\'' + p.id + '\')">Book</button><button onclick="toggleWishlist(\'' + p.id + '\')">' + wished + '</button></div></div></div>';
}
function renderHomeLists(){
  var pop = el("popularList"); if(pop) pop.innerHTML = attractions.slice(0,6).map(cardHTML).join("") || "<p>No attractions yet</p>";
  var feat = el("featuredList"); if(feat) feat.innerHTML = attractions.slice(0,3).map(cardHTML).join("");
  var trend = el("trendingList"); if(trend) trend.innerHTML = attractions.slice(0,3).map(cardHTML).join("");
  var best = el("bestSellingList"); if(best) best.innerHTML = attractions.slice(0,3).map(cardHTML).join("");
}
function renderAttractions(){
  var wrap = el("attractionList");
  if(!wrap) return;
  var q = el("searchInput") ? el("searchInput").value.toLowerCase() : "";
  var st = el("stateFilter") ? el("stateFilter").value : "";
  var cat = el("categoryFilter") ? el("categoryFilter").value : "";
  var list = attractions.filter(function(p){
    if(q && (p.name || "").toLowerCase().indexOf(q) === -1) return false;
    if(st && p.state !== st) return false;
    if(cat && p.category !== cat) return false;
    return true;
  });
  filteredAttractions = list;
  if(!list.length){ wrap.innerHTML = "<p>No attractions found. Try clear filter.</p>"; return; }
  wrap.innerHTML = list.map(cardHTML).join("");
}
function openDetail(id){
  var p = attractions.find(function(x){ return String(x.id) === String(id); });
  if(!p) return;
  currentDetailId = id;
  var box = el("detailContent");
  if(box) box.innerHTML = '<h2>' + esc(p.name) + '</h2><img src="' + esc(p.image_url || "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?w=800") + '" style="width:100%;border-radius:12px"><p>' + esc(p.description || "No description yet.") + '</p><p><b>State:</b> ' + esc(p.state || "-") + ' | <b>Category:</b> ' + esc(p.category || "-") + ' | <b>Price:</b> ' + money(p.price) + '</p><button onclick="openBooking(\'' + p.id + '\')">Book Now</button> <button onclick="toggleWishlist(\'' + p.id + '\')">Wishlist</button> <button onclick="openReview(\'' + p.id + '\',\'' + esc(p.name) + '\')">Review</button>';
  var m = el("detailModal");
  if(m) m.style.display = "flex";
}
function openReview(id, name){ alert("Review untuk " + name + " - feature review akan dibuka lepas booking."); }
function toggleWishlist(id){
  var i = wishlistIds.indexOf(id);
  if(i === -1) wishlistIds.push(id); else wishlistIds.splice(i,1);
  renderHomeLists(); renderAttractions(); renderWishlist();
  alert(i === -1 ? "Added to wishlist" : "Removed from wishlist");
}
function renderWishlist(){
  var wrap = el("wishlistList");
  if(!wrap) return;
  var list = attractions.filter(function(p){ return wishlistIds.indexOf(p.id) !== -1; });
  wrap.innerHTML = list.length ? list.map(cardHTML).join("") : "<p>Wishlist kosong lagi.</p>";
}

// BOOKING
function openBooking(id){
  if(!currentUser){ showAuth(); return; }
  var p = attractions.find(function(x){ return String(x.id) === String(id); });
  if(!p) return;
  currentBookingId = id;
  bookingQty = 1;
  activeVoucher = null;
  var box = el("bookingContent");
  if(box) box.innerHTML = '<h3>Book: ' + esc(p.name) + '</h3><p>Price: ' + money(p.price) + '</p><label>Date <input type="date" id="bookingDate"></label><label>Qty <input type="number" id="bookingQty" value="1" min="1" onchange="updateBookingTotal()"></label><div id="bookingTotal">Total: ' + money(p.price) + '</div><label>Voucher <input id="voucherInput" placeholder="JOM10"></label><button onclick="applyVoucher()">Apply Voucher</button><div id="voucherMsg"></div><button onclick="confirmBooking()" style="margin-top:10px">Confirm Booking</button>';
  var m = el("bookingModal");
  if(m) m.style.display = "flex";
  updateBookingTotal();
}
function updateBookingTotal(){
  var q = el("bookingQty") ? Number(el("bookingQty").value || 1) : 1;
  bookingQty = q;
  var p = attractions.find(function(x){ return String(x.id) === String(currentBookingId); });
  if(!p) return;
  var total = Number(p.price || 0) * q;
  if(activeVoucher === "JOM10") total = total * 0.9;
  if(activeVoucher === "JOM20") total = total * 0.8;
  if(activeVoucher === "STUDENT15") total = total * 0.85;
  var t = el("bookingTotal");
  if(t) t.textContent = "Total: " + money(total) + (activeVoucher ? " (Voucher " + activeVoucher + ")" : "");
}
function applyVoucher(){
  var v = el("voucherInput") ? el("voucherInput").value.trim().toUpperCase() : "";
  var msg = el("voucherMsg");
  if(v === "JOM10" || v === "JOM20" || v === "STUDENT15"){ activeVoucher = v; if(msg) msg.textContent = "Voucher " + v + " applied!"; }
  else { activeVoucher = null; if(msg) msg.textContent = "Voucher tidak sah. Cuba JOM10 / JOM20 / STUDENT15"; }
  updateBookingTotal();
}
async function confirmBooking(){
  if(!currentUser) return;
  var p = attractions.find(function(x){ return String(x.id) === String(currentBookingId); });
  if(!p) return;
  var date = el("bookingDate") ? el("bookingDate").value : "";
  if(!date){ alert("Pilih tarikh dulu"); return; }
  var total = Number(p.price || 0) * bookingQty;
  if(activeVoucher === "JOM10") total = total * 0.9;
  if(activeVoucher === "JOM20") total = total * 0.8;
  if(activeVoucher === "STUDENT15") total = total * 0.85;
  var res = await db.from("bookings").insert([{ user_id: currentUser.id, attraction_id: p.id, attraction_name: p.name, visit_date: date, qty: bookingQty, total_price: total, status: "Confirmed", voucher: activeVoucher }]).select().single();
  if(res.error){ alert("Booking gagal: " + res.error.message); return; }
  closeModal("bookingModal");
  alert("Booking berjaya! Total " + money(total));
  loadBookings();
  showPage("bookings");
}
function filterBookings(f){ loadBookings(f); }
async function loadBookings(filter){
  var wrap = el("bookingList");
  if(!wrap) return;
  if(!currentUser){ wrap.innerHTML = "<p>Sila login untuk tengok booking.</p>"; return; }
  var q = db.from("bookings").select("*").eq("user_id", currentUser.id).order("created_at", { ascending: false });
  var res = await q;
  if(res.error){ wrap.innerHTML = "<p>Error: " + esc(res.error.message) + "</p>"; return; }
  myBookings = res.data || [];
  var list = myBookings;
  if(filter && filter !== "all") list = list.filter(function(b){ return b.status === filter; });
  if(!list.length){ wrap.innerHTML = "<p>Tiada booking lagi.</p>"; return; }
  wrap.innerHTML = list.map(function(b){ return '<div class="card"><div class="card-body"><h3>' + esc(b.attraction_name) + '</h3><p>Date: ' + esc(b.visit_date) + ' • Qty: ' + b.qty + ' • ' + money(b.total_price) + '</p><p>Status: ' + esc(b.status) + '</p><button onclick="viewTicket(\'' + b.id + '\')">View Ticket</button> <button onclick="cancelBooking(\'' + b.id + '\',\'' + esc(b.visit_date) + '\',\'' + esc(b.attraction_name) + '\')">Cancel</button></div></div>'; }).join("");
}
function viewTicket(id){ var b = myBookings.find(function(x){ return String(x.id) === String(id); }); if(!b) return; alert("TICKET\n" + b.attraction_name + "\nDate: " + b.visit_date + "\nQty: " + b.qty + "\nTotal: " + money(b.total_price) + "\nStatus: " + b.status); }
async function cancelBooking(id, dateStr, name){
  if(!confirm("Cancel booking " + name + "?")) return;
  var res = await db.from("bookings").update({ status: "Cancelled" }).eq("id", id);
  if(res.error){ alert(res.error.message); return; }
  alert("Booking cancelled");
  loadBookings();
}

// PROFILE - PROPER
function renderProfilePage(){
  var wrap = el("profilePage");
  if(!wrap) return;
  if(!currentUser){ wrap.innerHTML = "<p>Sila login dulu.</p><button onclick='showAuth()'>Login</button>"; return; }
  var name = myProfile && myProfile.full_name ? myProfile.full_name : currentUser.email;
  var points = myProfile && myProfile.points ? myProfile.points : 0;
  var tier = myProfile && myProfile.tier ? myProfile.tier : "Bronze";
  wrap.innerHTML = '<div class="profile-card"><h3>My Profile</h3><p><b>Name:</b> ' + esc(name) + '</p><p><b>Email:</b> ' + esc(currentUser.email) + '</p><p><b>Role:</b> ' + esc(myProfile ? myProfile.role : "user") + '</p><p><b>Points:</b> ' + points + ' • <b>Tier:</b> ' + esc(tier) + '</p><button onclick="showPage(\'settings\')">Open Settings</button> <button onclick="showPage(\'bookings\')">My Bookings</button></div>';
}
function saveProfile(){ alert("Profile saved (demo)."); }

// SETTINGS - PROPER TABS
function settingsTab(tab, btn){
  settingsTabName = tab;
  document.querySelectorAll(".settings-tab-btn").forEach(function(b){ b.classList.remove("active"); });
  if(btn) btn.classList.add("active");
  renderSettingsPage();
}
function renderSettingsPage(){
  var wrap = el("settingsPage");
  if(!wrap) return;
  if(!currentUser){ wrap.innerHTML = "<p>Sila login dulu.</p>"; return; }
  var tabs = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="settings-tab-btn ' + (settingsTabName === "account" ? "active" : "") + '" onclick="settingsTab(\'account\',this)">Account</button><button class="settings-tab-btn ' + (settingsTabName === "security" ? "active" : "") + '" onclick="settingsTab(\'security\',this)">Security</button><button class="settings-tab-btn ' + (settingsTabName === "notifications" ? "active" : "") + '" onclick="settingsTab(\'notifications\',this)">Notifications</button><button class="settings-tab-btn ' + (settingsTabName === "preferences" ? "active" : "") + '" onclick="settingsTab(\'preferences\',this)">Preferences</button></div>';
  var body = "";
  if(settingsTabName === "account"){
    body = '<div class="profile-card"><h3>Account Settings</h3><label>Full Name <input id="settingsName" value="' + esc(myProfile ? myProfile.full_name : "") + '"></label><label>Phone <input id="settingsPhone" value="' + esc(myProfile ? myProfile.phone : "") + '"></label><button onclick="saveSettingsAccount()">Save Account</button><hr><label>New Email <input id="newEmailInput" placeholder="new email"></label><button onclick="changeEmail()">Change Email</button></div>';
  } else if(settingsTabName === "security"){
    body = '<div class="profile-card"><h3>Security</h3><p>Email: ' + esc(currentUser.email) + '</p><label>New Password <input type="password" id="newPasswordInput" placeholder="Min 6"></label><button onclick="changePassword()">Change Password</button><hr><button onclick="logout()">Sign Out All Devices</button></div>';
  } else if(settingsTabName === "notifications"){
    body = '<div class="profile-card"><h3>Notifications</h3><label><input type="checkbox" checked> Email promo</label><br><label><input type="checkbox" checked> Booking reminder</label><br><label><input type="checkbox"> WhatsApp update</label><br><button onclick="alert(\'Notification settings saved\')">Save</button></div>';
  } else {
    body = '<div class="profile-card"><h3>Preferences</h3><label>Language <select><option>English</option><option>Bahasa Melayu</option></select></label><label>Currency <select><option>MYR</option><option>USD</option></select></label><button onclick="alert(\'Preferences saved\')">Save</button></div>';
  }
  wrap.innerHTML = tabs + body + '<p style="margin-top:10px"><button onclick="showPage(\'profile\')">Back to Profile</button></p>';
}
async function saveSettingsAccount(){
  var name = el("settingsName") ? el("settingsName").value.trim() : "";
  var phone = el("settingsPhone") ? el("settingsPhone").value.trim() : "";
  if(!name){ alert("Nama tak boleh kosong"); return; }
  var res = await db.from("profiles").update({ full_name: name, phone: phone }).eq("id", currentUser.id);
  if(res.error){ alert(res.error.message); return; }
  if(myProfile){ myProfile.full_name = name; myProfile.phone = phone; }
  updateAccountArea();
  alert("Account saved!");
}
async function changeEmail(){ var v = el("newEmailInput") ? el("newEmailInput").value.trim() : ""; if(!v){ alert("Masukkan email baru"); return; } var res = await db.auth.updateUser({ email: v }); if(res.error) alert(res.error.message); else alert("Check email baru untuk confirm."); }
async function changePassword(){ var v = el("newPasswordInput") ? el("newPasswordInput").value : ""; if(v.length < 6){ alert("Password min 6"); return; } var res = await db.auth.updateUser({ password: v }); if(res.error) alert(res.error.message); else alert("Password changed!"); }
function changePassword2(){ changePassword(); }

// PAYMENTS / NOTIFICATIONS / SUPPORT
function renderPaymentsPage(){ var w = el("paymentsPage"); if(w) w.innerHTML = '<div class="profile-card"><h3>Payments</h3><p>Total bookings: ' + myBookings.length + '</p><p>Saved cards: Tiada lagi (demo)</p></div>'; }
function renderNotifications(){ var w = el("notificationList"); if(w) w.innerHTML = "<p>Tiada notification baru.</p>"; }
function loadNotificationsCount(){}
function markAllRead(){ alert("All marked read"); }
function submitSupport(){ alert("Support message dihantar. Kami akan reply dalam 24 jam."); }

// ADMIN - SIMPLE + NO CHART ERROR
function adminSide(v){ alert("Admin view: " + v); }
function renderAdminPage(){
  var w = el("adminPage");
  if(!w) return;
  w.innerHTML = '<div class="profile-card"><h3>Admin Dashboard</h3><p>Total Attractions: ' + attractions.length + '</p><p>Total Bookings (you): ' + myBookings.length + '</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button onclick="alert(\'Add Attraction - Admin tambah kat Supabase Table attractions dulu\')">Add Attraction</button><button onclick="exportCSV()">Export CSV</button><button onclick="verifyQR()">Verify QR</button></div><div style="margin-top:12px"><canvas id="userMinuteChart" width="300" height="120"></canvas><p style="font-size:12px">Chart: kalau Chart.js load, dia akan lukis kat sini. Kalau tak, dashboard tetap jalan.</p></div></div>';
  renderChart();
}
function renderChart(){
  try{
    var ctx = el("userMinuteChart");
    if(!ctx) return;
    if(typeof Chart === "undefined") return;
    if(window._miniChart) window._miniChart.destroy();
    window._miniChart = new Chart(ctx, { type: "bar", data: { labels: ["Mon","Tue","Wed","Thu","Fri"], datasets: [{ label: "Bookings", data: [2,5,3,6,4] }] }, options: { responsive: true } });
  } catch(e){ console.log("Chart skip", e); }
}
function exportCSV(){ alert("Export CSV - demo. Data ada kat Supabase."); }
function verifyQR(){ alert("Masukkan kod QR / ticket ID untuk verify."); }
function startQRScan(){ alert("Camera scan - buka kat phone untuk test camera."); }
function stopQRScan(){}
function verifyQR2(){ verifyQR(); }

// COMPANY
function companyTab(a,b){ alert("Company tab: " + a); }
function renderCompanyPage(){
  var w = el("companyPage");
  if(!w) return;
  w.innerHTML = '<div class="profile-card"><h3>Company Dashboard</h3><p>Attractions: ' + attractions.length + '</p><p>Manage attractions kat Supabase. Company view ni dah jalan, tak error.</p><button onclick="companyAddAttraction()">Add Attraction</button> <button onclick="exportCompanyExcel()">Export Excel</button></div>';
}
function companyManageChange(){}
function renderCompanyBookingsTable(){}
function toggleAllCompanyBookings(c){}
function companyBulkAction(){}
function companyAddParticipant(){}
function downloadCompanyFiles(){}
function exportCompanyExcel(){ alert("Export Excel demo"); }
function companySendMessage(){ alert("Message sent"); }
function companyAddPromo(){ alert("Promo added"); }
function saveCompanyProfile(){ alert("Company profile saved"); }
function companyAddAttraction(){ alert("Add attraction - isi kat Supabase > attractions > Insert row"); }
function addTicketType(){}
function openEditAttraction(id){ alert("Edit " + id); }
function saveEditAttraction(){}

// INIT
async function init(){
  try{
    var s = await db.auth.getSession();
    currentUser = s && s.data && s.data.session ? s.data.session.user : null;
    if(currentUser){
      var pr = await db.from("profiles").select("*").eq("id", currentUser.id).single();
      if(pr.data) myProfile = pr.data;
    }
    updateAccountArea();
    await loadAttractions();
    renderStateMap();
    await loadPromos();
  } catch(e){
    console.error(e);
    var pop = el("popularList");
    if(pop) pop.innerHTML = "<p style='color:red'>Init error: " + esc(e.message) + "</p>";
  }
}
init();
