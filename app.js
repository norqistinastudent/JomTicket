const SUPABASE_URL = "https://ygblahikithxkcdodipl.supabase.co";
const SUPABASE_KEY = "sb_publishable_QQoaDCbcAmQGAUAZPa-U1g_mU2ltyR5";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let currentUser=null, attractions=[], selectedAttraction=null, authMode="login";
let appliedVoucher=null, myProfile=null;

function showPage(name){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+name)?.classList.add('active');
  if((name==='bookings'||name==='payments'||name==='profile'||name==='admin'||name==='company') && !currentUser) return showAuth();
  if(name==='profile') renderProfilePage();
  if(name==='payments') renderPaymentsPage();
  if(name==='bookings') loadBookings();
  if(name==='admin') renderAdminPage();
  if(name==='company') renderCompanyPage();
  window.scrollTo({top:0,behavior:'smooth'});
}
async function init(){
  const {data}=await db.auth.getSession();
  currentUser=data.session?.user||null;
  updateAccountArea();
  await loadMyProfile();
  await loadAttractions();
  db.auth.onAuthStateChange(async(_e,session)=>{ currentUser=session?.user||null; updateAccountArea(); await loadMyProfile(); if(currentUser) await loadBookings(); });
}
async function loadMyProfile(){
  if(!currentUser){ document.getElementById("navAdmin").style.display='none'; document.getElementById("navCompany").style.display='none'; return null; }
  const {data}=await db.from("profiles").select("*").eq("id",currentUser.id).single();
  myProfile=data;
  document.getElementById("navAdmin").style.display=(data?.role==='admin')?'inline-block':'none';
  document.getElementById("navCompany").style.display=(data?.role==='company')?'inline-block':'none';
  return data;
}
async function loadAttractions(){
  const {data,error}=await db.from("attractions").select("*").order("name");
  if(error){document.getElementById("attractionList").innerHTML="<p>Unable to load.</p>";return;}
  attractions=data||[]; renderAttractions();
  document.getElementById("popularList").innerHTML=attractions.slice(0,6).map(cardHTML).join("");
}
function cardHTML(p){
  return `<div class="card"><img src="${escapeHTML(p.image_url||"")}" onerror="this.src='https://placehold.co/600x400?text=JomTicket'"><div class="card-body"><h3>${escapeHTML(p.name)}</h3><p>🏷️ ${escapeHTML(p.category)}</p><p><b>State:</b> ${escapeHTML(p.state||"-")}</p><p><b>Location:</b> ${escapeHTML(p.location||"-")}</p><p style="font-size:13px;color:#777">${escapeHTML(p.address||"")}</p><p>${escapeHTML(p.description||"")}</p><p class="price">RM ${Number(p.price).toFixed(2)}</p><a href="https://www.google.com/maps/search/${encodeURIComponent(p.name+' '+(p.location||"")+' '+(p.state||""))}" target="_blank" style="display:block;text-align:center;margin:8px 0;color:#7c3aed;font-weight:bold">📍 View Location on Map</a><button onclick="openBooking(${Number(p.id)})">Book Ticket</button></div></div>`;
}
function renderAttractions(){
  const c=document.getElementById("attractionList");
  const s=document.getElementById("search").value.toLowerCase();
  const st=document.getElementById("stateFilter").value;
  const cat=document.getElementById("categoryFilter").value;
  const f=attractions.filter(p=>{const m=p.name.toLowerCase().includes(s)||(p.description||"").toLowerCase().includes(s)||(p.location||"").toLowerCase().includes(s); return m&&(!st||p.state===st)&&(!cat||p.category===cat);});
  if(!f.length){c.innerHTML="<p>No attractions found.</p>";return;}
  c.innerHTML=`<p style="margin-bottom:15px"><b>${f.length} places found</b></p>`+f.map(cardHTML).join("");
}
function escapeHTML(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function statusBadge(status){ return status==='Cancelled' ? `<span class="status-cancelled">❌ Cancelled</span>` : `<span class="status-success">✅ Successful</span>`; }
function showAuth(){authMode="login";document.getElementById("authTitle").textContent="Login";document.querySelector("#authModal .main-btn").textContent="Login";document.getElementById("authMessage").textContent="";document.querySelector(".switch").textContent="Don't have an account? Register";document.getElementById("authModal").style.display="flex";}
function toggleAuth(){authMode=authMode==="login"?"register":"login";document.getElementById("authTitle").textContent=authMode==="login"?"Login":"Create Account";document.querySelector("#authModal .main-btn").textContent=authMode==="login"?"Login":"Register";document.querySelector(".switch").textContent=authMode==="login"?"Don't have an account? Register":"Already have an account? Login";}
async function authenticate(){
  const email=document.getElementById("email").value.trim(); const password=document.getElementById("password").value; const msg=document.getElementById("authMessage");
  if(!email||password.length<6){msg.textContent="Enter valid email & password (min 6).";return;}
  msg.textContent="Please wait...";
  let r=authMode==="login"?await db.auth.signInWithPassword({email,password}):await db.auth.signUp({email,password});
  if(r.error){msg.textContent=r.error.message;return;}
  if(authMode==="register"&&!r.data.session){msg.textContent="Registered! Please login.";return;}
  currentUser=r.data.user; closeModal("authModal"); updateAccountArea(); await loadMyProfile(); showPage('home'); await loadBookings();
}
function updateAccountArea(){
  const a=document.getElementById("accountArea");
  if(currentUser){ a.innerHTML=`<span class="user-email">${escapeHTML(currentUser.email)}</span><button class="profile-btn" onclick="showPage('profile')">👤</button><button onclick="logout()" style="background:#fff;color:#ef4444;border:2px solid #fecaca;box-shadow:none">Sign Out</button>`; }
  else a.innerHTML=`<button class="btn-small" onclick="showAuth()">Login / Register</button>`;
}
async function logout(){ if(!confirm("Sign out?")) return; await db.auth.signOut(); currentUser=null; appliedVoucher=null; myProfile=null; updateAccountArea(); await loadMyProfile(); showPage('home'); }
function openBooking(id){
  if(!currentUser){alert("Please login before booking.");showAuth();return;}
  selectedAttraction=attractions.find(p=>Number(p.id)===Number(id)); if(!selectedAttraction) return;
  document.getElementById("selectedName").textContent=selectedAttraction.name;
  document.getElementById("selectedPrice").textContent="Ticket price: RM "+Number(selectedAttraction.price).toFixed(2);
  document.getElementById("selectedLocation").textContent="📍 "+(selectedAttraction.location||"")+", "+(selectedAttraction.state||"")+" - "+(selectedAttraction.address||"");
  document.getElementById("visitDate").min=new Date().toLocaleDateString("en-CA");
  document.getElementById("quantity").value=1; document.getElementById("bookingMessage").textContent="";
  appliedVoucher=null; document.getElementById("voucherCode").value=""; document.getElementById("voucherMsg").textContent="";
  updatePayTotal(); document.getElementById("bookingModal").style.display="flex";
  document.getElementById("quantity").oninput=updatePayTotal; document.getElementById("payMethod").onchange=updatePayTotal;
}
async function applyVoucher(){
  const code=document.getElementById("voucherCode").value.trim().toUpperCase(); const msg=document.getElementById("voucherMsg");
  if(!code){msg.textContent="Masukkan kod voucher.";appliedVoucher=null;}
  else{
    const {data}=await db.from("vouchers").select("*").eq("code",code).eq("active",true).single();
    if(data){appliedVoucher={code:data.code,percent:data.percent};msg.textContent="✅ Voucher "+data.code+" applied - "+data.percent+"% OFF!";}
    else{appliedVoucher=null;msg.textContent="❌ Kod tidak sah. Cuba JOM10 / JOM20 / STUDENT15";}
  }
  updatePayTotal();
}
function updatePayTotal(){
  if(!selectedAttraction) return 0;
  const qty=Number(document.getElementById("quantity").value||1); const method=document.getElementById("payMethod")?.value||"Card";
  const price=Number(selectedAttraction.price); const subtotal=price*qty; const discount=appliedVoucher?subtotal*appliedVoucher.percent/100:0; const service=0; const total=subtotal-discount+service;
  document.getElementById("priceSubtotal").textContent=`Ticket (${qty} x RM ${price.toFixed(2)}) : RM ${subtotal.toFixed(2)}`;
  document.getElementById("priceDiscount").textContent=appliedVoucher?`Voucher ${appliedVoucher.code} (-${appliedVoucher.percent}%) : - RM ${discount.toFixed(2)}`:`Voucher : - RM 0.00`;
  document.getElementById("priceService").textContent=`Service Fee : RM ${service.toFixed(2)}`;
  document.getElementById("payTotal").textContent=`Total to Pay (${method}) : RM ${total.toFixed(2)}`;
  return total;
}
// AUTO SEND WHATSAPP + EMAIL
async function sendNotif(bookingId){
  try{ await db.functions.invoke('send-booking', { body: { booking_id: bookingId } }); return true; }
  catch(e){ console.log("Notif gagal, booking tetap Successful:", e); return false; }
}
async function resendNotif(bookingId){
  const ok = await sendNotif(bookingId);
  alert(ok ? "✅ Dah hantar semula ke Email & WhatsApp!" : "Gagal hantar - check Edge Function Secrets.");
}
async function confirmBooking(){
  if(!currentUser||!selectedAttraction) return alert("Please login first.");
  const visitDate=document.getElementById("visitDate").value; const quantity=Number(document.getElementById("quantity").value); const payMethod=document.getElementById("payMethod")?.value||"Card"; const msg=document.getElementById("bookingMessage"); const today=new Date().toLocaleDateString("en-CA");
  if(!visitDate||visitDate<today){msg.textContent="Please select valid date.";return;}
  if(!Number.isInteger(quantity)||quantity<1||quantity>20){msg.textContent="Quantity 1-20.";return;}
  msg.textContent="Processing payment (simulasi)...";
  const total=updatePayTotal(); const voucherCode=appliedVoucher?appliedVoucher.code:null;
  const {data:booking,[STRIPPED] db.from("bookings").insert({user_id:currentUser.id,attraction_id:selectedAttraction.id,quantity,visit_date:visitDate,payment_method:payMethod,payment_status:'Paid',status:'Successful',voucher_code:voucherCode}).select().single();
  if(error){msg.textContent=error.message;return;}
  await db.from("bookings").update({total_price:total,status:'Successful',payment_status:'Paid'}).eq("id",booking.id);
  await db.from("payments").insert({booking_id:booking.id,user_id:currentUser.id,amount:total,method:payMethod,status:'Paid'});
  // AUTO SEND
  const notifOk = await sendNotif(booking.id);
  alert("Payment Successful! 🎉\nStatus: Successful\nVoucher: "+(voucherCode||"None")+"\nTotal Paid: RM "+total.toFixed(2)+(notifOk ? "\n\n✅ Resit dah dihantar ke Email & WhatsApp anda!" : "\n\n⚠️ Resit Email/WhatsApp belum set - booking tetap Successful."));
  appliedVoucher=null; closeModal("bookingModal"); await loadBookings(); showPage('bookings');
}
async function loadBookings(){
  const c=document.getElementById("bookingList"); if(!currentUser){c.innerHTML="<p>Please login.</p>";return;}
  c.innerHTML="<p>Loading...</p>";
  const {data,error}=await db.from("bookings").select(`id,quantity,visit_date,total_price,status,payment_method,payment_status,refund_status,refund_amount,voucher_code,notif_email_sent,notif_whatsapp_sent,attractions(name,state,location,address)`).order("created_at",{ascending:false});
  if(error){c.innerHTML="<p>Unable to load.</p>";return;}
  if(!data?.length){c.innerHTML="<p>No bookings yet.</p>";return;}
  c.innerHTML=data.map(b=>`<div class="booking-item"><h3>${escapeHTML(b.attractions?.name||"")}</h3><p><b>State:</b> ${escapeHTML(b.attractions?.state||"")} | <b>Location:</b> ${escapeHTML(b.attractions?.location||"")}</p><p>📅 ${b.visit_date} | 🎟️ ${b.quantity} | Voucher: ${escapeHTML(b.voucher_code||"None")}</p><p>💰 RM ${Number(b.total_price).toFixed(2)} via ${escapeHTML(b.payment_method||"Card")} - ${escapeHTML(b.payment_status||"Paid")}</p><p>Status: ${statusBadge(b.status)}</p><p style="font-size:13px">📧 Email: ${b.notif_email_sent ? "✅ Sent" : "⏳ Belum"} | 💬 WhatsApp: ${b.notif_whatsapp_sent ? "✅ Sent" : "⏳ Belum"}</p>${b.status==='Cancelled'?`<p style="color:green"><b>Refund: RM ${Number(b.refund_amount||0).toFixed(2)}</b></p>`:`<button onclick="cancelBooking(${b.id},'${b.visit_date}',${b.total_price})" style="background:#ef4444;margin-top:8px">Cancel Ticket & Request Refund</button>`}<p>Booking ID: JT-${b.id}</p><button onclick="resendNotif(${b.id})" style="background:#25D366;margin-top:8px">📲 Resend WhatsApp & Email</button></div>`).join("");
}
async function cancelBooking(id,visitDate,total){
  if(!confirm("Cancel? >3 hari = 100% refund, <3 hari = 50%")) return;
  const days=(new Date(visitDate)-new Date())/(1000*60*60*24); const refund=days>3?Number(total):Number(total)*0.5;
  const {error}=await db.from("bookings").update({status:'Cancelled',refund_status:'Refunded',refund_amount:refund}).eq("id",id).eq("user_id",currentUser.id);
  if(error) return alert(error.message);
  alert("Cancelled. Refund RM "+refund.toFixed(2)); await loadBookings(); renderPaymentsPage();
}
async function renderProfilePage(){
  const c=document.getElementById("profilePage"); if(!currentUser){c.innerHTML="<p>Please login.</p><button onclick='showAuth()'>Login</button>";return;}
  const {data:prof}=await db.from("profiles").select("*").eq("id",currentUser.id).single();
  const {data:books}=await db.from("bookings").select("*").eq("user_id",currentUser.id);
  const spent=(books||[]).filter(b=>b.status==='Successful').reduce((s,b)=>s+Number(b.total_price),0);
  const refund=(books||[]).reduce((s,b)=>s+Number(b.refund_amount||0),0);
  c.innerHTML=`<div class="profile-card"><div style="display:flex;align-items:center;gap:15px"><div style="width:70px;height:70px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#ec4899);display:flex;align-items:center;justify-content:center;font-size:35px">👤</div><div><h3>${escapeHTML(prof?.full_name||"User")}</h3><p>${escapeHTML(currentUser.email)}</p><p style="font-size:13px">Role: ${escapeHTML(prof?.role||"user")} ${prof?.company_name? "| Company: "+escapeHTML(prof.company_name):""}</p></div></div>
  <p><b>Total Bookings:</b> ${(books||[]).length} | <b>Total Spent:</b> RM ${spent.toFixed(2)} | <b>Total Refund:</b> RM ${refund.toFixed(2)}</p>
  <label>Full Name</label><input id="profName" value="${escapeHTML(prof?.full_name||"")}" placeholder="Full Name">
  <label>No IC (e.g. 060101-14-1234)</label><input id="profIC" value="${escapeHTML(prof?.ic_number||"")}" placeholder="No IC">
  <label>Alamat</label><input id="profAddress" value="${escapeHTML(prof?.address||"")}" placeholder="Alamat penuh">
  <label>No Fon - Penting untuk WhatsApp</label><input id="profPhone" value="${escapeHTML(prof?.phone||"")}" placeholder="012-3456789">
  <label>Email - Untuk resit email</label><input value="${escapeHTML(currentUser.email)}" disabled>
  <label>Maklumat Pembayaran (Cth: Card **** 1234 / FPX Maybank)</label><input id="profPay" value="${escapeHTML(prof?.payment_info||"")}" placeholder="Card **** 1234">
  <button class="main-btn full" onclick="saveProfile()">Save Profile</button>
  <button onclick="logout()" style="background:#ef4444;width:100%;margin-top:10px">🚪 Sign Out</button>
  <div class="setting-box"><h3>⚙️ Setting</h3><label>Change Email</label><input id="newEmail" type="email" placeholder="New email"><button onclick="changeEmail()" style="background:#0ea5e9">Update Email</button><label style="margin-top:15px;display:block">Change Password</label><input id="newPass" type="password" placeholder="New password (min 6)"><button onclick="changePassword()" style="background:#0ea5e9">Update Password</button></div></div>`;
}
async function saveProfile(){ const {error}=await db.from("profiles").upsert({id:currentUser.id,full_name:document.getElementById("profName").value,ic_number:document.getElementById("profIC").value,address:document.getElementById("profAddress").value,phone:document.getElementById("profPhone").value,payment_info:document.getElementById("profPay").value}); if(error) return alert(error.message); alert("Profile saved!"); }
async function changeEmail(){ const em=document.getElementById("newEmail").value.trim(); if(!em) return alert("Masukkan email baru."); const {error}=await db.auth.updateUser({email:em}); if(error) return alert(error.message); alert("Check email baru untuk confirm."); }
async function changePassword(){ const pw=document.getElementById("newPass").value; if(!pw||pw.length<6) return alert("Password min 6."); const {error}=await db.auth.updateUser({password:pw}); if(error) return alert(error.message); alert("Password berjaya ditukar!"); }
async function renderPaymentsPage(){
  const c=document.getElementById("paymentList"); if(!currentUser){c.innerHTML="<p>Please login.</p>";return;}
  const {data}=await db.from("bookings").select("*, attractions(name)").eq("user_id",currentUser.id).order("created_at",{ascending:false});
  c.innerHTML=(data||[]).map(b=>`<div class="booking-item"><b>${escapeHTML(b.attractions?.name||"")}</b><p>JT-${b.id} | ${b.visit_date} | Qty ${b.quantity} | Voucher: ${escapeHTML(b.voucher_code||"None")}</p><p>Paid: RM ${Number(b.total_price).toFixed(2)} via ${escapeHTML(b.payment_method||"Card")} - ${escapeHTML(b.payment_status||"Paid")}</p><p>Refund: RM ${Number(b.refund_amount||0).toFixed(2)} - ${escapeHTML(b.refund_status||"None")}</p><p>Status: ${statusBadge(b.status)}</p><p style="font-size:13px">📧 Email: ${b.notif_email_sent ? "✅ Sent" : "⏳ Belum"} | 💬 WhatsApp: ${b.notif_whatsapp_sent ? "✅ Sent" : "⏳ Belum"}</p><button onclick="resendNotif(${b.id})" style="background:#25D366;margin-top:8px">📲 Resend WhatsApp & Email</button></div>`).join("")||"<p>No payments yet.</p>";
}
async function renderAdminPage(){
  if(!myProfile || myProfile.role!=='admin'){ document.getElementById("adminAttractionList").innerHTML="<p>Admin only.</p>"; return; }
  const {data:places}=await db.from("attractions").select("*").order("name");
  const {data:books}=await db.from("bookings").select("*, attractions(name)").order("created_at",{ascending:false});
  const {data:users}=await db.from("profiles").select("*");
  const revenue=(books||[]).filter(b=>b.status==='Successful').reduce((s,b)=>s+Number(b.total_price),0);
  document.getElementById("adminTotalPlaces").textContent=(places||[]).length;
  document.getElementById("adminTotalBookings").textContent=(books||[]).length;
  document.getElementById("adminTotalRevenue").textContent="RM "+revenue.toFixed(2);
  document.getElementById("adminTotalUsers").textContent=(users||[]).length;
  document.getElementById("adminAttractionList").innerHTML=(places||[]).map(p=>`<div class="booking-item"><b>${escapeHTML(p.name)}</b> - ${escapeHTML(p.state)} - RM ${Number(p.price).toFixed(2)} <button onclick="adminDeleteAttraction(${p.id})" style="background:#ef4444;float:right">Delete</button></div>`).join("");
  document.getElementById("adminBookingList").innerHTML=(books||[]).map(b=>`<div class="booking-item"><b>${escapeHTML(b.attractions?.name||"")}</b> | JT-${b.id} | ${b.visit_date} | Qty ${b.quantity} | RM ${Number(b.total_price).toFixed(2)} | ${statusBadge(b.status)} | Voucher: ${escapeHTML(b.voucher_code||"None")}</div>`).join("")||"<p>No bookings.</p>";
  const {data:vouchers}=await db.from("vouchers").select("*").order("code");
  document.getElementById("voucherList").innerHTML=(vouchers||[]).map(v=>`<p>🎟️ <b>${v.code}</b> - ${v.percent}% <button onclick="adminDeleteVoucher('${v.code}')" style="background:#ef4444;padding:4px 10px;font-size:12px">Delete</button></p>`).join("");
}
async function adminAddAttraction(){
  const name=document.getElementById("admName").value.trim(); const price=Number(document.getElementById("admPrice").value);
  if(!name||!price) return alert("Isi Name & Price.");
  const {error}=await db.from("attractions").insert({name,category:document.getElementById("admCategory").value||"Nature",state:document.getElementById("admState").value||"Selangor",location:document.getElementById("admLocation").value||"Malaysia",address:document.getElementById("admAddress").value||"",price,image_url:document.getElementById("admImage").value||"https://placehold.co/600x400?text=JomTicket",description:document.getElementById("admDesc").value||"",owner_id:currentUser.id});
  if(error) return alert(error.message); alert("Attraction added!"); renderAdminPage(); await loadAttractions();
}
async function adminDeleteAttraction(id){ if(!confirm("Delete tempat ni?")) return; await db.from("attractions").delete().eq("id",id); renderAdminPage(); renderCompanyPage(); await loadAttractions(); }
async function adminAddVoucher(){
  const code=document.getElementById("newVoucherCode").value.trim().toUpperCase(); const percent=Number(document.getElementById("newVoucherPercent").value);
  if(!code||!percent) return alert("Isi kod & percent.");
  const {error}=await db.from("vouchers").insert({code,percent}); if(error) return alert(error.message); alert("Voucher "+code+" added!"); renderAdminPage();
}
async function adminDeleteVoucher(code){ if(!confirm("Delete voucher "+code+"?")) return; await db.from("vouchers").delete().eq("code",code); renderAdminPage(); }
async function renderCompanyPage(){
  if(!myProfile || myProfile.role!=='company'){ document.getElementById("companyAttractionList").innerHTML="<p>Company only.</p>"; return; }
  document.getElementById("companySubtitle").textContent="Company: "+(myProfile.company_name||"My Company");
  const {data:places}=await db.from("attractions").select("*").eq("owner_id",currentUser.id).order("name");
  const ids=(places||[]).map(p=>p.id);
  const {data:books}=await db.from("bookings").select("*, attractions(name)").in("attraction_id", ids.length?ids:[0]).order("created_at",{ascending:false});
  const revenue=(books||[]).filter(b=>b.status==='Successful').reduce((s,b)=>s+Number(b.total_price),0);
  document.getElementById("compTotalPlaces").textContent=(places||[]).length;
  document.getElementById("compTotalBookings").textContent=(books||[]).length;
  document.getElementById("compTotalRevenue").textContent="RM "+revenue.toFixed(2);
  document.getElementById("companyAttractionList").innerHTML=(places||[]).map(p=>`<div class="booking-item"><b>${escapeHTML(p.name)}</b> - ${escapeHTML(p.state)} - RM ${Number(p.price).toFixed(2)} <button onclick="adminDeleteAttraction(${p.id})" style="background:#ef4444;float:right">Delete</button></div>`).join("")||"<p>No places yet.</p>";
  document.getElementById("companyBookingList").innerHTML=(books||[]).map(b=>`<div class="booking-item"><b>${escapeHTML(b.attractions?.name||"")}</b> | JT-${b.id} | ${b.visit_date} | Qty ${b.quantity} | RM ${Number(b.total_price).toFixed(2)} | ${statusBadge(b.status)}</div>`).join("")||"<p>No bookings yet.</p>";
}
async function companyAddAttraction(){
  const name=document.getElementById("compName").value.trim(); const price=Number(document.getElementById("compPrice").value);
  if(!name||!price) return alert("Isi Name & Price.");
  const {error}=await db.from("attractions").insert({name,category:document.getElementById("compCategory").value||"Nature",state:document.getElementById("compState").value||"Selangor",location:document.getElementById("compLocation").value||"Malaysia",price,image_url:document.getElementById("compImage").value||"https://placehold.co/600x400?text=JomTicket",description:document.getElementById("compDesc").value||"",owner_id:currentUser.id});
  if(error) return alert(error.message); alert("Your attraction added!"); renderCompanyPage(); await loadAttractions();
}
function closeModal(id){document.getElementById(id).style.display="none";}
window.addEventListener("click",e=>{["authModal","bookingModal"].forEach(id=>{const m=document.getElementById(id); if(e.target===m) m.style.display="none";});});
init();
