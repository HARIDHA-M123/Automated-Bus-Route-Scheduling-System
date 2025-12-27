const API = "http://localhost:3000/api";

// ====== LOGOUT ======
function logout() {
  localStorage.removeItem("adminId");
  window.location.href = "index.html";
}

// ====== LOAD BUSES ======
async function loadBuses() {
  const res = await fetch(`${API}/buses`);
  const { success, data } = await res.json();
  if (!success) return;

  const rows = document.getElementById("busRows");
  rows.innerHTML = "";
  data.forEach((b, i) => {
    rows.innerHTML += `<tr>
      <td>${i + 1}</td>
      <td>${b.bus_no}</td>
      <td>${b.bus_number}</td>
      <td>${b.capacity}</td>
      <td>${b.status}</td>
      <td>
        <button class="btn btn-sm btn-danger" onclick="deleteBus(${b.id})">Delete</button>
      </td>
    </tr>`;
  });

  // refresh assign dropdown
  const busSel = document.getElementById("assign_bus");
  busSel.innerHTML = "";
  data.forEach(b => {
    if (b.status === "available") {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = `${b.bus_no} (${b.bus_number})`;
      busSel.appendChild(opt);
    }
  });
}

async function deleteBus(busId) {
  if (!confirm("Are you sure you want to delete this bus?")) return;

  const res = await fetch(`${API}/buses/${busId}`, { method: "DELETE" });
  const { success, message } = await res.json();
  if (success) {
    alert("Bus deleted successfully");
    loadBuses();
    loadDrivers(); // refresh to reflect unassigned driver
  } else {
    alert(message || "Delete failed");
  }
}

document.getElementById("busForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    bus_no: document.getElementById("bus_no").value,
    bus_number: document.getElementById("bus_number").value,
    capacity: document.getElementById("capacity").value
  };
  const res = await fetch(`${API}/buses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const { success } = await res.json();
  if (success) loadBuses();
});

// ====== LOAD DRIVERS ======
async function loadDrivers() {
  const res = await fetch(`${API}/drivers`);
  const { success, data } = await res.json();
  if (!success) return;
  

  // ===== Existing driver table =====
  const rows = document.getElementById("driverRows");
  rows.innerHTML = "";
  data.forEach((d, i) => {
    rows.innerHTML += `<tr>
      <td>${i + 1}</td>
      <td>${d.username}</td>
      <td>${d.full_name || "-"}</td>
      <td>${d.onboarded ? "Onboarded" : "Pending"}</td>
      <td>${d.bus_no ? `${d.bus_no} (${d.bus_number})` : "-"}</td>
      <td>
        ${d.assignment_id ? `<button class="btn btn-sm btn-warning" onclick="unassignDriver(${d.id})">Unassign</button>` : ""}
        <button class="btn btn-sm btn-danger" onclick="removeDriver(${d.id})">Remove</button>
      </td>
    </tr>`;
  });
async function loadDriverPreferences() {
  const res = await fetch(`${API}/drivers`);
  const { success, data } = await res.json();
  if (!success) return;

  const rows = document.getElementById("prefRows");
  rows.innerHTML = "";

  data.forEach(d => {
    const prefs = d.preferences && d.preferences.length
      ? d.preferences.map(p => `${p.pref_order}. ${p.route_name}`).join("<br>")
      : "No preferences";

    rows.innerHTML += `
      <tr>
        <td>${d.full_name || d.username}</td>
        <td>${prefs}</td>
      </tr>
    `;
  });
}

  // ===== New driver preferences section =====
const prefRows = document.getElementById("prefRows");
prefRows.innerHTML = "";
data.forEach((d, i) => {
  const prefs = d.preferences && d.preferences.length
    ? d.preferences.map(p => `${p.pref_order}. ${p.route_name}`).join("<br>")
    : "<i>No preferences</i>";

  prefRows.innerHTML += `<tr>
    <td>${d.full_name || d.username}</td>
    <td>${prefs}</td>
  </tr>`;
});


  // refresh assign dropdown
  const driverSel = document.getElementById("assign_driver");
  driverSel.innerHTML = "";
  data.forEach(d => {
    const opt = document.createElement("option");
    opt.value = d.id;
    opt.textContent = d.username;
    if (!d.onboarded) opt.disabled = true;
    driverSel.appendChild(opt);
  });
}


async function removeDriver(id) {
  if (!confirm("Are you sure you want to remove this driver?")) return;
  const res = await fetch(`${API}/drivers/${id}`, { method: "DELETE" });
  const { success, message } = await res.json();
  if (success) {
    alert("Driver removed successfully");
    loadDrivers();
    loadBuses();
  } else {
    alert(message || "Delete failed");
  }
}

document.getElementById("driverForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    username: document.getElementById("driver_username").value,
    password: document.getElementById("driver_password").value
  };
  const res = await fetch(`${API}/drivers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const { success } = await res.json();
  if (success) loadDrivers();
});

