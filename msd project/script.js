/* script.js - shared client-side logic for Feed Forward demo */

/* Storage keys */
const KEYS = {
  USERS: 'ff_users',
  CURRENT: 'ff_currentUser',
  DONATIONS: 'ff_donations',
  AREAS: 'ff_areas',
  FRIDGE: 'ff_fridge'
};

/* Helpers */
function read(key){ try{ return JSON.parse(localStorage.getItem(key) || '[]') } catch(e){ return [] } }
function write(key, val){ localStorage.setItem(key, JSON.stringify(val)) }

/* Users */
function getUsers(){ return read(KEYS.USERS) }
function saveUsers(u){ write(KEYS.USERS, u) }

/* Current user */
function getCurrentUser(){ try{ return JSON.parse(localStorage.getItem(KEYS.CURRENT) || 'null') } catch(e){ return null } }
function setCurrentUser(u){ localStorage.setItem(KEYS.CURRENT, JSON.stringify(u)) }
function logout(){ localStorage.removeItem(KEYS.CURRENT); window.location.href = 'auth.html' }

/* Donations */
function getDonations(){ return read(KEYS.DONATIONS) }
function saveDonations(d){ write(KEYS.DONATIONS, d) }

/* Areas */
function getAreas(){ return read(KEYS.AREAS) }
function saveAreas(a){ write(KEYS.AREAS, a) }

/* Fridge */
function getFridge(){ return read(KEYS.FRIDGE) }
function saveFridge(f){ write(KEYS.FRIDGE, f) }

/* Demo init */
function initDemo(){
  if(!getUsers().length){
    const users = [
      {id:'u1', name:'Alice Donor', email:'alice@donor.com', password:btoa('pass123'), role:'donor', verified:true},
      {id:'u2', name:'Vik Volunteer', email:'vik@vol.com', password:btoa('pass123'), role:'volunteer', verified:true},
      {id:'u3', name:'Grace NGO', email:'grace@ngo.com', password:btoa('pass123'), role:'receiver', verified:true},
      {id:'u4', name:'Admin User', email:'admin@ff.com', password:btoa('admin123'), role:'admin', verified:true}
    ];
    saveUsers(users);
  }
  if(!getDonations().length){
    saveDonations([
      {id:'d1', donorId:'u1', title:'10 Rice Meals', quantity:10, address:'MG Road', image:'', status:'available', createdAt:new Date().toISOString()},
      {id:'d2', donorId:'u1', title:'Bread Packs', quantity:8, address:'Park Street', image:'', status:'available', createdAt:new Date().toISOString()}
    ]);
  }
  if(!getAreas().length){
    saveAreas([
      {name:'MG Road', beggars:12, handicapped:2, highPriority:true},
      {name:'Park Street', beggars:4, handicapped:1, highPriority:false}
    ]);
  }
  if(!getFridge().length) saveFridge([]);
}
initDemo();

/* Auth operations */
function signup({name,email,password,role}){
  const users = getUsers();
  if(users.find(u=>u.email.toLowerCase()===email.toLowerCase())) throw new Error('Email already registered');
  const id = 'u'+Date.now();
  const user = {id,name,email,password:btoa(password),role,verified:false,blocked:false};
  users.push(user); saveUsers(users);
  return user;
}
function login({email,password}){
  const users = getUsers();
  const user = users.find(u => u.email.toLowerCase()=== email.toLowerCase() && u.password === btoa(password));
  if(!user) throw new Error('Invalid credentials');
  if(user.blocked) throw new Error('Account blocked');
  const safe = {id:user.id,name:user.name,email:user.email,role:user.role,verified:user.verified};
  setCurrentUser(safe);
  return safe;
}

/* Donation ops */
function createDonation({donorId,title,quantity,address,image,expiry}){
  const donations = getDonations();
  const d = { id:'d'+Date.now(), donorId, title, quantity:Number(quantity||1), address, image:image||'', expiry: expiry||null, status:'available', createdAt:new Date().toISOString(), bookedBy:null};
  donations.push(d); saveDonations(donations); return d;
}
function bookDonation(id, receiverId){
  const donations = getDonations();
  const d = donations.find(x=>x.id===id); if(!d) throw new Error('Not found');
  if(d.status!=='available') throw new Error('Not available');
  d.status = 'requested'; d.requestedBy = receiverId; d.relistDeadline = Date.now() + 30*60*1000; saveDonations(donations);
}
function acceptDonation(id, volunteerId){
  const donations = getDonations();
  const d = donations.find(x=>x.id===id); if(!d) throw new Error('Not found');
  if(d.status!=='available') throw new Error('Not available');
  d.status='booked'; d.bookedBy = volunteerId; d.relistDeadline = Date.now() + 30*60*1000; saveDonations(donations);
}
function deliverDonation(id){
  const donations = getDonations();
  const d = donations.find(x=>x.id===id); if(!d) throw new Error('Not found');
  d.status='picked'; d.pickedAt = new Date().toISOString(); d.bookedBy=null; d.requestedBy=null; d.relistDeadline = null; saveDonations(donations);
}
function moveToFridge(id){
  const donations = getDonations();
  const d = donations.find(x=>x.id===id); if(!d) throw new Error('Not found');
  d.status='stored'; saveDonations(donations);
  const fridge = getFridge();
  fridge.push({id:'f'+Date.now(), donationId:d.id, title:d.title, quantity:d.quantity, storedAt:new Date().toISOString(), expiry:d.expiry});
  saveFridge(fridge);
}

/* Area management */
function addOrUpdateArea({name,beggars,handicapped,highPriority}){
  const areas = getAreas(); const idx = areas.findIndex(a=>a.name.toLowerCase()===name.toLowerCase());
  if(idx>-1){ areas[idx].beggars = Number(beggars||0); areas[idx].handicapped = Number(handicapped||0); areas[idx].highPriority = !!highPriority; }
  else areas.push({name, beggars:Number(beggars||0), handicapped:Number(handicapped||0), highPriority:!!highPriority});
  saveAreas(areas);
}

/* Auto relist / expiry check (runs every minute) */
setInterval(()=>{
  const now = Date.now(); let changed=false;
  const donations = getDonations().map(d=>{
    if((d.status==='requested' || d.status==='booked') && d.relistDeadline && d.relistDeadline < now){
      d.status='available'; d.requestedBy=null; d.bookedBy=null; d.relistDeadline=null; changed=true;
    }
    if(d.expiry){
      const ex = new Date(d.expiry).getTime();
      if(ex && ex < now && !['picked','stored','expired'].includes(d.status)){
        d.status='expired'; changed=true;
      }
    }
    return d;
  });
  if(changed) saveDonations(donations);
}, 60*1000);

/* Export to window for pages to use */
window.App = {
  signup, login, logout, getCurrentUser,
  getUsers, getDonations, createDonation, bookDonation, acceptDonation, deliverDonation, moveToFridge,
  getAreas, addOrUpdateArea, getFridge, saveFridge
};
