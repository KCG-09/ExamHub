const { Pool } = require("pg");
const dotenv = require("dotenv");
const path = require("path");

// Load .env from the same folder as this file
dotenv.config({
    path: path.join(__dirname, ".env")
});

console.log("Database configuration:");
console.log("Host:", process.env.DB_HOST);
console.log("Port:", process.env.DB_PORT);
console.log("Database:", process.env.DB_NAME);
console.log("User:", process.env.DB_USER);
console.log("Password loaded:", process.env.DB_PASSWORD ? "YES" : "NO");
console.log("Password type:", typeof process.env.DB_PASSWORD);
console.log("Password length:", process.env.DB_PASSWORD?.length);

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
});

module.exports = pool;