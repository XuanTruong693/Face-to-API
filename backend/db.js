// backend/db.js
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '123456',   // đổi theo máy bạn
  database: 'face_db',
});

module.exports = pool;
