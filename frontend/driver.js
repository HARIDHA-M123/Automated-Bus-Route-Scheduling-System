const API = "http://localhost:3000/api";
const driverId = localStorage.getItem("driverId");
if (!driverId) {
  alert("Please login first");
  window.location.href = "index.html";
}

let map, marker, assignedBusId = null;

// ===== LOAD PROFILE =====
async function loadProfile() {
  const res = await fetch(`${API}/driver/${driverId}/profile`);
  const { success, data } = await res.json();
  if (!success) return alert("Failed to load profile");

  const profile = data.profile;
  const prefs = data.preferences || [];

  if (profile.onboarded === 0) {
    // Show onboarding form
    document.getElementById("onboarding-section").style.display = "block";
    loadRoutesForForm(["pref1","pref2","pref3"]);
  } else {
    // Show dashboard
    document.getElementById("dashboard-section").style.display = "block";
    loadAssignment();
    initMap();
  }
}

// ===== LOAD ROUTES INTO DROPDOWNS =====
async function loadRoutesForForm(ids) {
  const res = await fetch(`${API}/routes`);
  const { success, data } = await res.json();
  if (!success) return;
  ids.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = `<option value="">-- Select Route --</option>`;
    data.forEach(r => {
      const opt = document.createElement("option");
      opt.value = r.id;
      opt.textContent = r.name;
      sel.appendChild(opt);
    });
  });
}

// ===== ONBOARDING FORM =====
document.getElementById("onboardingForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    driver_id: driverId,
    full_name: document.getElementById("fullName").value,
    phone: document.getElementById("phone").value,
    preferences: [
      document.getElementById("pref1").value,
      document.getElementById("pref2").value,
      document.getElementById("pref3").value
    ].filter(x => x)
  };
  const res = await fetch(`${API}/driver-onboard`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const { success } = await res.json();
  if (success) { 
    alert("Onboarding completed!"); 
    location.reload(); 
  } else {
    alert("Onboarding failed");
  }
});

// ===== LOAD ASSIGNMENT =====
async function loadAssignment() {
  const res = await fetch(`${API}/assignments?driver_id=${driverId}`);
  const { success, data } = await res.json();
  if (!success) return;
  const info = document.getElementById("assignmentInfo");
  if (!data.length) {
    info.innerText = "No assignment yet";
  } else {
    const asg = data[0];
    assignedBusId = asg.bus_id;
    info.innerText = `Route: ${asg.route_name}, Bus: ${asg.bus_no} (${asg.bus_number})`;
  }
}

// ===== INIT MAP =====
function initMap() {
  map = L.map("map").setView([11.2748, 77.6070], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);
}

// ===== SEND LOCATION =====
document.getElementById("sendLocation")?.addEventListener("click", async () => {
  if (!assignedBusId) return alert("No bus assigned");

  const lat = 11.2748 + (Math.random()-0.5)*0.01;
  const lng = 77.6070 + (Math.random()-0.5)*0.01;

  const res = await fetch(`${API}/location`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bus_id: assignedBusId, lat, lng })
  });
  const { success } = await res.json();
  if (success) {
    document.getElementById("locationStatus").innerText = 
      `Location sent: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    if (!marker) marker = L.marker([lat, lng]).addTo(map);
    else marker.setLatLng([lat, lng]);
    map.setView([lat, lng]);
  }
});

// ===== OPEN PROFILE =====
async function openProfile() {
  document.getElementById("dashboard-section").style.display = "none";
  document.getElementById("profile-section").style.display = "block";

  const res = await fetch(`${API}/driver/${driverId}/profile`);
  const { success, data } = await res.json();
  if (!success) return;

  const profile = data.profile;
  const prefs = data.preferences || [];

  document.getElementById("editName").value = profile.full_name || "";
  document.getElementById("editPhone").value = profile.phone || "";
  await loadRoutesForForm(["editPref1","editPref2","editPref3"]);

  // Load existing preferences into dropdowns
  prefs.forEach((p, i) => {
    const sel = document.getElementById(`editPref${i+1}`);
    if (sel) sel.value = p.route_id;
  });
}

// ===== BACK TO DASHBOARD =====
function backToDashboard() {
  document.getElementById("profile-section").style.display = "none";
  document.getElementById("dashboard-section").style.display = "block";
}

// ===== SAVE EDIT PROFILE =====
document.getElementById("editProfileForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    driver_id: driverId,
    full_name: document.getElementById("editName").value,
    phone: document.getElementById("editPhone").value,
    preferences: [
      document.getElementById("editPref1").value,
      document.getElementById("editPref2").value,
      document.getElementById("editPref3").value
    ].filter(x => x)
  };
  const res = await fetch(`${API}/driver-onboard`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const { success } = await res.json();
  if (success) { 
    alert("Profile updated!"); 
    location.reload(); 
  } else {
    alert("Update failed");
  }
});

// ===== LOGOUT =====
function logout() {
  localStorage.removeItem("driverId");
  window.location.href = "index.html";
}

// ===== INIT =====
loadProfile();
