const API = 'http://localhost:3000/api';
let map, routeLine, stopMarkers=[], busMarkers={}, refreshTimer=null;

function logout(){ localStorage.clear(); location.href='index.html'; }
async function fetchJSON(url,opts){ const r=await fetch(url,opts); return r.json(); }

// ================== ROUTES ==================
async function loadRoutes(){
  const {data: routes} = await fetchJSON(`${API}/routes`);
  const ul = document.getElementById('routeList'); 
  ul.innerHTML='';
  routes.forEach(r=>{
    const li = document.createElement('li');
    li.className='list-group-item d-flex justify-content-between align-items-center';
    li.innerHTML = `<span>${r.name}</span> 
      <button class="btn btn-sm btn-primary">View</button>`;
    li.querySelector('button').onclick = ()=> loadBusesForRoute(r.id, r.name);
    ul.appendChild(li);
  });
}

// ================== LOAD BUSES FOR ROUTE ==================
async function loadBusesForRoute(routeId, routeName){
  const {data:assignments} = await fetchJSON(`${API}/assignments`);
  const buses = assignments.filter(a=>a.route_id==routeId);

  const busList=document.getElementById('busList');
  busList.innerHTML='';
  document.getElementById('busDetails').style.display='none';

  if(buses.length===0){
    busList.innerHTML='<li class="list-group-item">No buses assigned to this route</li>';
    return;
  }

  buses.forEach(b=>{
    const li=document.createElement('li');
    li.className='list-group-item d-flex justify-content-between';
    li.innerHTML=`<span>Bus ${b.bus_number}</span> 
      <button class="btn btn-sm btn-success">Track</button>`;
    li.querySelector('button').onclick=()=> showBusDetails(routeId, b.bus_id, b.bus_number);
    busList.appendChild(li);
  });
}

// ================== SHOW BUS DETAILS ==================
async function showBusDetails(routeId, busId, busNumber){
  // Fetch stops
  const {data: pts} = await fetchJSON(`${API}/routes/${routeId}/stops`);
  const latlngs = pts.map(p=>[parseFloat(p.lat), parseFloat(p.lng)]);

  // Init map
  if(!map){
    map = L.map('map').setView([11.2748,77.6070], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
  }
  if(routeLine) routeLine.remove();
  stopMarkers.forEach(m=>m.remove());
  stopMarkers=[];

  if(latlngs.length){
    routeLine = L.polyline(latlngs,{weight:5,color:'blue'}).addTo(map);
    map.fitBounds(routeLine.getBounds(), {padding:[24,24]});
    const redIcon = L.icon({
      iconUrl: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
      iconSize: [32,32], iconAnchor:[16,32], popupAnchor:[0,-28]
    });
    pts.forEach(p=>{
      const mk=L.marker([parseFloat(p.lat), parseFloat(p.lng)], {icon:redIcon})
        .addTo(map).bindPopup(p.name || "Stop");
      stopMarkers.push(mk);
    });
  }

  // Stops & Timings
  const stopList=document.getElementById('stopList');
  stopList.innerHTML='';
  const {data:schedules} = await fetchJSON(`${API}/schedules`);
  const rel=schedules.filter(x=>x.route_id==routeId);

  if(rel.length){
    const sched=rel[0]; 
    const pickup=new Date(`1970-01-01T${sched.pickup_time}`);
    const drop=new Date(`1970-01-01T${sched.drop_time}`);
    const diff=(drop-pickup)/1000/60; 
    const interval=Math.floor(diff/Math.max(pts.length-1,1)); 

    pts.forEach((s,i)=>{
      const stopTime=new Date(pickup.getTime()+i*interval*60000);
      const hh=stopTime.getHours().toString().padStart(2,'0');
      const mm=stopTime.getMinutes().toString().padStart(2,'0');
      const li=document.createElement('li');
      li.className='list-group-item d-flex justify-content-between';
      li.innerHTML=`<span>${s.name || "Stop"+(i+1)}</span> <span>${hh}:${mm}</span>`;
      stopList.appendChild(li);
    });

    const tbody=document.getElementById('scheduleRows');
    tbody.innerHTML='';
    rel.forEach(s=>{
      const tr=document.createElement('tr');
      tr.innerHTML=`<td>${s.day_of_week}</td><td>${s.pickup_time}</td><td>${s.drop_time}</td>`;
      tbody.appendChild(tr);
    });
  }

  document.getElementById('busDetails').style.display='block';

  // Refresh location of only this bus
  if(refreshTimer) clearInterval(refreshTimer);
  refreshBusLocation(busId, busNumber);
  refreshTimer=setInterval(()=>refreshBusLocation(busId, busNumber),5000);
}

// ================== REFRESH BUS LOCATION ==================
async function refreshBusLocation(busId, busNumber){
  const {data: locs} = await fetchJSON(`${API}/locations`);
  const l=locs.find(x=>x.bus_id==busId);
  if(!l) return;
  const latlng=[parseFloat(l.last_lat), parseFloat(l.last_lng)];
  if(busMarkers[busId]){
    busMarkers[busId].setLatLng(latlng);
  }else{
    busMarkers[busId]=L.marker(latlng,{title:`Bus ${busNumber}`})
      .addTo(map).bindPopup(`Bus ${busNumber}`);
  }
}

// ================== SCHEDULE LIST ==================
async function loadSchedule(){
  const {data:s} = await fetchJSON(`${API}/schedules`);
  const ul=document.getElementById('schedList'); 
  ul.innerHTML='';
  s.forEach(x=>{
    const li=document.createElement('li');
    li.className='list-group-item d-flex justify-content-between';
    li.innerHTML=`<span>${x.route_name} (${x.day_of_week})</span> 
      <span>${x.pickup_time} / ${x.drop_time}</span>`;
    ul.appendChild(li);
  });
}

// ================== INIT ==================
loadRoutes();
loadSchedule();