async function unassignDriver(driverId) {
  const res = await fetch(`${API}/unassign-driver`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ driver_id: driverId })
  });
  const { success, message } = await res.json();
  if (success) {
    alert("Driver unassigned successfully");
    loadDrivers();
    loadBuses();
  } else {
    alert(message || "Unassign failed");
  }
}


// ====== LOAD ROUTES ======
async function loadRoutes() {
  const res = await fetch(`${API}/routes`);
  const { success, data } = await res.json();
  if (!success) return;

  const rows = document.getElementById("routeRows");
  rows.innerHTML = "";
  data.forEach((r, i) => {
    rows.innerHTML += `<tr>
      <td>${i + 1}</td>
      <td>${r.name}</td>
      <td>${r.start_point}</td>
      <td>${r.end_point}</td>
      <td>${r.distance_km}</td>
      <td>
        <button class="btn btn-sm btn-danger" onclick="deleteRoute(${r.id})">Delete</button>
      </td>
    </tr>`;
  });

  // ✅ refresh dropdowns inside the function
  const routeSel = document.getElementById("routeSelect");
  const assignSel = document.getElementById("assign_route");
  routeSel.innerHTML = "";
  assignSel.innerHTML = "";
  data.forEach(r => {
    const opt1 = document.createElement("option");
    opt1.value = r.id;
    opt1.textContent = r.name;
    routeSel.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = r.id;
    opt2.textContent = r.name;
    assignSel.appendChild(opt2);
  });
}

async function deleteRoute(routeId) {
  if (!confirm("Are you sure you want to delete this route?")) return;
  const res = await fetch(`${API}/routes/${routeId}`, { method: "DELETE" });
  const { success, message } = await res.json();
  if (success) {
    alert("Route deleted successfully");
    loadRoutes();
    loadBuses();
    loadDrivers();
  } else {
    alert(message || "Delete failed");
  }
}




document.getElementById("routeForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    name: document.getElementById("route_name").value,
    start_point: document.getElementById("start_point").value,
    end_point: document.getElementById("end_point").value,
    distance_km: document.getElementById("distance_km").value
  };
  const res = await fetch(`${API}/routes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const { success } = await res.json();
  if (success) loadRoutes();
});

// ====== ASSIGN ======
document.getElementById("assignForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    route_id: document.getElementById("assign_route").value,
    bus_id: document.getElementById("assign_bus").value,
    driver_id: document.getElementById("assign_driver").value
  };
  const res = await fetch(`${API}/assignments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const { success, message } = await res.json();
  if (success) {
    loadDrivers();
    loadBuses();
  } else {
    alert(message || "Assign failed");
  }
});

// ====== AUTO ======
async function runAuto() {
  const res = await fetch(`${API}/auto-assign`, { method: "POST" });
  const { success, data } = await res.json();
  if (success) {
    alert("Auto assignment done");
    loadDrivers(); loadBuses();
  }
}

// ====== INIT ======
loadBuses();
loadDrivers();
loadRoutes();
