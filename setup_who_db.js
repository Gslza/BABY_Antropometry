const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function setupWhoDB() {
  const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'db_stunting'
  });

  try {
    console.log("Membaca data dari who_standards.json...");
    const dataPath = path.join(__dirname, 'data', 'who_standards.json');
    const whoData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

    console.log("Membuat tabel referensi WHO di database...");

    const tables = ['who_bbu', 'who_pbu', 'who_imtu'];
    for (const table of tables) {
      await pool.query(`DROP TABLE IF EXISTS ${table}`);
      await pool.query(`
        CREATE TABLE ${table} (
          id INT AUTO_INCREMENT PRIMARY KEY,
          jenis_kelamin ENUM('L', 'P'),
          umur_bulan INT,
          sd3neg FLOAT,
          sd2neg FLOAT,
          sd1neg FLOAT,
          median FLOAT,
          sd1pos FLOAT,
          sd2pos FLOAT,
          sd3pos FLOAT
        )
      `);
    }

    await pool.query(`DROP TABLE IF EXISTS who_bbpb`);
    await pool.query(`
      CREATE TABLE who_bbpb (
        id INT AUTO_INCREMENT PRIMARY KEY,
        jenis_kelamin ENUM('L', 'P'),
        panjang_cm FLOAT,
        sd3neg FLOAT,
        sd2neg FLOAT,
        sd1neg FLOAT,
        median FLOAT,
        sd1pos FLOAT,
        sd2pos FLOAT,
        sd3pos FLOAT
      )
    `);

    console.log("Memasukkan data ke tabel...");

    const insertData = async (tableName, sourceData, isBBPB = false) => {
      const keys = ['L', 'P'];
      for (const jk of keys) {
        for (const row of sourceData[jk]) {
          if (isBBPB) {
            await pool.query(
              `INSERT INTO ${tableName} (jenis_kelamin, panjang_cm, sd3neg, sd2neg, sd1neg, median, sd1pos, sd2pos, sd3pos) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [jk, row.panjang_cm, row.sd3neg, row.sd2neg, row.sd1neg, row.median, row.sd1pos, row.sd2pos, row.sd3pos]
            );
          } else {
            await pool.query(
              `INSERT INTO ${tableName} (jenis_kelamin, umur_bulan, sd3neg, sd2neg, sd1neg, median, sd1pos, sd2pos, sd3pos) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [jk, row.umur_bulan, row.sd3neg, row.sd2neg, row.sd1neg, row.median, row.sd1pos, row.sd2pos, row.sd3pos]
            );
          }
        }
      }
    };

    await insertData('who_bbu', whoData.BB_U);
    await insertData('who_pbu', whoData.PB_U);
    await insertData('who_imtu', whoData.IMT_U);
    await insertData('who_bbpb', whoData.BB_PB, true);

    console.log("Berhasil! Semua data standar WHO (BBU, PBU, BBPB, IMTU) telah dimasukkan ke database.");
  } catch (error) {
    console.error("Terjadi kesalahan:", error);
  } finally {
    pool.end();
  }
}

setupWhoDB();
