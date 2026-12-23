const db = window.supabase.createClient("https://ygblahikithxkcdodipl.supabase.co","sb_publishable_QQoaDCbcAmQGAUAZPa-U1g_mU2ltyR5");
let currentUser=null;
function showPage(n){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));var e=document.getElementById('page-'+n);if(e)e.classList.add('active');window.scrollTo(0,0);}
function toggleMenu(){document.getElementById("mainNav").classList.toggle("open");}
function closeModal(id){document.getElementById(id).style.display="none";}
function showAuth(){alert("showAuth JALAN! Login OK");document.getElementById("authModal").style.display="flex";}
function toggleAuth(){}
function toggleRegFields(){}
function toggleAuthToRegister(r){showAuth();}
async function authenticate(){alert("authenticate jalan");}
async function logout(){await db.auth.signOut();location.reload();}
function updateAccountArea(){}
async function loadAttractions(){
  var pop=document.getElementById("popularList");
  if(pop)pop.innerHTML="<p>Loading...</p>";
  var res=await db.from("attractions").select("*").eq("status","Approved");
  console.log(res);
  if(res.error){if(pop)pop.innerHTML="<p style='color:red'>"+res.error.message+"</p>";return;}
  var list=res.data||[];
  if(pop)pop.innerHTML=list.length?list.map(p=>"<div class='card'><div class='card-body'><h3>"+p.name+"</h3><p>RM "+p.price+"</p></div></div>").join(""):"<p>No attractions yet</p>";
}
function renderAttractions(){}
function heroSearchGo(){showPage('attractions');}
function goState(s){showPage('attractions');}
function renderStateMap(){var el=document.getElementById("stateMap");if(el)el.innerHTML="<button>Selangor</button>";}
async function loadPromos(){}
function renderProfilePage(){var c=document.getElementById("profilePage");if(c)c.innerHTML="<h3>Profile OK</h3><p>"+(currentUser?currentUser.email:"Sila login")+"</p>";}
function renderSettingsPage(){var c=document.getElementById("settingsPage");if(c)c.innerHTML="<h3>Settings OK - PROPER</h3><p>Account | Security | Notifications</p>";}
function openDetail(id){alert(id);}
function openBooking(id){alert(id);}
function toggleWishlist(id){}
function openReview(){}
function filterBookings(f){}
function loadBookings(){}
function renderPaymentsPage(){}
function renderWishlist(){}
function renderNotifications(){}
function loadNotificationsCount(){}
function markAllRead(){}
function submitSupport(){}
function adminSide(v){}
function renderAdminPage(){}
function renderCompanyPage(){}
function renderChart(){}
function exportCSV(){}
function verifyQR(){}
function startQRScan(){}
function stopQRScan(){}
function verifyQR2(){}
function companyTab(){}
function viewTicket(id){}
function cancelBooking(){}
function applyVoucher(){}
function confirmBooking(){}
function saveProfile(){}
function saveSettingsAccount(){}
function changeEmail(){}
function changePassword(){}
function changePassword2(){}
function settingsTab(){}
function forgotPassword(){}
async function init(){
  try{
    var s=await db.auth.getSession();
    currentUser=s?.data?.session?.user||null;
    await loadAttractions();
    renderStateMap();
  }catch(e){console.error(e);}
}
init();
