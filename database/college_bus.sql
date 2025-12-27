CREATE DATABASE IF NOT EXISTS college_bus;
USE college_bus;

-- Users (3 roles)
DROP TABLE IF EXISTS users;
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(100) NOT NULL,
  role ENUM('admin','driver','student') NOT NULL,
  full_name VARCHAR(100) DEFAULT NULL,
  phone VARCHAR(20) DEFAULT NULL,
  onboarded TINYINT(1) DEFAULT 0 -- 0 = not completed, 1 = completed
);

INSERT INTO users (username,password,role) VALUES
('admin1','admin123','admin'),
('driver1','driver123','driver'),
('driver2','driver123','driver'),
('student1','student123','student'),
('student2','student123','student');

-- Buses
DROP TABLE IF EXISTS buses;
CREATE TABLE buses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bus_no VARCHAR(20) NOT NULL,
  bus_number VARCHAR(20) UNIQUE NOT NULL,
  capacity INT NOT NULL DEFAULT 50,
  status ENUM('available','assigned','maintenance') DEFAULT 'available'
);

INSERT INTO buses (bus_no,bus_number,capacity,status) VALUES
('69','TN-33-AB-1001', 50,'available'),
('70','TN-33-AB-1002', 60,'available'),
('71','TN-33-AB-1003', 40,'available');

-- Routes
DROP TABLE IF EXISTS routes;
CREATE TABLE routes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  start_point VARCHAR(100) NOT NULL,
  end_point VARCHAR(100) NOT NULL,
  distance_km FLOAT NOT NULL DEFAULT 0
);

-- Stops (catalog)
DROP TABLE IF EXISTS stops;
CREATE TABLE stops (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  lat DECIMAL(10,6) NOT NULL,
  lng DECIMAL(10,6) NOT NULL,
  expected_students INT NOT NULL DEFAULT 30
);

-- Route ↔ Stops (ordered)
DROP TABLE IF EXISTS route_stops;
CREATE TABLE route_stops (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_id INT NOT NULL,
  stop_id INT NOT NULL,
  stop_order INT NOT NULL,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
  FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE CASCADE
);

-- Schedule (weekly)
DROP TABLE IF EXISTS schedules;
CREATE TABLE schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_id INT NOT NULL,
  day_of_week ENUM('Mon','Tue','Wed','Thu','Fri','Sat') NOT NULL,
  pickup_time TIME NOT NULL,
  drop_time TIME NOT NULL,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE
);

-- Assignments (bus+driver→route)
DROP TABLE IF EXISTS assignments;
CREATE TABLE assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_id INT NOT NULL,
  bus_id INT NOT NULL,
  driver_id INT NOT NULL,
  assigned_on DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
  FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE,
  FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Live locations (last known)
DROP TABLE IF EXISTS bus_locations;
CREATE TABLE bus_locations (
  bus_id INT PRIMARY KEY,
  last_lat DECIMAL(10,6),
  last_lng DECIMAL(10,6),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE
);

-- Driver preferences
DROP TABLE IF EXISTS driver_preferences;
CREATE TABLE driver_preferences (
  id INT AUTO_INCREMENT PRIMARY KEY,
  driver_id INT NOT NULL,
  pref_order INT NOT NULL,
  route_id INT NOT NULL,
  FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE
);

-- ===== Demo Data =====
INSERT INTO stops (name,lat,lng,expected_students) VALUES
('Kongu Engineering College (KEC)',11.274800,77.607000,0),
('Tiruppur Old Bus Stand',11.108500,77.349800,45),
('Avinashi',11.192500,77.268500,20),
('Coimbatore Gandhipuram',11.018300,76.972500,50),
('Perundurai Bus Stand',11.278300,77.587300,25),
('Erode Central Bus Stand',11.340000,77.717200,40);

INSERT INTO routes (name,start_point,end_point,distance_km) VALUES
('Tiruppur → KEC','Tiruppur','KEC',28.5),
('Coimbatore → KEC','Coimbatore','KEC',65.0),
('Erode → KEC','Erode','KEC',24.0);

INSERT INTO route_stops (route_id,stop_id,stop_order) VALUES
(1,2,1),(1,3,2),(1,1,3),
(2,4,1),(2,5,2),(2,1,3),
(3,6,1),(3,1,2);

INSERT INTO schedules (route_id,day_of_week,pickup_time,drop_time) VALUES
(1,'Mon','07:30:00','17:15:00'),(1,'Tue','07:30:00','17:15:00'),
(1,'Wed','07:30:00','17:15:00'),(1,'Thu','07:30:00','17:15:00'),
(1,'Fri','07:30:00','17:15:00'),(1,'Sat','07:30:00','13:15:00'),
(2,'Mon','07:00:00','17:15:00'),(2,'Tue','07:00:00','17:15:00'),
(2,'Wed','07:00:00','17:15:00'),(2,'Thu','07:00:00','17:15:00'),
(2,'Fri','07:00:00','17:15:00'),(2,'Sat','07:00:00','13:15:00'),
(3,'Mon','07:45:00','17:15:00'),(3,'Tue','07:45:00','17:15:00'),
(3,'Wed','07:45:00','17:15:00'),(3,'Thu','07:45:00','17:15:00'),
(3,'Fri','07:45:00','17:15:00'),(3,'Sat','07:45:00','13:15:00');

CREATE TABLE assignment_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  driver_id INT NOT NULL,
  response ENUM('pending','accepted','rejected') DEFAULT 'pending',
  reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE CASCADE
);
