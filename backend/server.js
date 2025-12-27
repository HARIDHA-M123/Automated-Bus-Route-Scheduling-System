// server.js — College Bus Route Management (with Driver Onboarding + Preferences)

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');

const app = express();
app.use(cors());
app.use(express.json());

// ====== DB POOL ======
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',       // <- set your MySQL password if any
  database: 'college_bus',
  waitForConnections: true,
  connectionLimit: 10,
});

// ====== HELPERS ======
function ok(res, data) { res.json({ success: true, data }); }
function fail(res, msg = 'error', code = 400) { res.status(code).json({ success: false, message: msg }); }

// ===== LOGIN API =====
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;

  try {
    const [rows] = await pool.query(
      "SELECT * FROM users WHERE username=?",
      [username]
    );

    if (!rows.length) {
      return res.json({ success: false, message: "Invalid credentials" });
    }

    const u = rows[0];
    const isPasswordValid = await bcrypt.compare(password, u.password);

    if (!isPasswordValid) {
      return res.json({ success: false, message: "Invalid credentials" });
    }

    res.json({
      success: true,
      data: { id: u.id, role: u.role, username: u.username }
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ====== ROUTES ======
app.get('/api/routes', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM routes ORDER BY id');
    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});

app.post('/api/routes', async (req, res) => {
  try {
    const { name, start_point, end_point, distance_km } = req.body;
    await pool.query(
      'INSERT INTO routes (name,start_point,end_point,distance_km) VALUES (?,?,?,?)',
      [name, start_point, end_point, distance_km]
    );
    ok(res, true);
  } catch (e) { console.error(e); fail(res); }
});

// Stops for a route
app.get('/api/routes/:id/stops', async (req, res) => {
  try {
    const routeId = req.params.id;
    const [rows] = await pool.query(
      `SELECT s.id, s.name, s.lat, s.lng 
       FROM route_stops rs 
       JOIN stops s ON s.id=rs.stop_id 
       WHERE rs.route_id=? 
       ORDER BY rs.stop_order ASC`,
      [routeId]
    );
    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});

// Polyline for a route
app.get('/api/routes/:id/polyline', async (req, res) => {
  try {
    const routeId = req.params.id;
    const [rows] = await pool.query(
      `SELECT s.name, s.lat, s.lng 
       FROM route_stops rs 
       JOIN stops s ON s.id=rs.stop_id 
       WHERE rs.route_id=? 
       ORDER BY rs.stop_order ASC`,
      [routeId]
    );
    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});

// ====== STOPS ======
app.get('/api/stops', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM stops ORDER BY id');
    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});

// ====== SCHEDULES ======
app.get('/api/schedules', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM schedules ORDER BY route_id, FIELD(day_of_week,"Mon","Tue","Wed","Thu","Fri","Sat")');
    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});

// ====== BUSES ======
app.get('/api/buses', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM buses ORDER BY id');
    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});

app.post('/api/buses', async (req, res) => {
  try {
    const { bus_no, bus_number, capacity } = req.body;
    await pool.query(
      'INSERT INTO buses (bus_no, bus_number, capacity, status) VALUES (?,?,?, "available")',
      [bus_no, bus_number, capacity]
    );
    ok(res, true);
  } catch (e) { console.error(e); fail(res); }
});

// ✅ DELETE BUS (new)
app.delete('/api/buses/:id', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const busId = req.params.id;
    await conn.beginTransaction();

    // unassign if assigned
    const [[asg]] = await conn.query('SELECT id FROM assignments WHERE bus_id=?', [busId]);
    if (asg) {
      await conn.query('DELETE FROM assignments WHERE id=?', [asg.id]);
    }

    // delete bus
    await conn.query('DELETE FROM buses WHERE id=?', [busId]);

    await conn.commit();
    ok(res, true);
  } catch (e) {
    await conn.rollback();
    console.error(e); fail(res);
  } finally { conn.release(); }
});

