const SUPABASE_URL = "https://ygblahikithxkcdodipl.supabase.co";
const SUPABASE_KEY = "sb_publishable_QQoaDCbcAmQGAUAZPa-U1g_mU2ltyR5";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let currentUser=null, attractions=[], selectedAttraction=null, authMode="login", appliedVoucher=null, myProfile=null, myCompany=null, selectedTicketType=null, reviewAttractionId=null, bookingFilter='all', chartInstance=null, compChartInstance=null, compBookingsCache=[], compManageAttractionId=null, companyCurrentTab='bookings', qrStream=null, qrScanning=false;
const STATES=["Johor","Kedah","Kelantan","Melaka","Negeri Sembilan","Pahang","Penang","Perak","Perlis","Sabah","Sarawak","Selangor","Terengganu","Kuala Lumpur","Putrajaya","Labuan"];
function toggleMenu(){document.getElementById("mainNav").classList.toggle("open");}
function showPage(name){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+name)?.classList.add('active');
  document.getElementById("mainNav").classList.remove("open");
  if((name==='bookings'||name==='payments'||name==='profile'||name==='settings'||name==='wishlist'||name==='notifications'||name==='verify'||name==='admin'||name==='company') && !currentUser) return showAuth();
  if(name==='verify' && myProfile && myProfile.role!=='admin' && myProfile.role!=='company'){ alert("QR Verify hanya untuk Staff / Admin / Company."); return showPage('home'); }
  if(name==='profile') renderProfilePage();
  if(name==='settings') renderSettingsPage();
  if(name==='payments') renderPaymentsPage();
  if(name==='bookings') loadBookings();
  if(name==='wishlist') renderWishlist();
  if(name==='notifications') renderNotifications();
  if(name==='admin') renderAdminPage();
  if(name==='company') renderCompanyPage();
  window.scrollTo({top:0,behavior:'smooth'});
}
async function init(){
  try{
    const {data}=await db.auth.getSession();
    currentUser=data.session?.user||null;
    updateAccountArea(); await loadMyProfile(); await loadAttractions(); await loadNotificationsCount(); renderStateMap(); await loadPromos();
    db.auth.onAuthStateChange(async(_e,session)=>{ currentUser=session?.user||null; updateAccountArea(); await loadMyProfile(); if(currentUser){ await loadBookings(); await loadNotificationsCount(); } });
  }catch(e){ console.error(e); document.getElementById("popularList").innerHTML="<div class='empty'>Unable to load. Check internet / Supabase.</div>"; }
}
async function logActivity(action, details=""){ if(!currentUser) return; try{ await db.from("activity_logs").insert({user_id:currentUser.id, action, details}); }catch(e){} }
async function loadMyProfile(){
  if(!currentUser){ document.getElementById("navAdmin").style.display='none'; document.getElementById("navCompany").style.display='none'; document.getElementById("notifBtn").style.display='none'; myCompany=null; return null; }
  const {data}=await db.from("profiles").select("*").eq("id",currentUser.id).single();
  myProfile=data; document.getElementById("notifBtn").style.display='inline-block';
  document.getElementById("navAdmin").style.display=(data?.role==='admin')?'inline-block':'none';
  document.getElementById("navCompany").style.display=(data?.role==='company')?'inline-block':'none';
  if(data?.role==='company'){ const {data:comp}=await db.from("companies").select("*").eq("owner_id",currentUser.id).single(); myCompany=comp||null; } else myCompany=null;
  return data;
}
async function loadAttractions(){
  const {data,error}=await db.from("attractions").select("*").eq("status","Approved").order("name");
  if(error){ document.getElementById("attractionList").innerHTML="<div class='empty'>Unable to load attractions.</div>"; document.getElementById("popularList").innerHTML="<div class='empty'>Unable to load.</div>"; return; }
  attractions=data||[]; renderAttractions();
  document.getElementById("popularList").innerHTML=attractions.slice(0,6).map(cardHTML).join("")||"<div class='empty'>No attractions yet.</div>";
  document.getElementById("featuredList").innerHTML=attractions.filter(a=>a.is_featured).slice(0,6).map(cardHTML).join("")||attractions.slice(0,3).map(cardHTML).join("");
  document.getElementById("trendingList").innerHTML=[...attractions].sort((a,b)=> (b.total_sold||0)-(a.total_sold||0)).slice(0,6).map(cardHTML).join("")||"<div class='empty'>No trending yet.</div>";
  document.getElementById("bestSellingList").innerHTML=[...attractions].sort((a,b)=> (b.total_sold||0)-(a.total_sold||0)).slice(0,6).map(cardHTML).join("");
}
function cardHTML(p){
  return `<div class="card"><img src="${escapeHTML(p.image_url||"")}" onerror="this.src='https://placehold.co/600x400?text=JomTicket'" onclick="openDetail(${Number(p.id)})" style="cursor:pointer"><div class="card-body"><h3 style="cursor:pointer" onclick="openDetail(${Number(p.id)})">${escapeHTML(p.name)}</h3><p>🏷️ ${escapeHTML(p.category)} • ⭐ ${(Number(p.rating_avg||0)).toFixed(1)} (${p.total_reviews||0} reviews)</p><p><b>State:</b> ${escapeHTML(p.state||"-")} | <b>${escapeHTML(p.location||"")}</b></p><p>🕐 ${escapeHTML(p.operating_hours||"")}</p><p class="price">RM ${Number(p.price).toFixed(2)}</p><p style="font-size:12px;color:#16a34a">🎟️ ${p.total_sold||0} sold • Stock available</p><button onclick="openBooking(${Number(p.id)})">Book Ticket</button><button onclick="openDetail(${Number(p.id)})" style="background:#fff;color:#7c3aed;border:2px solid #e9d5ff;box-shadow:none">View Details</button><button onclick="toggleWishlist(${Number(p.id)})" style="background:#fff;color:#ec4899;border:2px solid #fbcfe8;box-shadow:none">❤️ Wishlist</button></div></div>`;
}
function renderAttractions(){
  const c=document.getElementById("attractionList"); if(!c) return;
  const s=document.getElementById("search").value.toLowerCase();
  const st=document.getElementById("stateFilter").value;
  const cat=document.getElementById("categoryFilter").value;
  const priceF=document.getElementById("priceFilter").value;
  const sortF=document.getElementById("sortFilter").value;
  let f=attractions.filter(p=>{const m=p.name.toLowerCase().includes(s)||(p.description||"").toLowerCase().includes(s)||(p.location||"").toLowerCase().includes(s); let ok=m&&(!st||p.state===st)&&(!cat||p.category===cat); if(priceF){const parts=priceF.split("-").map(Number); ok=ok&&Number(p.price)>=parts[0]&&Number(p.price)<=parts[1];} return ok;});
  if(sortF==='price-low') f.sort((a,b)=>a.price-b.price); if(sortF==='price-high') f.sort((a,b)=>b.price-a.price); if(sortF==='popular') f.sort((a,b)=>(b.total_sold||0)-(a.total_sold||0)); if(sortF==='rating') f.sort((a,b)=>(b.rating_avg||0)-(a.rating_avg||0)); if(sortF==='name') f.sort((a,b)=>a.name.localeCompare(b.name));
  if(!f.length){c.innerHTML="<div class='empty'>No approved attractions found. Try different filter.</div>";return;}
  c.innerHTML=`<p style="margin-bottom:15px"><b>${f.length} approved places found</b></p>`+f.map(cardHTML).join("");
}
function renderStateMap(){ document.getElementById("stateMap").innerHTML=STATES.map(s=>`<button onclick="goState('${s}')">📍 ${s}</button>`).join(""); }
function goState(s){ showPage('attractions'); document.getElementById("stateFilter").value=s; renderAttractions(); }
function heroSearchGo(){ const q=document.getElementById("heroSearch").value; const st=document.getElementById("heroState").value; showPage('attractions'); document.getElementById("search").value=q; document.getElementById("stateFilter").value=st; renderAttractions(); }
async function loadPromos(){ const {data}=await db.from("promotions").select("*").eq("active",true).order("created_at",{ascending:false}); document.getElementById("promoList").innerHTML=(data||[]).map(p=>`<div class="profile-card"><b>${escapeHTML(p.code)}</b> - ${escapeHTML(p.title||"")} - ${p.discount_type==='percent'?p.discount_value+"% OFF":"RM "+p.discount_value+" OFF"} ${p.expiry_date?"| Exp: "+p.expiry_date:""} | Min RM ${Number(p.min_spend||0)} | Used ${p.used_count||0}/${p.usage_limit||100}</div>`).join("")||"<p>No promotions.</p>"; }
function escapeHTML(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function statusBadge(s){ if(s==='Cancelled'||s==='Rejected') return `<span class="status-cancelled">❌ ${escapeHTML(s)}</span>`; if(s==='Pending Approval'||s==='Pending'||s==='Pending Payment') return `<span class="status-pending">🕐 ${escapeHTML(s)}</span>`; if(s==='Revision Required') return `<span class="status-pending">✏️ Revision Required</span>`; return `<span class="status-success">✅ ${escapeHTML(s)}</span>`; }
function showAuth(){authMode="login";document.getElementById("authTitle").textContent="Login";document.querySelector("#authModal .main-btn").textContent="Login";document.getElementById("authMessage").textContent="";document.querySelector(".switch").textContent="Don't have an account? Register";document.getElementById("registerExtra").style.display="none";document.getElementById("authModal").style.display="flex";}
function toggleAuth(){authMode=authMode==="login"?"register":"login";document.getElementById("authTitle").textContent=authMode==="login"?"Login":"Create Account";document.querySelector("#authModal .main-btn").textContent=authMode==="login"?"Login":"Register";document.querySelector(".switch").textContent=authMode==="login"?"Don't have an account? Register":"Already have an account? Login";document.getElementById("registerExtra").style.display=authMode==="register"?"block":"none";if(authMode==="register") toggleRegFields();}
function toggleRegFields(){const role=document.getElementById("regRole").value;const isComp=role==='company',isAdmin=role==='admin';document.getElementById("regCompanyName").style.display=isComp?'block':'none';document.getElementById("regCompanyPhone").style.display=isComp?'block':'none';document.getElementById("regCompanyAddress").style.display=isComp?'block':'none';document.getElementById("regAdminCode").style.display=isAdmin?'block':'none';document.getElementById("regRoleHint").textContent=isComp?"Company: Status Pending Approval. Admin will Approve / Reject.":isAdmin?"Admin: Need Admin Code.":"User: Can book instantly.";}
function toggleAuthToRegister(role){authMode="register";document.getElementById("authTitle").textContent="Create Account";document.querySelector("#authModal .main-btn").textContent="Register";document.querySelector(".switch").textContent="Already have an account? Login";document.getElementById("registerExtra").style.display="block";document.getElementById("regRole").value=role;toggleRegFields();}
async function forgotPassword(){const email=document.getElementById("email").value.trim();if(!email) return alert("Masukkan email dulu.");const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.href});if(error) return alert(error.message);alert("Reset link dah dihantar ke email kau. Check inbox / Spam.");}
async function authenticate(){
  const email=document.getElementById("email").value.trim();const password=document.getElementById("password").value;const msg=document.getElementById("authMessage");
  if(!email||password.length<6){msg.textContent="Enter valid email & password (min 6).";return;}
  msg.textContent="Please wait...";
  if(authMode==="login"){let r=await db.auth.signInWithPassword({email,password});if(r.error){msg.textContent=r.error.message;return;}currentUser=r.data.user;closeModal("authModal");updateAccountArea();await loadMyProfile();showPage('home');await loadBookings();return;}
  let wantRole=document.getElementById("regRole").value||"user";let companyName=document.getElementById("regCompanyName").value.trim();let companyPhone=document.getElementById("regCompanyPhone").value.trim();let companyAddress=document.getElementById("regCompanyAddress").value.trim();let adminCode=document.getElementById("regAdminCode").value.trim();
  if(wantRole==='company'&&!companyName){msg.textContent="Isi Company Name dulu.";return;}
  if(wantRole==='admin'&&adminCode!=="JOMADMIN2026"){msg.textContent="Admin Code salah!";return;}
  let r=await db.auth.signUp({email,password});if(r.error){msg.textContent=r.error.message;return;}
  if(!r.data.session){msg.textContent="Registered! Please login.";return;}
  currentUser=r.data.user;await db.from("profiles").upsert({id:currentUser.id,full_name:"",role:wantRole,company_name:wantRole==='company'?companyName:""});
  if(wantRole==='company'){await db.from("companies").insert({name:companyName,owner_id:currentUser.id,email:email,phone:companyPhone,address:companyAddress,status:"Pending Approval"});await db.from("notifications").insert({user_id:currentUser.id,title:"Company Pending Approval",message:`Company ${companyName} registered. Waiting Admin approval.`,type:"company"});}
  closeModal("authModal");updateAccountArea();await loadMyProfile();
  if(wantRole==='company') alert("Company Registered! 🏢\nStatus: Pending Approval\nAdmin akan review. Tunggu Approve dulu.");
  else if(wantRole==='admin') alert("Admin Registered! 👑");
  else alert("Registered! Selamat datang 🎉");
  showPage(wantRole==='company'?'company':wantRole==='admin'?'admin':'home');await loadBookings();
}
function updateAccountArea(){const a=document.getElementById("accountArea");if(currentUser){a.innerHTML=`<span class="user-email">${escapeHTML(currentUser.email)}</span><button class="profile-btn" onclick="showPage('profile')">👤</button><button onclick="logout()" style="background:#fff;color:#ef4444;border:2px solid #fecaca;box-shadow:none">Sign Out</button>`;}else a.innerHTML=`<button class="btn-small" onclick="showAuth()">Login / Register</button>`;}
async function logout(){if(!confirm("Sign out?"))return;await db.auth.signOut();currentUser=null;appliedVoucher=null;myProfile=null;myCompany=null;updateAccountArea();await loadMyProfile();showPage('home');}
async function openDetail(id){
  const p=attractions.find(x=>Number(x.id)===Number(id)); if(!p) return;
  const {data:tickets}=await db.from("ticket_types").select("*").eq("attraction_id",id).order("price");
  const {data:reviews}=await db.from("reviews").select("*, profiles(full_name)").eq("attraction_id",id).order("created_at",{ascending:false}).limit(10);
  const {data:images}=await db.from("attraction_images").select("*").eq("attraction_id",id);
  showPage('detail');
  document.getElementById("detailContent").innerHTML=`<div class="profile-card"><img src="${escapeHTML(p.image_url)}" style="width:100%;height:300px;object-fit:cover;border-radius:16px" onerror="this.src='https://placehold.co/800x400?text=JomTicket'">${(images||[]).map(i=>`<img src="${escapeHTML(i.image_url)}" style="width:120px;height:90px;object-fit:cover;border-radius:10px;margin:5px">`).join("")}<h2>${escapeHTML(p.name)}</h2><p>⭐ ${(Number(p.rating_avg||0)).toFixed(1)} (${p.total_reviews||0} reviews) | 🏷️ ${escapeHTML(p.category)} | 📍 ${escapeHTML(p.location)}, ${escapeHTML(p.state)}</p><p>${escapeHTML(p.description||"")}</p><p><b>Full Address:</b> ${escapeHTML(p.address||"")}</p><p><b>Operating Hours:</b> ${escapeHTML(p.operating_hours||"")}</p><p><b>Contact:</b> ${escapeHTML(p.contact_info||"-")}</p><p><b>Facilities:</b> ${escapeHTML(p.facilities||"")}</p><p class="price">From RM ${Number(p.price).toFixed(2)}</p><p><b>Availability:</b> ✅ Available | <b>${p.total_sold||0} tickets sold</b></p><h3>Ticket Types</h3>${(tickets&&tickets.length)?tickets.map(t=>`<div class="profile-card"><b>${escapeHTML(t.name)}</b> - RM ${Number(t.price).toFixed(2)} | Stock: ${t.available_stock}/${t.total_stock} | ${escapeHTML(t.description||"")}</div>`).join(""):`<p>Standard Ticket - RM ${Number(p.price).toFixed(2)} | Adult / Child / Senior / Family / Group available at checkout</p>`}<button class="main-btn" onclick="openBooking(${p.id})">Book Now 🎟️</button> <button onclick="toggleWishlist(${p.id})" style="background:#fff;color:#ec4899;border:2px solid #fbcfe8">❤️ Wishlist</button> <button onclick="openReview(${p.id},'${escapeHTML(p.name)}')" style="background:#fff;color:#7c3aed;border:2px solid #e9d5ff">⭐ Write Review</button></div><h3>Customer Reviews</h3>${(reviews||[]).map(r=>`<div class="profile-card"><b>${escapeHTML(r.profiles?.full_name||"Customer")}</b> - ${"⭐".repeat(r.rating)}<p>${escapeHTML(r.comment||"")}</p>${myProfile?.role==='admin'?`<button onclick="deleteReview(${r.id})" style="background:#ef4444;padding:6px 12px;font-size:12px">Delete Review</button>`:""}</div>`).join("")||"<p>No reviews yet.</p>"}`;
}
async function deleteReview(id){if(!confirm("Delete review?"))return;await db.from("reviews").delete().eq("id",id);alert("Deleted.");}
async function openBooking(id){
  if(!currentUser){alert("Please login before booking.");showAuth();return;}
  selectedAttraction=attractions.find(p=>Number(p.id)===Number(id)); if(!selectedAttraction) return;
  document.getElementById("selectedName").textContent=selectedAttraction.name;
  document.getElementById("selectedPrice").textContent="From RM "+Number(selectedAttraction.price).toFixed(2);
  document.getElementById("selectedLocation").textContent="📍 "+(selectedAttraction.location||"")+", "+(selectedAttraction.state||"")+" - "+(selectedAttraction.address||"");
  const {data:tickets}=await db.from("ticket_types").select("*").eq("attraction_id",selectedAttraction.id).order("price");
  selectedTicketType=null;
  let defaultTickets=[{id:null,name:"Adult",price:Number(selectedAttraction.price)},{id:null,name:"Child",price:Number(selectedAttraction.price)*0.6},{id:null,name:"Senior Citizen",price:Number(selectedAttraction.price)*0.6},{id:null,name:"Family Package (2A+2C)",price:Number(selectedAttraction.price)*3},{id:null,name:"Group Package (5 pax)",price:Number(selectedAttraction.price)*4}];
  let allTickets=(tickets&&tickets.length)?tickets:defaultTickets;
  document.getElementById("ticketTypeBox").innerHTML=`<label>Ticket Category</label><select id="ticketTypeSelect" onchange="onTicketTypeChange()">`+allTickets.map((t,i)=>`<option value="${t.id||''}" data-price="${t.price}" data-name="${escapeHTML(t.name)}" ${i===0?'selected':''}>${escapeHTML(t.name)} - RM ${Number(t.price).toFixed(2)} ${t.available_stock!==undefined?` (Stock: ${t.available_stock})`:""}</option>`).join("")+`</select>`;
  onTicketTypeChange();
  document.getElementById("visitDate").min=new Date().toLocaleDateString("en-CA");
  document.getElementById("quantity").value=1;document.getElementById("bookingMessage").textContent="";
  appliedVoucher=null;document.getElementById("voucherCode").value="";document.getElementById("voucherMsg").textContent="";
  updatePayTotal();document.getElementById("bookingModal").style.display="flex";
  document.getElementById("quantity").oninput=updatePayTotal;
}
function onTicketTypeChange(){const sel=document.getElementById("ticketTypeSelect");if(!sel) return;const opt=sel.selectedOptions[0];selectedTicketType={id:opt.value?Number(opt.value):null,name:opt.dataset.name,price:Number(opt.dataset.price)};updatePayTotal();}
async function applyVoucher(){
  const code=document.getElementById("voucherCode").value.trim().toUpperCase();const msg=document.getElementById("voucherMsg");
  if(!code){msg.textContent="Masukkan kod.";appliedVoucher=null;}
  else{
    const {data}=await db.from("promotions").select("*").eq("code",code).eq("active",true).single();
    if(!data){appliedVoucher=null;msg.textContent="❌ Kod tidak sah. Cuba JOM10 / JOM20 / STUDENT15";}
    else if(data.expiry_date && new Date(data.expiry_date)<new Date()){appliedVoucher=null;msg.textContent="❌ Voucher expired.";}
    else if((data.used_count||0)>=(data.usage_limit||100)){appliedVoucher=null;msg.textContent="❌ Voucher limit reached.";}
    else{appliedVoucher=data;msg.textContent=`✅ ${data.code} applied - ${data.discount_type==='percent'?data.discount_value+"% OFF":"RM "+data.discount_value+" OFF"}`;}
  }
  updatePayTotal();
}
function getCurrentPrice(){return selectedTicketType?Number(selectedTicketType.price):Number(selectedAttraction.price);}
function updatePayTotal(){
  if(!selectedAttraction) return 0;
  const qty=Number(document.getElementById("quantity").value||1);const method=document.getElementById("payMethod")?.value||"FPX";
  const price=getCurrentPrice();const subtotal=price*qty;
  let discount=0; if(appliedVoucher){ if(appliedVoucher.discount_type==='percent') discount=subtotal*Number(appliedVoucher.discount_value)/100; else discount=Number(appliedVoucher.discount_value); if(subtotal<Number(appliedVoucher.min_spend||0)) discount=0; }
  const service=0;const total=Math.max(0,subtotal-discount+service);
  document.getElementById("priceSubtotal").textContent=`Subtotal (${qty} x RM ${price.toFixed(2)}) : RM ${subtotal.toFixed(2)}`;
  document.getElementById("priceDiscount").textContent=`Discount : - RM ${discount.toFixed(2)}`;
  document.getElementById("priceService").textContent=`Service Fee : RM ${service.toFixed(2)}`;
  document.getElementById("payTotal").textContent=`Total to Pay (${method}) : RM ${total.toFixed(2)}`;
  return total;
}
async function sendNotif(bookingId){try{await db.functions.invoke('send-booking',{body:{booking_id:bookingId}});return true;}catch(e){console.log(e);return false;}}
async function resendNotif(bookingId){const ok=await sendNotif(bookingId);alert(ok?"✅ Resit dihantar ke Email!":"Gagal - check RESEND_API_KEY");}
function genRef(){return "JT-"+Math.floor(100000+Math.random()*900000)+"-"+Date.now().toString().slice(-4);}
async function confirmBooking(){
  if(!currentUser||!selectedAttraction) return alert("Please login first.");
  const visitDate=document.getElementById("visitDate").value;const quantity=Number(document.getElementById("quantity").value);const payMethod=document.getElementById("payMethod")?.value||"FPX";const msg=document.getElementById("bookingMessage");const today=new Date().toLocaleDateString("en-CA");
  if(!visitDate||visitDate<today){msg.textContent="Please select valid date.";return;}
  if(!Number.isInteger(quantity)||quantity<1||quantity>20){msg.textContent="Quantity 1-20.";return;}
  if(selectedTicketType && selectedTicketType.id){
    const {data:tt}=await db.from("ticket_types").select("*").eq("id",selectedTicketType.id).single();
    if(tt && Number(tt.available_stock)<quantity){msg.textContent=`Not enough stock. Only ${tt.available_stock} left.`;return;}
  }
  msg.textContent="Connecting to payment gateway (Sandbox)... Verifying...";
  await new Promise(r=>setTimeout(r,1200));
  const total=updatePayTotal();const voucherCode=appliedVoucher?appliedVoucher.code:null;
  const subtotal=getCurrentPrice()*quantity;const discount=subtotal-total;const bookingRef=genRef();
  const {data:booking, error} = await db.from("bookings").insert({booking_ref:bookingRef,user_id:currentUser.id,attraction_id:selectedAttraction.id,ticket_type_id:selectedTicketType?.id||null,quantity,visit_date:visitDate,payment_method:payMethod,payment_status:'Paid',status:'Confirmed',voucher_code:voucherCode,total_price:total,subtotal:subtotal,discount:discount}).select().single();
  if(error){msg.textContent=error.message;return;}
  await db.from("booking_items").insert({booking_id:booking.id,ticket_type_id:selectedTicketType?.id||null,ticket_name:selectedTicketType?.name||"Standard",quantity,unit_price:getCurrentPrice(),total_price:total});
  await db.from("payments").insert({booking_id:booking.id,user_id:currentUser.id,amount:total,method:payMethod,status:'Paid',transaction_id:"TXN-"+Date.now()});
  await db.from("e_tickets").insert({booking_id:booking.id,qr_code:"QR-"+bookingRef+"-"+booking.id});
  if(selectedTicketType && selectedTicketType.id){ const {data:cur}=await db.from("ticket_types").select("available_stock").eq("id",selectedTicketType.id).single(); if(cur) await db.from("ticket_types").update({available_stock:Math.max(0,Number(cur.available_stock)-quantity)}).eq("id",selectedTicketType.id); }
  await db.from("attractions").update({total_sold:(selectedAttraction.total_sold||0)+quantity}).eq("id",selectedAttraction.id);
  if(appliedVoucher){ await db.from("promotions").update({used_count:(appliedVoucher.used_count||0)+1}).eq("code",appliedVoucher.code); await db.from("promotion_usage").insert({code:appliedVoucher.code,user_id:currentUser.id,booking_id:booking.id}); }
  await db.from("notifications").insert({user_id:currentUser.id,title:"Booking Confirmed 🎉",message:`Booking ${bookingRef} for ${selectedAttraction.name} on ${visitDate} - RM ${total.toFixed(2)}. E-Ticket generated.`,type:"booking",booking_id:booking.id});
  if(selectedAttraction.owner_id && selectedAttraction.owner_id!==currentUser.id){ await db.from("notifications").insert({user_id:selectedAttraction.owner_id,title:"New Booking 📋",message:`New booking ${bookingRef} for ${selectedAttraction.name} - ${quantity} tickets`,type:"booking",booking_id:booking.id}); }
  const notifOk=await sendNotif(booking.id);
  alert(`Payment Successful! 🎉\nBooking Ref: ${bookingRef}\nStatus: Confirmed\nTotal: RM ${total.toFixed(2)}${notifOk?"\n\n✅ E-Ticket + resit dihantar ke Email!":""}`);
  appliedVoucher=null;closeModal("bookingModal");await loadBookings();showPage('bookings');
}
function filterBookings(f){bookingFilter=f;loadBookings();}
async function loadBookings(){
  const c=document.getElementById("bookingList");if(!currentUser){c.innerHTML="<p>Please login.</p>";return;}
  c.innerHTML="<p>Loading...</p>";
  const {data,error}=await db.from("bookings").select(`*, attractions(name,state,location,address), e_tickets(qr_code,is_redeemed)`).eq("user_id",currentUser.id).order("created_at",{ascending:false});
  if(error){c.innerHTML="<p>Unable to load.</p>";return;}
  let list=data||[];
  const today=new Date().toLocaleDateString("en-CA");
  if(bookingFilter==='Upcoming') list=list.filter(b=>b.visit_date>=today && b.status!=='Cancelled' && b.status!=='Refunded');
  if(bookingFilter==='Completed') list=list.filter(b=>b.visit_date<today || b.status==='Completed');
  if(bookingFilter==='Cancelled') list=list.filter(b=>b.status==='Cancelled'||b.status==='Refunded');
  if(!list.length){c.innerHTML="<div class='empty'>No bookings in this category.</div>";return;}
  c.innerHTML=list.map(b=>{
    const ticket=b.e_tickets?.[0]||b.e_tickets||null;
    return `<div class="booking-item"><h3>${escapeHTML(b.attractions?.name||"")}</h3><p><b>Ref:</b> ${escapeHTML(b.booking_ref||("JT-"+b.id))} | <b>Status:</b> ${statusBadge(b.status)}</p><p>📅 ${b.visit_date} | 🎟️ ${b.quantity} | Voucher: ${escapeHTML(b.voucher_code||"None")}</p><p>💰 RM ${Number(b.total_price).toFixed(2)} via ${escapeHTML(b.payment_method||"Card")} - ${escapeHTML(b.payment_status||"Paid")}</p><p>📧 Email: ${b.notif_email_sent?"✅ Sent":"⏳ Belum"} | QR: ${ticket?.is_redeemed?"❌ Already Redeemed":"✅ Valid"}</p>${b.status==='Cancelled'?`<p style="color:green"><b>Refund: RM ${Number(b.refund_amount||0).toFixed(2)}</b></p>`:`<button onclick="cancelBooking(${b.id},'${b.visit_date}',${b.total_price})" style="background:#ef4444">Cancel & Request Refund</button>`}<button onclick="viewTicket(${b.id})" style="background:#0ea5e9">🎟️ View E-Ticket & QR</button><button onclick="resendNotif(${b.id})" style="background:#fff;color:#0ea5e9;border:2px solid #e0f2fe">📧 Resend Email</button><button onclick="openReview(${b.attraction_id},'${escapeHTML(b.attractions?.name||"")}')" style="background:#fff;color:#7c3aed;border:2px solid #e9d5ff">⭐ Review</button></div>`;
  }).join("");
}
async function viewTicket(bookingId){
  const {data:b}=await db.from("bookings").select("*, attractions(name,location,state,address,image_url,operating_hours,contact_info), e_tickets(qr_code,is_redeemed,redeemed_at)").eq("id",bookingId).single();
  if(!b) return alert("Not found");
  const qr=b.e_tickets?.[0]?.qr_code||b.e_tickets?.qr_code||("QR-"+b.booking_ref);
  const redeemed=b.e_tickets?.[0]?.is_redeemed||b.e_tickets?.is_redeemed;
  const p=b.attractions||{};
  document.getElementById("ticketContent").innerHTML=`
  <img src="${escapeHTML(p.image_url||'https://placehold.co/600x400?text=JomTicket')}" class="ticket-img" onerror="this.src='https://placehold.co/600x400?text=JomTicket'">
  <div class="ticket-card">
    <div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Your e-Ticket</h3><span class="ticket-badge">${redeemed?'❌ Redeemed':'Paid & Confirmed'}</span></div>
    <div class="ticket-qr-box"><p style="font-size:13px;color:#888;margin-bottom:8px"><b>QR Code</b><br>Please scan this code at boarding / counter</p><div id="qrCanvas" style="display:flex;justify-content:center"></div><p style="font-size:12px;color:#888;margin-top:8px">Booking Ref: <b style="color:#2d1b4e">${escapeHTML(b.booking_ref||("JT-"+b.id))}</b></p><p style="font-size:11px;color:#aaa">QR: ${escapeHTML(qr)}</p></div>
    <h4 style="margin-bottom:5px">Trip Detail</h4>
    <div class="ticket-row"><span>⏰ ${escapeHTML(p.operating_hours||"9:00 AM - 6:00 PM")}</span><span class="ticket-pill">${escapeHTML(p.state||"")}</span></div>
    <div class="ticket-row"><div><small style="color:#888">Attraction</small><br><b>${escapeHTML(p.name||"")}</b><br><span style="font-size:12px">${escapeHTML(p.location||"")}, ${escapeHTML(p.state||"")}</span></div><div style="text-align:right"><small style="color:#888">Visit Date</small><br><b>${b.visit_date}</b></div></div>
    <div class="ticket-dashed"></div>
    <h4 style="margin-bottom:5px">Order Details</h4>
    <div class="ticket-row"><span>Ticket x ${b.quantity}</span><span>RM ${Number(b.subtotal||b.total_price).toFixed(2)}</span></div>
    <div class="ticket-row"><span>Voucher ${escapeHTML(b.voucher_code||"-")}</span><span style="color:#16a34a">- RM ${Number(b.discount||0).toFixed(2)}</span></div>
    <div class="ticket-row"><span>Service</span><span>RM 0.00</span></div>
    <div class="ticket-row" style="font-weight:900;font-size:16px"><span>Total</span><span style="color:#ec4899">RM ${Number(b.total_price).toFixed(2)}</span></div>
    <div class="ticket-dashed"></div>
    <h4 style="margin-bottom:5px">Service Details</h4>
    <div class="ticket-row"><span>Service</span><b>JomTicket Express</b></div>
    <div class="ticket-row"><span>Address</span><b style="text-align:right;font-size:13px">${escapeHTML(p.address||"")}</b></div>
    <div class="ticket-row"><span>Contact</span><b>${escapeHTML(p.contact_info||"support@jomticket.my")}</b></div>
    <div class="ticket-row"><span>Customer</span><b>${escapeHTML(myProfile?.full_name||currentUser.email)}</b></div>
    <div class="ticket-row"><span>Payment</span><b>${escapeHTML(b.payment_method||"Card")} • ${escapeHTML(b.payment_status||"Paid")}</b></div>
    <p style="font-size:11px;color:#888;text-align:center;margin-top:12px">Tunjukkan QR ni di kaunter. Satu QR hanya boleh redeem sekali sahaja.</p>
  </div>`;
  document.getElementById("ticketModal").style.display="flex";
  try{ const el=document.getElementById("qrCanvas"); el.innerHTML=""; const canvas=document.createElement("canvas"); el.appendChild(canvas); QRCode.toCanvas(canvas, qr, {width:170, margin:1}); }catch(e){ document.getElementById("qrCanvas").innerHTML=`<p><b>${escapeHTML(qr)}</b></p>`; }
}
async function cancelBooking(id,visitDate,total){
  const reason=prompt("Reason for refund? (cth: Change of plan / Emergency)")||"Customer request";
  if(!confirm("Cancel? >3 days = 100% refund, <3 days = 50%")) return;
  const days=(new Date(visitDate)-new Date())/(1000*60*60*24); const refund=days>3?Number(total):Number(total)*0.5;
  const {error}=await db.from("bookings").update({status:'Cancelled',refund_status:'Pending',refund_amount:refund}).eq("id",id).eq("user_id",currentUser.id);
  if(error) return alert(error.message);
  await db.from("refund_requests").insert({booking_id:id,user_id:currentUser.id,reason,amount:refund,status:'Pending'});
  await db.from("notifications").insert({user_id:currentUser.id,title:"Refund Requested",message:`Refund RM ${refund.toFixed(2)} for booking JT-${id} is Pending Admin review.`,type:"refund",booking_id:id});
  alert(`Cancelled. Refund Request RM ${refund.toFixed(2)} - Pending Admin Approval.`); await loadBookings(); renderPaymentsPage();
}
async function renderProfilePage(){
  const c=document.getElementById("profilePage"); if(!currentUser){c.innerHTML="<p>Please login.</p><button onclick='showAuth()'>Login</button>";return;}
  const {data:prof}=await db.from("profiles").select("*").eq("id",currentUser.id).single();
  const {data:books}=await db.from("bookings").select("*").eq("user_id",currentUser.id);
  const spent=(books||[]).filter(b=>b.status!=='Cancelled'&&b.status!=='Refunded').reduce((s,b)=>s+Number(b.total_price),0);
  const refund=(books||[]).reduce((s,b)=>s+Number(b.refund_amount||0),0);
  const today=new Date().toLocaleDateString("en-CA");
  const upcoming=(books||[]).filter(b=>b.visit_date>=today&&b.status!=='Cancelled').length;
  const completed=(books||[]).filter(b=>b.visit_date<today||b.status==='Completed').length;
  const cancelled=(books||[]).filter(b=>b.status==='Cancelled'||b.status==='Refunded').length;
  c.innerHTML=`<div class="profile-card"><div style="display:flex;align-items:center;gap:15px;flex-wrap:wrap"><img src="${escapeHTML(prof?.avatar_url||"")}" onerror="this.style.display='none'" style="width:70px;height:70px;border-radius:50%;object-fit:cover"><div style="width:70px;height:70px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#ec4899);display:flex;align-items:center;justify-content:center;font-size:35px">👤</div><div><h3>${escapeHTML(prof?.full_name||"User")}</h3><p>${escapeHTML(currentUser.email)}</p><p>Role: ${escapeHTML(prof?.role||"user")}</p></div></div>
  <p><b>Upcoming:</b> ${upcoming} | <b>Completed:</b> ${completed} | <b>Cancelled:</b> ${cancelled} | <b>Total Spent:</b> RM ${spent.toFixed(2)} | <b>Refund:</b> RM ${refund.toFixed(2)}</p>
  <label>Full Name</label><input id="profName" value="${escapeHTML(prof?.full_name||"")}" placeholder="Full Name">
  <label>No IC</label><input id="profIC" value="${escapeHTML(prof?.ic_number||"")}" placeholder="060101-14-1234">
  <label>Alamat</label><input id="profAddress" value="${escapeHTML(prof?.address||"")}" placeholder="Alamat">
  <label>No Fon</label><input id="profPhone" value="${escapeHTML(prof?.phone||"")}" placeholder="012-3456789">
  <label>Profile Picture URL</label><input id="profAvatar" value="${escapeHTML(prof?.avatar_url||"")}" placeholder="https://...jpg">
  <label>Email</label><input value="${escapeHTML(currentUser.email)}" disabled>
  <label>Maklumat Pembayaran</label><input id="profPay" value="${escapeHTML(prof?.payment_info||"")}" placeholder="Card **** 1234">
  <button class="main-btn full" onclick="saveProfile()">Save Profile</button>
  <button onclick="logout()" style="background:#ef4444;width:100%;margin-top:10px">🚪 Sign Out</button>
  <div style="text-align:center;margin-top:15px"><button onclick="showPage('settings')" style="background:#0ea5e9">⚙️ Settings →</button> <button onclick="showPage('wishlist')" style="background:#fff;color:#ec4899;border:2px solid #fbcfe8">❤️ Wishlist</button> <button onclick="showPage('notifications')" style="background:#fff;color:#7c3aed;border:2px solid #e9d5ff">🔔 Notifications</button></div></div>`;
}
async function saveProfile(){ const {error}=await db.from("profiles").upsert({id:currentUser.id,full_name:document.getElementById("profName").value,ic_number:document.getElementById("profIC").value,address:document.getElementById("profAddress").value,phone:document.getElementById("profPhone").value,payment_info:document.getElementById("profPay").value,avatar_url:document.getElementById("profAvatar").value}); if(error) return alert(error.message); alert("Profile saved!"); await loadMyProfile(); }
async function renderSettingsPage(){const c=document.getElementById("settingsPage");if(!currentUser){c.innerHTML="<p>Please login.</p>";return;}c.innerHTML=`<div class="profile-card"><h3>⚙️ Setting</h3><p>Logged in as: <b>${escapeHTML(currentUser.email)}</b></p><label>Change Email</label><input id="newEmail" type="email" placeholder="New email"><button onclick="changeEmail()" style="background:#0ea5e9">Update Email</button><label style="margin-top:15px;display:block">Change Password</label><input id="newPass" type="password" placeholder="New password (min 6)"><button onclick="changePassword()" style="background:#0ea5e9">Update Password</button><p style="font-size:13px;color:#888;margin-top:10px">Forgot password? Logout > Login > Forgot password link.</p><button onclick="showPage('profile')" style="background:#fff;color:#7c3aed;border:2px solid #e9d5ff">← Back to Profile</button></div>`;}
async function changeEmail(){const em=document.getElementById("newEmail").value.trim();if(!em) return alert("Masukkan email baru.");const {error}=await db.auth.updateUser({email:em});if(error) return alert(error.message);alert("Check email baru untuk confirm.");}
async function changePassword(){const pw=document.getElementById("newPass").value;if(!pw||pw.length<6) return alert("Password min 6.");const {error}=await db.auth.updateUser({password:pw});if(error) return alert(error.message);alert("Password berjaya ditukar!");}
async function renderPaymentsPage(){const c=document.getElementById("paymentList");if(!currentUser){c.innerHTML="<p>Please login.</p>";return;}const {data}=await db.from("bookings").select("*, attractions(name), payments(*)").eq("user_id",currentUser.id).order("created_at",{ascending:false});const {data:refunds}=await db.from("refund_requests").select("*, bookings(booking_ref)").eq("user_id",currentUser.id).order("created_at",{ascending:false});c.innerHTML=(data||[]).map(b=>`<div class="booking-item"><b>${escapeHTML(b.attractions?.name||"")}</b><p>${escapeHTML(b.booking_ref||("JT-"+b.id))} | ${b.visit_date} | Qty ${b.quantity} | Voucher: ${escapeHTML(b.voucher_code||"None")}</p><p>Paid: RM ${Number(b.total_price).toFixed(2)} via ${escapeHTML(b.payment_method||"Card")} - ${escapeHTML(b.payment_status||"Paid")} | TXN: ${escapeHTML(b.payments?.[0]?.transaction_id||"-")}</p><p>Refund: RM ${Number(b.refund_amount||0).toFixed(2)} - ${escapeHTML(b.refund_status||"None")} | Status: ${statusBadge(b.status)}</p><button onclick="viewTicket(${b.id})" style="background:#0ea5e9">🎟️ View Ticket</button></div>`).join("")||"<div class='empty'>No payments yet.</div>";c.innerHTML+=`<h3 style="margin-top:20px">My Refund Requests</h3>`+(refunds||[]).map(r=>`<div class="booking-item"><b>${escapeHTML(r.bookings?.booking_ref||("JT-"+r.booking_id))}</b> - RM ${Number(r.amount).toFixed(2)} - ${statusBadge(r.status)}<br>Reason: ${escapeHTML(r.reason||"")}<br>Admin Note: ${escapeHTML(r.admin_note||"-")}</div>`).join("")||"<p>No refund requests.</p>";}
async function toggleWishlist(id){if(!currentUser){showAuth();return;}const {data:ex}=await db.from("wishlists").select("*").eq("user_id",currentUser.id).eq("attraction_id",id).single();if(ex){await db.from("wishlists").delete().eq("id",ex.id);alert("Removed from Wishlist ❤️");}else{await db.from("wishlists").insert({user_id:currentUser.id,attraction_id:id});alert("Added to Wishlist ❤️");}renderWishlist();}
async function renderWishlist(){const c=document.getElementById("wishlistList");if(!currentUser){c.innerHTML="<p>Please login.</p>";return;}const {data}=await db.from("wishlists").select("*, attractions(*)").eq("user_id",currentUser.id).order("created_at",{ascending:false});if(!data?.length){c.innerHTML="<div class='empty'>Wishlist kosong. Tekan ❤️ kat attraction untuk save.</div>";return;}c.innerHTML=`<div class="cards">`+data.map(w=>{const p=w.attractions; if(!p) return ""; return `<div class="card"><img src="${escapeHTML(p.image_url)}"><div class="card-body"><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.state)} - RM ${Number(p.price).toFixed(2)}</p><button onclick="openDetail(${p.id})">View</button><button onclick="toggleWishlist(${p.id})" style="background:#fff;color:#ef4444;border:2px solid #fecaca">Remove ❤️</button></div></div>`;}).join("")+`</div>`;}
async function loadNotificationsCount(){if(!currentUser) return;const {data}=await db.from("notifications").select("id").eq("user_id",currentUser.id).eq("is_read",false);document.getElementById("notifCount").textContent=(data||[]).length;}
async function renderNotifications(){const c=document.getElementById("notifList");if(!currentUser){c.innerHTML="<p>Please login.</p>";return;}const {data}=await db.from("notifications").select("*").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(50);c.innerHTML=(data||[]).map(n=>`<div class="booking-item" style="${n.is_read?'opacity:.7':''}"><b>${escapeHTML(n.title||"Notification")}</b><p>${escapeHTML(n.message||"")}</p><p style="font-size:12px;color:#888">${new Date(n.created_at).toLocaleString()}</p>${!n.is_read?`<button onclick="markRead(${n.id})" style="padding:6px 12px;font-size:12px">Mark Read</button>`:""}</div>`).join("")||"<div class='empty'>No notifications.</div>";}
async function markRead(id){await db.from("notifications").update({is_read:true}).eq("id",id);renderNotifications();await loadNotificationsCount();}
async function markAllRead(){await db.from("notifications").update({is_read:true}).eq("user_id",currentUser.id).eq("is_read",false);renderNotifications();await loadNotificationsCount();}
async function submitSupport(){const name=document.getElementById("supName").value.trim();const email=document.getElementById("supEmail").value.trim();const subject=document.getElementById("supSubject").value.trim();const message=document.getElementById("supMsg").value.trim();const type=document.getElementById("supType").value;if(!name||!email||!subject||!message) return alert("Isi semua field.");const {error}=await db.from("support_tickets").insert({user_id:currentUser?.id||null,name,email,subject,message,type,status:"Open"});if(error) return alert(error.message);document.getElementById("supResult").textContent="✅ Submitted! Admin akan reply. Thank you.";document.getElementById("supName").value="";document.getElementById("supSubject").value="";document.getElementById("supMsg").value="";loadMySupport();}
async function loadMySupport(){if(!currentUser) return;const {data}=await db.from("support_tickets").select("*").eq("user_id",currentUser.id).order("created_at",{ascending:false});document.getElementById("mySupportList").innerHTML=(data||[]).map(s=>`<div class="booking-item"><b>${escapeHTML(s.subject)}</b> - ${escapeHTML(s.type)} - ${statusBadge(s.status)}<p>${escapeHTML(s.message)}</p><p><b>Admin Reply:</b> ${escapeHTML(s.admin_reply||"Belum reply - tunggu Admin.")}</p></div>`).join("")||"";}
function openReview(id,name){if(!currentUser){alert("Please login.");showAuth();return;}reviewAttractionId=id;document.getElementById("reviewAttractionName").textContent=name;document.getElementById("reviewComment").value="";document.getElementById("reviewModal").style.display="flex";}
async function submitReview(){const rating=Number(document.getElementById("reviewRating").value);const comment=document.getElementById("reviewComment").value.trim();const {error}=await db.from("reviews").insert({user_id:currentUser.id,attraction_id:reviewAttractionId,rating,comment});if(error) return alert(error.message);const {data:all}=await db.from("reviews").select("rating").eq("attraction_id",reviewAttractionId);if(all?.length){const avg=all.reduce((s,r)=>s+r.rating,0)/all.length;await db.from("attractions").update({rating_avg:avg,total_reviews:all.length}).eq("id",reviewAttractionId);}if(reviewAttractionId){const p=attractions.find(a=>a.id===reviewAttractionId); if(p&&p.owner_id&&p.owner_id!==currentUser.id) await db.from("notifications").insert({user_id:p.owner_id,title:"New Review ⭐",message:`New ${rating}-star review for ${p.name}: ${comment}`,type:"review"});}alert("Review submitted! ⭐");closeModal("reviewModal");await loadAttractions();}
let adminView='dashboard';
function adminSide(view){
  adminView=view;
  document.querySelectorAll('.admin-sidebar a').forEach(a=>a.classList.remove('side-active'));
  const map={dashboard:1,companies:2,attractions:3,bookings:4,payments:5,users:6,vouchers:7,reviews:8,support:9,settings:10,logs:11};
  const links=document.querySelectorAll('.admin-sidebar a');
  if(links[map[view]]) links[map[view]].classList.add('side-active');
  document.getElementById('admin-dashboard-view').style.display=(view==='dashboard')?'block':'none';
  document.getElementById('admin-sub-view').style.display=(view==='dashboard')?'none':'block';
  if(view==='dashboard') return renderAdminPage();
  renderAdminSub(view);
}
function adminSearchGo(){
  const q=document.getElementById("adminSearch").value.trim();
  if(q.length<2) return;
  adminSide('bookings');
  setTimeout(()=>{ const el=document.getElementById("adminBookingSearch"); if(el){ el.value=q; renderAdminBookings(); } },300);
}
async function renderAdminSub(view){
  const box=document.getElementById("adminSubContent");
  box.innerHTML="<p>Loading...</p>";
  if(view==='companies'){
    const {data}=await db.from("companies").select("*").order("created_at",{ascending:false});
    box.innerHTML=`<h3>🏢 All Companies</h3>`+(data||[]).map(c=>`<div class="booking-item"><b>${escapeHTML(c.name)}</b> - ${escapeHTML(c.email)} - ${statusBadge(c.status)}<br><button onclick="adminApproveCompany(${c.id})" style="background:#16a34a">Approve</button> <button onclick="adminRejectCompany(${c.id})" style="background:#ef4444">Reject</button> <button onclick="suspendCompany(${c.id})" style="background:#f97316">Suspend</button></div>`).join("")||"<p>No companies.</p>";
  }
  if(view==='attractions'){
    const {data}=await db.from("attractions").select("*").order("name");
    box.innerHTML=`<h3>🎡 All Attractions</h3><div class="profile-card"><h4>➕ Add New (Auto Approved)</h4><input id="admName2" placeholder="Name *"><input id="admState2" placeholder="State *"><input id="admAddress2" placeholder="Full Address *"><input id="admPrice2" type="number" placeholder="Price RM *"><input id="admImage2" placeholder="Image URL"><input id="admDesc2" placeholder="Description"><button onclick="adminAddAttraction2()">Add Attraction</button></div>`+(data||[]).map(p=>`<div class="booking-item"><b>${escapeHTML(p.name)}</b> - ${escapeHTML(p.state)} - RM ${Number(p.price).toFixed(2)} - ${statusBadge(p.status)}<br><button onclick="openEditAttraction(${p.id})" style="background:#0ea5e9">Edit</button> <button onclick="adminDeleteAttraction(${p.id})" style="background:#ef4444">Delete</button> <button onclick="adminApproveAttraction(${p.id})" style="background:#16a34a">Approve</button></div>`).join("");
  }
  if(view==='bookings'){
    const {data}=await db.from("bookings").select("*, attractions(name)").order("created_at",{ascending:false});
    window._adminBookings=data||[];
    box.innerHTML=`<h3>📋 All Bookings</h3><input id="adminBookingSearch" placeholder="Search Booking Ref - JT-..." oninput="renderAdminBookings()"><div id="adminBookingList"></div>`;
    renderAdminBookings();
  }
  if(view==='payments'){
    const {data}=await db.from("payments").select("*, bookings(booking_ref)").order("created_at",{ascending:false});
    const {data:ref}=await db.from("refund_requests").select("*, bookings(booking_ref)").order("created_at",{ascending:false});
    box.innerHTML=`<h3>💳 Payments</h3>`+(data||[]).map(p=>`<div class="booking-item">${escapeHTML(p.bookings?.booking_ref||"")} - RM ${Number(p.amount).toFixed(2)} - ${p.method} - ${p.status} - ${escapeHTML(p.transaction_id||"")}</div>`).join("")+`<h3>💸 Refunds</h3>`+(ref||[]).map(r=>`<div class="booking-item">${escapeHTML(r.bookings?.booking_ref||"")} - RM ${Number(r.amount).toFixed(2)} - ${statusBadge(r.status)} - ${escapeHTML(r.reason||"")}</div>`).join("");
  }
  if(view==='users'){
    const {data}=await db.from("profiles").select("*").order("created_at",{ascending:false});
    window._adminUsers=data||[]; box.innerHTML=`<h3>👥 Users</h3><input id="adminUserSearch" placeholder="Search user..." oninput="renderAdminUsers()"><div id="adminUserList"></div>`; renderAdminUsers();
  }
  if(view==='vouchers'){
    const {data}=await db.from("promotions").select("*").order("created_at",{ascending:false});
    box.innerHTML=`<h3>🎟️ Vouchers</h3><input id="newVoucherCode" placeholder="Code"><input id="newVoucherTitle" placeholder="Title"><select id="newVoucherType"><option value="percent">% Percent</option><option value="fixed">RM Fixed</option></select><input id="newVoucherValue" type="number" placeholder="Value"><input id="newVoucherMin" type="number" placeholder```js
    box.innerHTML=`<h3>🎟️ Vouchers</h3><input id="newVoucherCode" placeholder="Code"><input id="newVoucherTitle" placeholder="Title"><select id="newVoucherType"><option value="percent">% Percent</option><option value="fixed">RM Fixed</option></select><input id="newVoucherValue" type="number" placeholder="Value"><input id="newVoucherMin" type="number" placeholder="Min Spend"><input id="newVoucherExpiry" type="date"><button onclick="adminAddVoucher()">Add</button>`+(data||[]).map(v=>`<p>🎟️ <b>${v.code}</b> - ${v.discount_value}${v.discount_type==='percent'?'%':' RM'} <button onclick="adminDeleteVoucher('${v.code}')" style="background:#ef4444;padding:4px 10px;font-size:12px">Delete</button></p>`).join("");
  }
  if(view==='reviews'){
    const {data}=await db.from("reviews").select("*, attractions(name)").order("created_at",{ascending:false}).limit(30);
    box.innerHTML=`<h3>⭐ Reviews</h3>`+(data||[]).map(r=>`<div class="booking-item"><b>${escapeHTML(r.attractions?.name||"")}</b> - ${"⭐".repeat(r.rating)}<p>${escapeHTML(r.comment||"")}</p><button onclick="deleteReview(${r.id})" style="background:#ef4444">Delete</button></div>`).join("");
  }
  if(view==='support'){
    const {data}=await db.from("support_tickets").select("*").order("created_at",{ascending:false});
    box.innerHTML=`<h3>📩 Support</h3>`+(data||[]).map(s=>`<div class="booking-item"><b>${escapeHTML(s.subject)}</b> - ${statusBadge(s.status)}<p>${escapeHTML(s.message)}</p><input id="reply-${s.id}" placeholder="Reply..."><button onclick="replySupport(${s.id})">Reply</button> <button onclick="closeSupport(${s.id})" style="background:#16a34a">Resolve</button></div>`).join("");
  }
  if(view==='settings'){
    const {data}=await db.from("website_settings").select("*").eq("id",1).single();
    box.innerHTML=`<h3>⚙️ Website Settings</h3><div class="profile-card"><input id="setSiteName" value="${escapeHTML(data?.site_name||"")}" placeholder="Site Name"><input id="setContactEmail" value="${escapeHTML(data?.contact_email||"")}" placeholder="Contact Email"><input id="setContactPhone" value="${escapeHTML(data?.contact_phone||"")}" placeholder="Phone"><input id="setPolicy" value="${escapeHTML(data?.booking_policy||"")}" placeholder="Booking Policy"><button onclick="saveWebsiteSettings()">Save</button></div>`;
  }
  if(view==='logs'){
    const {data}=await db.from("activity_logs").select("*").order("created_at",{ascending:false}).limit(50);
    box.innerHTML=`<h3>📜 Activity Log</h3>`+(data||[]).map(l=>`<p style="font-size:13px">${new Date(l.created_at).toLocaleString()} - <b>${escapeHTML(l.action)}</b> - ${escapeHTML(l.details||"")}</p>`).join("");
  }
}
async function adminAddAttraction2(){
  const name=document.getElementById("admName2").value.trim(); const price=Number(document.getElementById("admPrice2").value);
  if(!name||!price) return alert("Isi Name & Price");
  await db.from("attractions").insert({name,state:document.getElementById("admState2").value||"Selangor",address:document.getElementById("admAddress2").value||"",price,image_url:document.getElementById("admImage2").value||"https://placehold.co/600x400?text=JomTicket",description:document.getElementById("admDesc2").value||"",owner_id:currentUser.id,status:'Approved'});
  alert("Added!"); renderAdminSub('attractions'); await loadAttractions();
}
async function renderAdminPage(){
  if(!myProfile||myProfile.role!=='admin'){document.getElementById("admin-dashboard-view").innerHTML="<p>Admin only.</p>";return;}
  document.getElementById('admin-dashboard-view').style.display='block';
  document.getElementById('admin-sub-view').style.display='none';
  const {data:places}=await db.from("attractions").select("*").order("name");
  const {data:books}=await db.from("bookings").select("*, attractions(name)").order("created_at",{ascending:false});
  const {data:users}=await db.from("profiles").select("*");
  const {data:companies}=await db.from("companies").select("*").order("created_at",{ascending:false});
  const {data:refunds}=await db.from("refund_requests").select("*, bookings(booking_ref)").order("created_at",{ascending:false});
  const revenue=(books||[]).filter(b=>b.status!=='Cancelled'&&b.status!=='Refunded').reduce((s,b)=>s+Number(b.total_price),0);
  const ticketsSold=(books||[]).filter(b=>b.status!=='Cancelled').reduce((s,b)=>s+Number(b.quantity),0);
  const now=new Date(); const thirtyAgo=new Date(now.getTime()-30*24*60*60*1000);
  const newUsers=(users||[]).filter(u=>new Date(u.created_at)>=thirtyAgo).length;
  const returningUsers=(users||[]).length-newUsers;
  const totalUsers=(users||[]).length||1;
  document.getElementById("aUsers").textContent=totalUsers;
  document.getElementById("aBookings").textContent=(books||[]).length;
  document.getElementById("aTickets").textContent=ticketsSold;
  document.getElementById("aNewUsers").textContent=newUsers;
  document.getElementById("aActiveUsers").textContent=(users||[]).filter(u=>u.is_active!==false).length+" ↗";
  document.getElementById("aSessions").textContent=(books||[]).length*3;
  document.getElementById("aPageViews").textContent=(books||[]).length*5+totalUsers*2;
  document.getElementById("aAvgDuration").textContent="46s";
  document.getElementById("aAvgValue").textContent="RM "+((books||[]).length? (revenue/(books||[]).length).toFixed(2):"0.00");
  const pendComp=(companies||[]).filter(c=>c.status==='Pending Approval').length;
  const pendAttr=(places||[]).filter(p=>p.status==='Pending Approval').length;
  const pendRef=(refunds||[]).filter(r=>r.status==='Pending').length;
  document.getElementById("aPendingTotal").textContent=pendComp+pendAttr+pendRef;
  document.getElementById("aPendingDetail").textContent=`${pendComp} Companies + ${pendAttr} Attractions + ${pendRef} Refunds`;
  document.getElementById("aNotifBadge").textContent=pendComp+pendAttr+pendRef;
  document.getElementById("aNewVsTotal").textContent=totalUsers;
  document.getElementById("aNewCount").textContent=newUsers+" ("+Math.round(newUsers/totalUsers*100)+"%)";
  document.getElementById("aReturnCount").textContent=returningUsers+" ("+Math.round(returningUsers/totalUsers*100)+"%)";
  document.getElementById("donutNew").setAttribute("stroke-dashoffset", 301-(301*newUsers/totalUsers));
  document.getElementById("aDeviceTotal").textContent=(books||[]).length||totalUsers;
  document.getElementById("aDesktopPct").textContent="40%"; document.getElementById("aTabletPct").textContent="10%"; document.getElementById("aMobilePct").textContent="50%";
  const stateCount={}; (places||[]).forEach(p=>{ stateCount[p.state||"Selangor"]=(stateCount[p.state||"Selangor"]||0)+1; });
  const topStates=Object.entries(stateCount).sort((a,b)=>b[1]-a[1]).slice(0,5);
  document.getElementById("topStatesList").innerHTML=topStates.map(([s,c])=>`<div class="admin-tr"><span>${s}</span><b>${c}</b></div>`).join("")||"<div class='admin-tr'><span>No data</span><b>0</b></div>";
  document.getElementById("userByStateList").innerHTML=topStates.map(([s,c])=>`<div class="admin-tr"><span>📍 ${s}</span><b>${c} attractions</b></div>`).join("")||"<p>No data.</p>";
  renderChart('monthly', books);
  try{
    const ctx=document.getElementById("userMinuteChart");
    if(ctx){ if(window._miniChart) window._miniChart.destroy(); window._miniChart=new Chart(ctx,{type:'bar',data:{labels:["1","2","3","4","5","6","7","8"],datasets:[{label:'Users',data:[5,8,6,10,7,12,9,14],backgroundColor:'#7c3aed'}]},options:{plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}}); }
  }catch(e){}
  document.getElementById("adminCompanyPending").innerHTML=(companies||[]).filter(c=>c.status==='Pending Approval').map(c=>`<div class="booking-item"><b>${escapeHTML(c.name)}</b> - ${escapeHTML(c.email)}<br><button onclick="adminApproveCompany(${c.id})" style="background:#16a34a">✅ Approve</button> <button onclick="adminRejectCompany(${c.id})" style="background:#ef4444">❌ Reject</button></div>`).join("")||"<p>No pending companies 🎉</p>";
  document.getElementById("adminAttractionPending").innerHTML=(places||[]).filter(p=>p.status==='Pending Approval').map(p=>`<div class="booking-item"><b>${escapeHTML(p.name)}</b> - ${escapeHTML(p.state)} - RM ${Number(p.price).toFixed(2)}<br><button onclick="adminApproveAttraction(${p.id})" style="background:#16a34a">✅ Approve</button> <button onclick="adminRejectAttraction(${p.id})" style="background:#ef4444">❌ Reject</button></div>`).join("")||"<p>No pending attractions 🎉</p>";
  document.getElementById("adminRefundList").innerHTML=(refunds||[]).filter(r=>r.status==='Pending').map(r=>`<div class="booking-item"><b>${escapeHTML(r.bookings?.booking_ref||"")}</b> - RM ${Number(r.amount).toFixed(2)}<br><button onclick="adminApproveRefund(${r.id},${r.booking_id},${r.amount})" style="background:#16a34a">✅ Approve</button> <button onclick="adminRejectRefund(${r.id},${r.booking_id})" style="background:#ef4444">❌ Reject</button></div>`).join("")||"<p>No pending refunds 🎉</p>";
  window._adminBookings=books; window._adminUsers=users;
}
function renderAdminUsers(){
  const q=(document.getElementById("adminUserSearch")?.value||"").toLowerCase();
  const all=window._adminUsers||[];
  const f=all.filter(u=>!q||(u.full_name||"").toLowerCase().includes(q)||u.id.toLowerCase().includes(q));
  const el=document.getElementById("adminUserList"); if(!el) return;
  el.innerHTML=f.map(u=>`<div class="booking-item"><b>${escapeHTML(u.full_name||"User")}</b> - ${u.id} - Role: ${escapeHTML(u.role)} - ${u.is_active?"✅ Active":"❌ Deactivated"}<br><button onclick="changeUserRole('${u.id}')" style="background:#0ea5e9;padding:6px 12px;font-size:12px">Change Role</button> <button onclick="toggleUserActive('${u.id}',${!u.is_active})" style="background:#f97316;padding:6px 12px;font-size:12px">${u.is_active?"Deactivate":"Activate"}</button></div>`).join("")||"<p>No users.</p>";
}
function renderAdminBookings(){
  const q=(document.getElementById("adminBookingSearch")?.value||"").toUpperCase();
  let list=window._adminBookings||[];
  if(q) list=list.filter(b=>(b.booking_ref||"").toUpperCase().includes(q));
  const el=document.getElementById("adminBookingList"); if(!el) return;
  el.innerHTML=list.map(b=>`<div class="booking-item"><b>${escapeHTML(b.attractions?.name||"")}</b> | ${escapeHTML(b.booking_ref||("JT-"+b.id))} | ${b.visit_date} | Qty ${b.quantity} | RM ${Number(b.total_price).toFixed(2)} | ${statusBadge(b.status)} <button onclick="adminCancelBooking(${b.id})" style="background:#ef4444;padding:6px 12px;font-size:12px">Cancel</button></div>`).join("")||"<p>No bookings.</p>";
}
async function renderChart(period, books){
  let data=books; if(!data){const {data:b}=await db.from("bookings").select("*").order("created_at",{ascending:false}); data=b||[];}
  let labels=[], values=[];
  if(period==='daily'){labels=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];values=[0,0,0,0,0,0,0];data.forEach(b=>{const d=new Date(b.created_at).getDay();const idx=(d+6)%7;values[idx]+=Number(b.total_price);});}
  if(period==='weekly'){labels=["Week 1","Week 2","Week 3","Week 4"];values=[0,0,0,0];data.forEach(b=>{const d=new Date(b.created_at).getDate();values[Math.min(3,Math.floor((d-1)/7))]+=Number(b.total_price);});}
  if(period==='monthly'){labels=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];values=new Array(12).fill(0);data.forEach(b=>{values[new Date(b.created_at).getMonth()]+=Number(b.total_price);});}
  if(period==='yearly'){labels=["2024","2025","2026"];values=[0,0,0];data.forEach(b=>{const y=new Date(b.created_at).getFullYear();if(y>=2024&&y<=2026) values[y-2024]+=Number(b.total_price);});}
  const ctx=document.getElementById("salesChart"); if(!ctx) return;
  if(chartInstance) chartInstance.destroy();
  chartInstance=new Chart(ctx,{type:'bar',data:{labels:labels,datasets:[{label:'Revenue RM',data:values,backgroundColor:'#7c3aed'}]},options:{plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}});
}
async function exportCSV(){const {data}=await db.from("bookings").select("booking_ref,visit_date,total_price,status,payment_method").order("created_at",{ascending:false});let csv="Booking Ref,Visit Date,Total,Status,Payment\n"+(data||[]).map(b=>`${b.booking_ref},${b.visit_date},${b.total_price},${b.status},${b.payment_method}`).join("\n");let a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="jomticket-bookings.csv";a.click();alert("CSV Downloaded!");}
function exportPDF(){window.print();alert("Use Print > Save as PDF untuk export report.");}
async function adminApproveCompany(id){if(!confirm("Approve company?"))return;await db.from("companies").update({status:'Approved',reject_reason:''}).eq("id",id);const {data:c}=await db.from("companies").select("*").eq("id",id).single();if(c) await db.from("notifications").insert({user_id:c.owner_id,title:"Company Approved ✅",message:`Company ${c.name} approved! You can now access Company Dashboard.`,type:"company"});await logActivity("Approve Company",`Company ID ${id}`);alert("Approved!");renderAdminPage();}
async function adminRejectCompany(id){const r=prompt("Reject reason:")||"Rejected by Admin";await db.from("companies").update({status:'Rejected',reject_reason:r}).eq("id",id);await logActivity("Reject Company",`Company ID ${id} - ${r}`);alert("Rejected.");renderAdminPage();}
async function adminRevisionCompany(id){await db.from("companies").update({status:'Pending Approval',reject_reason:'Please revise documents / info'}).eq("id",id);alert("Revision requested.");renderAdminPage();}
async function suspendCompany(id){await db.from("companies").update({status:'Suspended'}).eq("id",id);alert("Suspended.");renderAdminPage();}
async function adminApproveAttraction(id){await db.from("attractions").update({status:'Approved',reject_reason:''}).eq("id",id);await logActivity("Approve Attraction",`Attraction ID ${id}`);alert("Approved! Now visible to public ✅");renderAdminPage();await loadAttractions();}
async function adminRejectAttraction(id){const r=prompt("Reject reason:")||"Rejected by Admin";await db.from("attractions").update({status:'Rejected',reject_reason:r}).eq("id",id);await logActivity("Reject Attraction",`Attraction ${id} - ${r}`);alert("Rejected.");renderAdminPage();await loadAttractions();}
async function adminRevisionAttraction(id){const r=prompt("What to revise?")||"Please revise info / images";await db.from("attractions").update({status:'Revision Required',reject_reason:r}).eq("id",id);alert("Revision requested.");renderAdminPage();}
async function adminApproveRefund(refundId,bookingId,amount){await db.from("refund_requests").update({status:'Approved',admin_note:'Approved by Admin'}).eq("id",refundId);await db.from("bookings").update({status:'Refunded',refund_status:'Refunded',refund_amount:amount}).eq("id",bookingId);const {data:b}=await db.from("bookings").select("*").eq("id",bookingId).single();if(b) await db.from("notifications").insert({user_id:b.user_id,title:"Refund Approved 💸",message:`Refund RM ${Number(amount).toFixed(2)} approved for ${b.booking_ref}.`,type:"refund",booking_id:bookingId});alert("Refund Approved!");renderAdminPage();}
async function adminRejectRefund(refundId,bookingId){const note=prompt("Reject reason:")||"Rejected";await db.from("refund_requests").update({status:'Rejected',admin_note:note}).eq("id",refundId);await db.from("bookings").update({refund_status:'Rejected'}).eq("id",bookingId);alert("Refund Rejected.");renderAdminPage();}
async function adminCancelBooking(id){if(!confirm("Cancel this booking?"))return;await db.from("bookings").update({status:'Cancelled'}).eq("id",id);alert("Cancelled.");renderAdminPage();}
async function changeUserRole(userId){const role=prompt("New role? user / company / admin","user");if(!["user","company","admin"].includes(role)) return alert("Invalid role");await db.from("profiles").update({role}).eq("id",userId);await logActivity("Change User Role",`User ${userId} -> ${role}`);alert("Role updated.");renderAdminPage();}
async function toggleUserActive(userId,active){await db.from("profiles").update({is_active:active}).eq("id",userId);alert(active?"Activated":"Deactivated.");renderAdminPage();}
async function reportReview(id){await db.from("reviews").update({is_reported:true}).eq("id",id);alert("Reported.");renderAdminPage();}
async function replySupport(id){const reply=document.getElementById("reply-"+id).value.trim();if(!reply) return alert("Isi reply.");await db.from("support_tickets").update({admin_reply:reply,status:"In Progress"}).eq("id",id);alert("Replied.");renderAdminPage();}
async function closeSupport(id){await db.from("support_tickets").update({status:"Resolved"}).eq("id",id);alert("Resolved.");renderAdminPage();}
async function saveWebsiteSettings(){const {error}=await db.from("website_settings").upsert({id:1,site_name:document.getElementById("setSiteName").value,contact_email:document.getElementById("setContactEmail").value,contact_phone:document.getElementById("setContactPhone").value,booking_policy:document.getElementById("setPolicy").value});if(error) return alert(error.message);alert("Settings saved!");}
async function adminAddAttraction(){const name=document.getElementById("admName")?.value?.trim()||document.getElementById("admName2")?.value?.trim();const price=Number(document.getElementById("admPrice")?.value||document.getElementById("admPrice2")?.value||0);if(!name||!price) return alert("Isi Name & Price.");const {error}=await db.from("attractions").insert({name,category:document.getElementById("admCategory")?.value||"Nature",state:document.getElementById("admState")?.value||document.getElementById("admState2")?.value||"Selangor",location:document.getElementById("admLocation")?.value||"Malaysia",address:document.getElementById("admAddress")?.value||document.getElementById("admAddress2")?.value||"",price,image_url:document.getElementById("admImage")?.value||document.getElementById("admImage2")?.value||"https://placehold.co/600x400?text=JomTicket",description:document.getElementById("admDesc")?.value||document.getElementById("admDesc2")?.value||"",operating_hours:document.getElementById("admHours")?.value||"9:00 AM - 6:00 PM",contact_info:document.getElementById("admContact")?.value||"",facilities:document.getElementById("admFacilities")?.value||"Parking, Toilet, Surau, Cafe",owner_id:currentUser.id,status:'Approved'});if(error) return alert(error.message);await logActivity("Admin Add Attraction",name);alert("Added & Approved!");renderAdminPage();await loadAttractions();}
async function adminDeleteAttraction(id){if(!confirm("Delete?"))return;await db.from("attractions").delete().eq("id",id);await logActivity("Delete Attraction",`ID ${id}`);renderAdminPage();renderCompanyPage();await loadAttractions();}
async function adminAddVoucher(){const code=document.getElementById("newVoucherCode").value.trim().toUpperCase();const title=document.getElementById("newVoucherTitle")?.value?.trim()||code;const type=document.getElementById("newVoucherType")?.value||"percent";const val=Number(document.getElementById("newVoucherValue")?.value||0);const min=Number(document.getElementById("newVoucherMin")?.value||0);const exp=document.getElementById("newVoucherExpiry")?.value||null;if(!code||!val) return alert("Isi code & value.");const {error}=await db.from("promotions").insert({code,title,discount_type:type,discount_value:val,min_spend:min,expiry_date:exp,active:true});if(error) return alert(error.message);alert("Promotion added!");renderAdminPage();}
async function adminDeleteVoucher(code){if(!confirm("Delete "+code+"?"))return;await db.from("promotions").delete().eq("code",code);renderAdminPage();}
async function toggleVoucher(code,active){await db.from("promotions").update({active}).eq("code",code);renderAdminPage();}
async function openEditAttraction(id){const {data:p}=await db.from("attractions").select("*").eq("id",id).single();if(!p) return alert("Not found");if(myProfile?.role!=='admin'&&p.owner_id!==currentUser.id) return alert("Only own attraction.");document.getElementById("editId").value=p.id;document.getElementById("editName").value=p.name||"";document.getElementById("editCategory").value=p.category||"";document.getElementById("editState").value=p.state||"";document.getElementById("editLocation").value=p.location||"";document.getElementById("editAddress").value=p.address||"";document.getElementById("editPrice").value=p.price||0;document.getElementById("editImage").value=p.image_url||"";document.getElementById("editHours").value=p.operating_hours||"";document.getElementById("editContact").value=p.contact_info||"";document.getElementById("editFacilities").value=p.facilities||"";document.getElementById("editDesc").value=p.description||"";document.getElementById("editMsg").textContent="";document.getElementById("editModal").style.display="flex";}
async function saveEditAttraction(){const id=Number(document.getElementById("editId").value);const payload={name:document.getElementById("editName").value.trim(),category:document.getElementById("editCategory").value,state:document.getElementById("editState").value,location:document.getElementById("editLocation").value,address:document.getElementById("editAddress").value,price:Number(document.getElementById("editPrice").value),image_url:document.getElementById("editImage").value,operating_hours:document.getElementById("editHours").value,contact_info:document.getElementById("editContact").value,facilities:document.getElementById("editFacilities").value,description:document.getElementById("editDesc").value};if(!payload.name||!payload.price) return alert("Isi Name & Price.");if(myProfile?.role==='company') payload.status='Pending Approval';const {error}=await db.from("attractions").update(payload).eq("id",id);if(error){document.getElementById("editMsg").textContent=error.message;return;}alert(myProfile?.role==='company'?"Saved! Pending Approval Admin balik.":"Saved!");closeModal("editModal");renderAdminPage();renderCompanyPage();await loadAttractions();}
async function renderCompanyPage(){
  if(!myProfile||myProfile.role!=='company'){const el=document.getElementById("companyAttractionList"); if(el) el.innerHTML="<p>Company only.</p>";return;}
  await loadMyProfile();
  const comp=myCompany;
  document.getElementById("companySubtitle").textContent="Company: "+(comp?.name||myProfile.company_name||"My Company")+" - Status: "+(comp?.status||"Pending Approval");
  if(!comp || comp.status!=='Approved'){
    document.getElementById("companyPendingBox").innerHTML=`<div class="profile-card" style="border:2px dashed #facc15;background:#fefce8"><h3>🕐 ${comp?.status==='Rejected'?"Company Rejected ❌":comp?.status==='Suspended'?"Company Suspended ❌":"Pending Approval 🕐"}</h3><p>${comp?.status==='Rejected'?"Reason: "+escapeHTML(comp.reject_reason||"")+"<br>Contact Admin untuk appeal.":"Company dah register, tapi Admin belum Approve lagi. Kau belum boleh add attraction / masuk Dashboard."}</p><p>Status: ${statusBadge(comp?.status||"Pending Approval")}</p></div>`;
    document.getElementById("companyMain").style.display="none"; return;
  }
  document.getElementById("companyPendingBox").innerHTML=`<div class="profile-card" style="border:2px solid #dcfce7"><p>✅ Company Approved - Boleh add & manage attraction kau.</p></div>`;
  document.getElementById("companyMain").style.display="block";
  const {data:places}=await db.from("attractions").select("*").eq("owner_id",currentUser.id).order("created_at",{ascending:false});
  const ids=(places||[]).map(p=>p.id);
  const {data:books}=await db.from("bookings").select("*, attractions(name), profiles(full_name)").in("attraction_id", ids.length?ids:[0]).order("created_at",{ascending:false});
  const revenue=(books||[]).filter(b=>b.status!=='Cancelled'&&b.status!=='Refunded').reduce((s,b)=>s+Number(b.total_price),0);
  const ticketsSold=(books||[]).filter(b=>b.status!=='Cancelled').reduce((s,b)=>s+Number(b.quantity),0);
  document.getElementById("cPlaces").textContent=(places||[]).filter(p=>p.status==='Approved').length;
  document.getElementById("cBookings").textContent=(books||[]).length;
  document.getElementById("cTickets").textContent=ticketsSold;
  document.getElementById("cRevenue").textContent="RM "+revenue.toFixed(2);
  document.getElementById("cPending").textContent=(places||[]).filter(p=>p.status==='Pending Approval').length;
  try{
    const ctx=document.getElementById("companyChart"); if(ctx){
      if(compChartInstance) compChartInstance.destroy();
      let vals=new Array(12).fill(0); (books||[]).forEach(b=>{ vals[new Date(b.created_at).getMonth()]+=Number(b.total_price); });
      compChartInstance=new Chart(ctx,{type:'line',data:{labels:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],datasets:[{label:'Revenue RM',data:vals,borderColor:'#0ea5e9',backgroundColor:'#e0f2fe',fill:true}]},options:{plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}});
    }
  }catch(e){}
  if(comp){ document.getElementById("compProfileName").value=comp.name||""; document.getElementById("compProfileSSM").value=comp.ssm_number||""; document.getElementById("compProfilePerson").value=comp.contact_person||""; document.getElementById("compProfilePhone").value=comp.phone||""; document.getElementById("compProfileEmail").value=comp.email||""; document.getElementById("compProfileAddress").value=comp.address||""; document.getElementById("compProfileLogo").value=comp.logo_url||""; document.getElementById("compProfileDesc").value=comp.description||""; }
  document.getElementById("ticketAttrSelect").innerHTML=(places||[]).map(p=>`<option value="${p.id}">${escapeHTML(p.name)}</option>`).join("")||"<option value=''>No attraction yet</option>";
  document.getElementById("companyAttractionList").innerHTML=(places||[]).map(p=>`<div class="booking-item"><b>${escapeHTML(p.name)}</b> - ${escapeHTML(p.state)} - RM ${Number(p.price).toFixed(2)} - ${statusBadge(p.status)}<br><span style="font-size:13px">${escapeHTML(p.address||"")} | 🕐 ${escapeHTML(p.operating_hours||"")} | 📞 ${escapeHTML(p.contact_info||"")}</span>${p.status==='Rejected'||p.status==='Revision Required'?`<br><span style="font-size:12px;color:#991b1b">Note: ${escapeHTML(p.reject_reason||"")}</span>`:""}<br><button onclick="openEditAttraction(${p.id})" style="background:#0ea5e9">✏️ Edit</button> <button onclick="adminDeleteAttraction(${p.id})" style="background:#ef4444">Delete</button> <button onclick="openDetail(${p.id})" style="background:#fff;color:#7c3aed;border:2px solid #e9d5ff">View</button></div>`).join("")||"<div class='empty'>No places yet. Add one above - Pending Approval Admin dulu.</div>";
  compBookingsCache=books||[];
  await renderCompanyManageCard(places, books);
  renderCompanyBookingsTable();
  const {data:revs}=await db.from("reviews").select("*, attractions(name)").in("attraction_id", ids.length?ids:[0]).order("created_at",{ascending:false});
  document.getElementById("companyReviewList").innerHTML=(revs||[]).map(r=>`<div class="booking-item"><b>${escapeHTML(r.attractions?.name||"")}</b> - ${"⭐".repeat(r.rating)}<p>${escapeHTML(r.comment||"")}</p></div>`).join("")||"<div class='empty'>No reviews yet.</div>";
  await loadMyTicketList(); await loadMyPromoList();
}
function companyTab(tab, btn){
  companyCurrentTab=tab;
  document.querySelectorAll('.manage-tabs button').forEach(b=>b.classList.remove('tab-active'));
  if(btn) btn.classList.add('tab-active');
  ['bookings','waitlist','messages','promote','leads'].forEach(t=>{ const el=document.getElementById('companyTab-'+t); if(el) el.style.display=(t===tab)?'block':'none'; });
  if(tab==='waitlist') renderCompanyWaitlist();
  if(tab==='messages') renderCompanyMessages();
  if(tab==='leads') renderCompanyLeads();
}
function companyManageChange(){ const id=Number(document.getElementById('compManageSelect').value); compManageAttractionId=id; renderCompanyBookingsTable(); }
async function renderCompanyManageCard(places, books){
  const sel=document.getElementById('compManageSelect'); if(!sel) return;
  sel.innerHTML=(places||[]).map(p=>`<option value="${p.id}" ${p.id===compManageAttractionId?'selected':''}>${escapeHTML(p.name)} - ${escapeHTML(p.state)}</option>`).join("")||"<option value=''>No attraction</option>";
  if(!compManageAttractionId && places?.length) compManageAttractionId=places[0].id;
  const cur=(places||[]).find(p=>Number(p.id)===Number(compManageAttractionId))||places?.[0];
  if(cur){ document.getElementById('compManageImg').src=cur.image_url||"https://placehold.co/600x400?text=JomTicket"; document.getElementById('compManageName').textContent=cur.name; document.getElementById('compManageMeta').textContent=`${cur.location||""}, ${cur.state||""} • ${cur.operating_hours||""} • ${cur.status||""}`; sel.value=cur.id; }
  const filtered=(books||[]).filter(b=> !compManageAttractionId || Number(b.attraction_id)===Number(compManageAttractionId));
  const total=filtered.reduce((s,b)=>s+Number(b.total_price),0);
  const paid=filtered.filter(b=>b.status!=='Cancelled'&&b.status!=='Refunded').reduce((s,b)=>s+Number(b.total_price),0);
  document.getElementById('compTotalAmount').textContent="RM "+total.toFixed(2);
  document.getElementById('compAmountPaid').textContent="RM "+paid.toFixed(2);
  document.getElementById('compAmountPending').textContent="RM "+(total-paid).toFixed(2);
  document.getElementById('tabBookingsCount').textContent=filtered.length;
  document.getElementById('tabWaitlistCount').textContent=(books||[]).filter(b=>b.status==='Cancelled'||b.status==='Refunded').length;
}
function renderCompanyBookingsTable(){
  const body=document.getElementById('companyBookingTableBody'); if(!body) return;
  const q=(document.getElementById('compBookingSearch')?.value||"").toLowerCase();
  const statusF=document.getElementById('compFilterStatus')?.value||"";
  let list=(compBookingsCache||[]).filter(b=> !compManageAttractionId || Number(b.attraction_id)===Number(compManageAttractionId));
  if(statusF) list=list.filter(b=>b.status===statusF);
  if(q) list=list.filter(b=> (b.booking_ref||"").toLowerCase().includes(q) || (b.attractions?.name||"").toLowerCase().includes(q) || (b.visit_date||"").includes(q));
  if(!list.length){ body.innerHTML=`<tr><td colspan="8" style="text-align:center;padding:25px;color:#888">No bookings for this attraction yet.<br>Share link attraction kau untuk dapat booking.</td></tr>`; return; }
  body.innerHTML=list.map(b=>{
    const buyerName=b.profiles?.full_name || "Customer";
    const initial=(buyerName[0]||"C").toUpperCase();
    return `<tr><td><input type="checkbox" class="comp-check" value="${b.id}"></td><td><span class="buyer-avatar">${initial}</span><b>${escapeHTML(buyerName)}</b><br><span style="font-size:12px;color:#888">${escapeHTML(b.booking_ref||("JT-"+b.id))}</span></td><td>${b.quantity} going</td><td>${b.voucher_code ? `Voucher ${escapeHTML(b.voucher_code)}` : "Standard"}</td><td><span style="color:#666">RM 0.00 due</span><br><span style="color:#16a34a;font-weight:700">RM ${Number(b.total_price).toFixed(2)} paid</span><br><span style="font-size:12px">${statusBadge(b.status)}</span></td><td>📝 ${b.status==='Completed'?"✅ Signed":"⏳ Pending"}</td><td>${b.visit_date}</td><td><button onclick="viewTicket(${b.id})" style="padding:6px 10px;font-size:12px">View</button></td></tr>`;
  }).join("");
}
function toggleAllCompanyBookings(cb){ document.querySelectorAll('.comp-check').forEach(c=>c.checked=cb.checked); }
async function companyBulkAction(){
  const checked=[...document.querySelectorAll('.comp-check:checked')].map(c=>Number(c.value));
  if(!checked.length) return alert("Tick dulu booking yang nak buat Bulk Action.");
  const act=prompt("Bulk Action? Taip: COMPLETE / CANCEL");
  if(!act) return;
  if(act.toUpperCase()==='COMPLETE'){ await db.from("bookings").update({status:'Completed'}).in("id",checked); alert("Bulk Completed!"); }
  if(act.toUpperCase()==='CANCEL'){ await db.from("bookings").update({status:'Cancelled'}).in("id",checked); alert("Bulk Cancelled!"); }
  renderCompanyPage();
}
async function companyAddParticipant(){
  if(!compManageAttractionId) return alert("Pilih attraction dulu kat atas.");
  const name=prompt("Buyer Name:"); if(!name) return;
  const qty=Number(prompt("Quantity (1-20):","2")||2);
  const date=prompt("Visit Date (YYYY-MM-DD):", new Date().toLocaleDateString("en-CA")); if(!date) return;
  const {data:attr}=await db.from("attractions").select("*").eq("id",compManageAttractionId).single();
  const total=Number(attr.price)*qty;
  const ref="JT-"+Math.floor(100000+Math.random()*900000)+"-"+Date.now().toString().slice(-4);
  const {data:bk, error}=await db.from("bookings").insert({booking_ref:ref,user_id:currentUser.id,attraction_id:compManageAttractionId,quantity:qty,visit_date:date,total_price:total,subtotal:total,status:'Confirmed',payment_status:'Paid',payment_method:'Manual - Company'}).select().single();
  if(error) return alert(error.message);
  await db.from("booking_items").insert({booking_id:bk.id,ticket_name:"Manual - "+name,quantity:qty,unit_price:Number(attr.price),total_price:total});
  await db.from("payments").insert({booking_id:bk.id,user_id:currentUser.id,amount:total,method:"Manual - Company",status:'Paid',transaction_id:"MANUAL-"+Date.now()});
  alert(`Participant added! ✅\nBuyer: ${name}\nRef: ${ref}\nTotal: RM ${total.toFixed(2)}`);
  renderCompanyPage();
}
function downloadCompanyFiles(){
  if(!compBookingsCache.length) return alert("No bookings to download.");
  let txt="JomTicket - Company Bookings\n\n"+compBookingsCache.map(b=>`Ref: ${b.booking_ref} | ${b.attractions?.name||""} | ${b.visit_date} | Qty ${b.quantity} | RM ${b.total_price} | ${b.status}`).join("\n");
  let a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([txt],{type:"text/plain"})); a.download="jomticket-company-bookings.txt"; a.click();
  alert("Downloaded all files (TXT)!");
}
function exportCompanyExcel(){
  if(!compBookingsCache.length) return alert("No bookings to export.");
  let csv="Buyer,Booking Ref,Attraction,Visit Date,Quantity,Total,Status,Payment\n"+compBookingsCache.map(b=>`${b.user_id},${b.booking_ref},${b.attractions?.name||""},${b.visit_date},${b.quantity},${b.total_price},${b.status},${b.payment_method}`).join("\n");
  let a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"})); a.download="jomticket-company-bookings.csv"; a.click();
  alert("Excel (CSV) Downloaded! Boleh buka kat Excel.");
}
async function renderCompanyWaitlist(){
  const list=(compBookingsCache||[]).filter(b=>b.status==='Cancelled'||b.status==='Refunded');
  document.getElementById('companyWaitlistList').innerHTML=list.length? list.map(b=>`<div class="booking-item"><b>${escapeHTML(b.booking_ref||"")}</b> - ${escapeHTML(b.attractions?.name||"")} - ${b.visit_date} - Qty ${b.quantity} - ${statusBadge(b.status)}</div>`).join("") : "<p>No waitlist. Semua booking masih active. 🎉</p>";
}
async function renderCompanyMessages(){
  const {data}=await db.from("support_tickets").select("*").order("created_at",{ascending:false}).limit(10);
  document.getElementById('companyMessageList').innerHTML=(data||[]).map(s=>`<div class="booking-item"><b>${escapeHTML(s.subject)}</b> - ${escapeHTML(s.name)} (${escapeHTML(s.email)})<p>${escapeHTML(s.message)}</p><p style="font-size:12px">Status: ${statusBadge(s.status)} | Admin Reply: ${escapeHTML(s.admin_reply||"-")}</p></div>`).join("")||"<p>No messages.</p>";
}
async function companySendMessage(){
  const msg=document.getElementById('compMsgInput').value.trim(); if(!msg) return alert("Isi message.");
  await db.from("support_tickets").insert({user_id:currentUser.id,name:myCompany?.name||"Company",email:myCompany?.email||currentUser.email,subject:"Company Message",message:msg,type:"Enquiry",status:"Open"});
  document.getElementById('compMsgInput').value=""; alert("Message sent!"); renderCompanyMessages();
}
async function renderCompanyLeads(){
  const ids=(compBookingsCache||[]).map(b=>b.attraction_id);
  const {data:wish}=await db.from("wishlists").select("*, attractions(name)").in("attraction_id", ids.length?ids:[0]).limit(20);
  const {data:revs}=await db.from("reviews").select("*, attractions(name)").in("attraction_id", ids.length?ids:[0]).limit(20);
  document.getElementById('companyLeadsList').innerHTML=`<h4>❤️ Wishlist Leads (${(wish||[]).length})</h4>`+(wish||[]).map(w=>`<div class="booking-item">❤️ User wishlist <b>${escapeHTML(w.attractions?.name||"")}</b> - ${new Date(w.created_at).toLocaleDateString()}</div>`).join("")+`<h4 style="margin-top:15px">⭐ Review Leads (${(revs||[]).length})</h4>`+(revs||[]).map(r=>`<div class="booking-item">⭐ ${r.rating} star - ${escapeHTML(r.comment||"")} - <b>${escapeHTML(r.attractions?.name||"")}</b></div>`).join("")||"<p>No leads yet.</p>";
}
async function saveCompanyProfile(){
  if(!myCompany) return alert("Company not found");
  const payload={name:document.getElementById("compProfileName").value.trim(),ssm_number:document.getElementById("compProfileSSM").value.trim(),contact_person:document.getElementById("compProfilePerson").value.trim(),phone:document.getElementById("compProfilePhone").value.trim(),email:document.getElementById("compProfileEmail").value.trim(),address:document.getElementById("compProfileAddress").value.trim(),logo_url:document.getElementById("compProfileLogo").value.trim(),description:document.getElementById("compProfileDesc").value.trim()};
  if(!payload.name) return alert("Isi Company Name");
  const {error}=await db.from("companies").update(payload).eq("id",myCompany.id);
  if(error) return alert(error.message);
  await db.from("profiles").update({company_name:payload.name}).eq("id",currentUser.id);
  alert("Company Profile saved!"); await loadMyProfile(); renderCompanyPage();
}
async function companyAddAttraction(){
  if(!myCompany || myCompany.status!=='Approved') return alert("Company belum Approved. Tunggu Admin.");
  const name=document.getElementById("compName").value.trim(); const price=Number(document.getElementById("compPrice").value);
  if(!name||!price) return alert("Isi Name & Price.");
  const {error}=await db.from("attractions").insert({name,category:document.getElementById("compCategory").value||"Nature",state:document.getElementById("compState").value||"Selangor",location:document.getElementById("compLocation").value||"Malaysia",address:document.getElementById("compAddress").value||"",price,image_url:document.getElementById("compImage").value||"https://placehold.co/600x400?text=JomTicket",description:document.getElementById("compDesc").value||"",operating_hours:document.getElementById("compHours").value||"9:00 AM - 6:00 PM",contact_info:document.getElementById("compContact").value||"",facilities:document.getElementById("compFacilities").value||"Parking, Toilet, Surau, Cafe",owner_id:currentUser.id,company_id:myCompany.id,status:'Pending Approval'});
  if(error) return alert(error.message);
  await db.from("notifications").insert({user_id:currentUser.id,title:"Attraction Submitted",message:`${name} submitted. Waiting Admin approval.`,type:"attraction"});
  alert("Submitted! Pending Approval Admin. Lepas Approve baru keluar kat customer."); renderCompanyPage();
}
async function loadMyTicketList(){
  const attrId=document.getElementById("ticketAttrSelect").value; if(!attrId) { document.getElementById("myTicketList").innerHTML="<p>Pilih attraction dulu.</p>"; return; }
  const {data}=await db.from("ticket_types").select("*").eq("attraction_id",Number(attrId)).order("price");
  document.getElementById("myTicketList").innerHTML=(data||[]).map(t=>`<div class="booking-item"><b>${escapeHTML(t.name)}</b> - RM ${Number(t.price).toFixed(2)} | Stock: ${t.available_stock}/${t.total_stock} | ${escapeHTML(t.description||"")} <button onclick="deleteTicketType(${t.id})" style="background:#ef4444;padding:6px 12px;font-size:12px">Delete</button></div>`).join("")||"<p>No ticket types yet. Add Adult / Child / Senior / Family / Group.</p>";
  document.getElementById("ticketAttrSelect").onchange=loadMyTicketList;
}
async function addTicketType(){
  const attrId=Number(document.getElementById("ticketAttrSelect").value); const name=document.getElementById("ticketName").value.trim(); const price=Number(document.getElementById("ticketPrice").value); const stock=Number(document.getElementById("ticketStock").value||100);
  if(!attrId||!name||!price) return alert("Pilih attraction, isi ticket name & price.");
  const {error}=await db.from("ticket_types").insert({attraction_id:attrId,name,price,total_stock:stock,available_stock:stock});
  if(error) return alert(error.message);
  alert("Ticket Type added!"); document.getElementById("ticketName").value=""; document.getElementById("ticketPrice").value=""; loadMyTicketList();
}
async function deleteTicketType(id){ if(!confirm("Delete ticket type?")) return; await db.from("ticket_types").delete().eq("id",id); loadMyTicketList(); }
async function loadMyPromoList(){
  if(!myCompany) return;
  const {data}=await db.from("promotions").select("*").eq("company_id",myCompany.id).order("created_at",{ascending:false});
  document.getElementById("compPromoList").innerHTML=(data||[]).map(p=>`<p>🎁 <b>${p.code}</b> - ${p.discount_value}% OFF | Exp: ${p.expiry_date||"-"} | Used ${p.used_count||0}/${p.usage_limit||100} <button onclick="adminDeleteVoucher('${p.code}')" style="background:#ef4444;padding:4px 10px;font-size:12px">Delete</button></p>`).join("")||"<p>No promotions yet.</p>";
}
async function companyAddPromo(){
  if(!myCompany) return;
  const code=document.getElementById("compPromoCode").value.trim().toUpperCase(); const val=Number(document.getElementById("compPromoValue").value); const exp=document.getElementById("compPromoExpiry").value||null;
  if(!code||!val) return alert("Isi code & discount %");
  const {error}=await db.from("promotions").insert({code,title:"Company Promo "+code,discount_type:"percent",discount_value:val,expiry_date:exp,company_id:myCompany.id,active:true});
  if(error) return alert(error.message);
  alert("Promotion created!"); loadMyPromoList();
}
async function startQRScan(){
  try{
    const video=document.getElementById("qrVideo");
    qrStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
    video.srcObject=qrStream; video.style.display="block"; video.play();
    qrScanning=true; document.getElementById("scanBtn").textContent="Scanning... Halakan camera ke QR";
  }catch(e){ alert("Camera tak boleh buka: "+e.message+"\nGuna taip manual kat bawah."); }
}
function stopQRScan(){
  qrScanning=false;
  if(qrStream){ qrStream.getTracks().forEach(t=>t.stop()); }
  const v=document.getElementById("qrVideo"); if(v) v.style.display="none";
  const b=document.getElementById("scanBtn"); if(b) b.textContent="📷 Start Camera Scan";
}
async function verifyQR(){
  const input=(document.getElementById("qrInput")?.value||document.getElementById("qrInput2")?.value||"").trim();
  if(!input) return alert("Masukkan QR / Booking Ref dulu.");
  const resultEl=document.getElementById("qrResult")||document.getElementById("qrResult2");
  if(resultEl) resultEl.innerHTML="<p>Verifying...</p>";
  let booking=null;
  let {data:b1}=await db.from("bookings").select("*, attractions(name), e_tickets(*)").eq("booking_ref",input).single();
  if(b1) booking=b1;
  if(!booking){
    let {data:b2}=await db.from("e_tickets").select("*, bookings(*, attractions(name))").eq("qr_code",input).single();
    if(b2) booking={...b2.bookings, e_tickets:[b2], attractions:b2.bookings.attractions};
  }
  if(!booking){
    const refMatch=input.match(/JT-[0-9\-]+/);
    if(refMatch){
      let {data:b3}=await db.from("bookings").select("*, attractions(name), e_tickets(*)").eq("booking_ref",refMatch[0]).single();
      if(b3) booking=b3;
    }
  }
  const show=(html)=>{ if(resultEl) resultEl.innerHTML=html; else alert(html.replace(/<[^>]*>/g,"")); };
  if(!booking){ show(`<div class="booking-item" style="border:2px solid #fee2e2"><b>❌ Invalid Ticket</b><p>QR / Ref tidak dijumpai: ${escapeHTML(input)}</p></div>`); return; }
  const ticket=booking.e_tickets?.[0]||booking.e_tickets;
  if(ticket?.is_redeemed){ show(`<div class="booking-item" style="border:2px solid #fee2e2;background:#fef2f2"><b>❌ ALREADY REDEEMED - JANGAN TERIMA!</b><p><b>Ref:</b> ${escapeHTML(booking.booking_ref)}<br><b>Attraction:</b> ${escapeHTML(booking.attractions?.name||"")}<br><b>Date:</b> ${booking.visit_date} | <b>Qty:</b> ${booking.quantity}<br><b>Redeemed At:</b> ${ticket.redeemed_at||"-"}</p></div>`); return; }
  if(booking.status==='Cancelled'||booking.status==='Refunded'){ show(`<div class="booking-item" style="border:2px solid #fee2e2"><b>❌ Ticket Cancelled / Refunded</b><p>Ref: ${escapeHTML(booking.booking_ref)} - Status: ${escapeHTML(booking.status)}</p></div>`); return; }
  if(booking.status==='Expired'){ show(`<div class="booking-item" style="border:2px solid #fee2e2"><b>❌ Ticket Expired</b></div>`); return; }
  if(!confirm(`Redeem ticket ni?\n\nRef: ${booking.booking_ref}\n${booking.attractions?.name}\nDate: ${booking.visit_date} | Qty: ${booking.quantity}\nTotal: RM ${Number(booking.total_price).toFixed(2)}`)) return;
  const {error}=await db.from("e_tickets").update({is_redeemed:true, redeemed_at:new Date().toISOString(), redeemed_by: currentUser.id}).eq("booking_id",booking.id);
  if(error) return alert(error.message);
  if(ticket?.id) await db.from("ticket_redemptions").insert({e_ticket_id: ticket.id, redeemed_by: currentUser.id});
  await db.from("bookings").update({status:'Completed'}).eq("id",booking.id);
  await logActivity("QR Redeem", `Ref ${booking.booking_ref} redeemed by ${currentUser.email}`);
  show(`<div class="booking-item" style="border:2px solid #dcfce7;background:#f0fdf4"><b>✅ VERIFIED - Redeemed Successfully!</b><p><b>Ref:</b> ${escapeHTML(booking.booking_ref)} | ${escapeHTML(booking.attractions?.name||"")} | ${booking.visit_date} | Qty ${booking.quantity} | RM ${Number(booking.total_price).toFixed(2)}</p><p>✅ Benarkan customer masuk. Ticket ni dah tak boleh pakai lagi.</p></div>`);
  const inp=document.getElementById("qrInput"); if(inp) inp.value=""; const inp2=document.getElementById("qrInput2"); if(inp2) inp2.value="";
  stopQRScan();
}
async function verifyQR2(){ await verifyQR(); }
function closeModal(id){document.getElementById(id).style.display="none";}
window.addEventListener("click",e=>{["authModal","bookingModal","editModal","reviewModal","ticketModal"].forEach(id=>{const m=document.getElementById(id); if(e.target===m) m.style.display="none";});});
init();