// ====== DRIVERS ======
// Create driver
app.post('/api/drivers', async (req, res) => {
  try {
    const { username, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query(
      'INSERT INTO users (username, password, role, onboarded) VALUES (?,?, "driver", 0)',
      [username, hashedPassword]
    );
    ok(res, true);
  } catch (e) { console.error(e); fail(res); }
});

// List drivers
// List drivers (with preferences included)
app.get('/api/drivers', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.username, u.full_name, u.phone, u.onboarded,
              a.id AS assignment_id, a.route_id, r.name AS route_name,
              b.id AS bus_id, b.bus_no, b.bus_number
       FROM users u
       LEFT JOIN assignments a ON a.driver_id = u.id
       LEFT JOIN routes r ON r.id = a.route_id
       LEFT JOIN buses b ON b.id = a.bus_id
       WHERE u.role='driver'
       ORDER BY u.id`
    );

    // fetch preferences for each driver
    for (const d of rows) {
      const [prefs] = await pool.query(
        `SELECT dp.pref_order, dp.route_id, r.name AS route_name
         FROM driver_preferences dp
         JOIN routes r ON r.id = dp.route_id
         WHERE dp.driver_id=? ORDER BY dp.pref_order`,
        [d.id]
      );
      d.preferences = prefs; // attach preferences
    }

    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});



// Driver profile
app.get('/api/driver/:id/profile', async (req, res) => {
  try {
    const driverId = req.params.id;
    const [[profile]] = await pool.query(
      'SELECT id, username, full_name, phone, onboarded FROM users WHERE id=? AND role="driver"',
      [driverId]
    );
    if (!profile) return fail(res, 'Not found', 404);
    const [prefs] = await pool.query(
      'SELECT pref_order, route_id FROM driver_preferences WHERE driver_id=? ORDER BY pref_order',
      [driverId]
    );
    ok(res, { profile, preferences: prefs });
  } catch (e) { console.error(e); fail(res); }
});

// Save driver onboarding
app.post('/api/driver-onboard', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { driver_id, full_name, phone, preferences } = req.body;
    await conn.beginTransaction();

    await conn.query(
      'UPDATE users SET full_name=?, phone=?, onboarded=1 WHERE id=? AND role="driver"',
      [full_name, phone, driver_id]
    );

    await conn.query('DELETE FROM driver_preferences WHERE driver_id=?', [driver_id]);
    if (Array.isArray(preferences)) {
      for (let i = 0; i < preferences.length; i++) {
        if (!preferences[i]) continue;
        await conn.query(
          'INSERT INTO driver_preferences (driver_id, pref_order, route_id) VALUES (?,?,?)',
          [driver_id, i + 1, preferences[i]]
        );
      }
    }

    await conn.commit();
    ok(res, { onboarded: true });
  } catch (e) {
    await conn.rollback();
    console.error(e); fail(res, 'Onboarding failed', 500);
  } finally { conn.release(); }
});

// ====== ASSIGNMENTS ======
app.get('/api/assignments', async (req, res) => {
  try {
    const { driver_id, route_id } = req.query;
    let sql = `
      SELECT a.id, a.route_id, r.name AS route_name, 
             a.bus_id, b.bus_no, b.bus_number, 
             a.driver_id, u.username AS driver_username
      FROM assignments a
      JOIN routes r ON r.id=a.route_id
      JOIN buses b ON b.id=a.bus_id
      JOIN users u ON u.id=a.driver_id
    `;
    const where = [];
    const params = [];
    if (driver_id) { where.push('a.driver_id=?'); params.push(driver_id); }
    if (route_id) { where.push('a.route_id=?'); params.push(route_id); }
    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY a.id';
    const [rows] = await pool.query(sql, params);
    ok(res, rows);
  } catch (e) { console.error(e); fail(res); }
});

// Create assignment
app.post('/api/assignments', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { route_id, bus_id, driver_id } = req.body;
    await conn.beginTransaction();

    const [[bus]] = await conn.query('SELECT status FROM buses WHERE id=? FOR UPDATE', [bus_id]);
    if (!bus) { await conn.rollback(); return fail(res, 'Bus not found', 404); }
    if (bus.status !== 'available') { await conn.rollback(); return fail(res, 'Bus not available'); }

    const [existing] = await conn.query('SELECT id FROM assignments WHERE driver_id=?', [driver_id]);
    if (existing.length) { await conn.rollback(); return fail(res, 'Driver already assigned'); }

    await conn.query('INSERT INTO assignments (route_id,bus_id,driver_id) VALUES (?,?,?)', [route_id, bus_id, driver_id]);
    await conn.query('UPDATE buses SET status="assigned" WHERE id=?', [bus_id]);

    await conn.commit();
    ok(res, true);
  } catch (e) {
    await conn.rollback();
    console.error(e); fail(res);
  } finally { conn.release(); }
});

// Unassign by driver id
app.post('/api/unassign-driver', async (req, res) => {
  const { driver_id } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[asg]] = await conn.query('SELECT id, bus_id FROM assignments WHERE driver_id=? FOR UPDATE', [driver_id]);
    if (!asg) { await conn.rollback(); return fail(res, 'Not assigned', 404); }

    await conn.query('DELETE FROM assignments WHERE id=?', [asg.id]);
    await conn.query('UPDATE buses SET status="available" WHERE id=?', [asg.bus_id]);

    await conn.commit();
    ok(res, true);
  } catch (e) {
    await conn.rollback();
    console.error(e); fail(res);
  } finally { conn.release(); }
});


// ====== AUTO-ASSIGN ======
app.post('/api/auto-assign', async (_req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [drivers] = await conn.query(`
      SELECT u.id, u.username
      FROM users u
      LEFT JOIN assignments a ON a.driver_id = u.id
      WHERE u.role='driver' AND u.onboarded=1 AND a.id IS NULL
      ORDER BY u.id
    `);

    const [buses] = await conn.query(`SELECT id FROM buses WHERE status='available' ORDER BY id`);
    const freeBusIds = buses.map(b => b.id);

    const assigned = [];
    const skipped = [];

    for (const d of drivers) {
      const [prefs] = await conn.query(
        `SELECT route_id FROM driver_preferences WHERE driver_id=? ORDER BY pref_order`,
        [d.id]
      );

      let done = false;
      for (const p of prefs) {
        if (!freeBusIds.length) break;
        const busId = freeBusIds.shift();
        await conn.query('INSERT INTO assignments (route_id,bus_id,driver_id) VALUES (?,?,?)',
          [p.route_id, busId, d.id]);
        await conn.query('UPDATE buses SET status="assigned" WHERE id=?', [busId]);
        assigned.push({ driver_id: d.id, bus_id: busId, route_id: p.route_id });
        done = true;
        break;
      }
      if (!done) skipped.push(d.id);
    }

    await conn.commit();
    ok(res, { assigned, skipped });
  } catch (e) {
    await conn.rollback();
    console.error(e); fail(res); }
  finally { conn.release(); }
});

// ====== LIVE BUS LOCATION ======
app.post('/api/location', async (req, res) => {
  try {
    const { bus_id, lat, lng } = req.body;
    await pool.query(
      `INSERT INTO bus_locations (bus_id, last_lat, last_lng) VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE last_lat=VALUES(last_lat), last_lng=VALUES(last_lng), updated_at=CURRENT_TIMESTAMP`,
      [bus_id, lat, lng]
    );
    ok(res, true);
  } catch (e) { console.error(e); fail(res); }
});

app.get('/api/location', async (req, res) => {
  try {
    const { bus_id } = req.query;
    if (!bus_id) return fail(res, 'bus_id required');
    const [rows] = await pool.query('SELECT bus_id, last_lat, last_lng, updated_at FROM bus_locations WHERE bus_id=?', [bus_id]);
    ok(res, rows[0] || null);
  } catch (e) { console.error(e); fail(res); }
});

// ====== START ======
const PORT = 3000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
