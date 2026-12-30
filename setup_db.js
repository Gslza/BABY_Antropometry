const mysql = require('mysql2/promise');

async function setupDatabase() {
  console.log('Memulai inisialisasi database...');

  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: ''
  });

  try {
    await connection.query('CREATE DATABASE IF NOT EXISTS db_stunting');
    console.log('Database db_stunting siap.');
    await connection.query('USE db_stunting');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS bayi (
          id_bayi INT AUTO_INCREMENT PRIMARY KEY,
          nama VARCHAR(100) NOT NULL,
          tanggal_lahir DATE NOT NULL,
          jenis_kelamin ENUM('L', 'P') NOT NULL,
          nama_ortu VARCHAR(100),
          no_wa_ortu VARCHAR(15)
      )
    `);
    console.log('Tabel bayi siap.');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS who_pbu_lms (
          id INT AUTO_INCREMENT PRIMARY KEY,
          jenis_kelamin ENUM('L', 'P') NOT NULL,
          usia_bulan INT NOT NULL,
          l DECIMAL(6,4) NOT NULL,
          m DECIMAL(6,4) NOT NULL,
          s DECIMAL(6,4) NOT NULL,
          UNIQUE KEY uq_gender_usia (jenis_kelamin, usia_bulan)
      )
    `);
    console.log('Tabel who_pbu_lms siap.');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS pengukuran (
          id_ukur INT AUTO_INCREMENT PRIMARY KEY,
          id_bayi INT NOT NULL,
          tanggal_ukur DATETIME DEFAULT CURRENT_TIMESTAMP,
          usia_bulan INT NOT NULL,
          berat_kg DECIMAL(4,2) NOT NULL,
          panjang_cm DECIMAL(5,2) NOT NULL,
          zscore_pbu DECIMAL(4,2) NOT NULL,
          status_stunting VARCHAR(30) NOT NULL,
          FOREIGN KEY (id_bayi) REFERENCES bayi(id_bayi) ON DELETE CASCADE
      )
    `);
    console.log('Tabel pengukuran siap.');

    console.log('Memasukkan data sampel (seed data)...');
    
    await connection.query(`
      INSERT IGNORE INTO bayi (id_bayi, nama, tanggal_lahir, jenis_kelamin, nama_ortu, no_wa_ortu) 
      VALUES (1, 'Budi Santoso', DATE_SUB(CURDATE(), INTERVAL 2 MONTH), 'L', 'Siti', '6281234567890')
    `);

    const lmsL = [
      ['L', 0, 1.0000, 49.8842, 0.0379],
      ['L', 1, 1.0000, 54.7244, 0.0356],
      ['L', 2, 1.0000, 58.4249, 0.0342]
    ];
    for (const [jk, u, l, m, s] of lmsL) {
      await connection.query(`INSERT IGNORE INTO who_pbu_lms (jenis_kelamin, usia_bulan, l, m, s) VALUES (?, ?, ?, ?, ?)`, [jk, u, l, m, s]);
    }

    const lmsP = [
      ['P', 0, 1.0000, 49.1477, 0.0379],
      ['P', 1, 1.0000, 53.6872, 0.0359],
      ['P', 2, 1.0000, 57.0673, 0.0347]
    ];
    for (const [jk, u, l, m, s] of lmsP) {
      await connection.query(`INSERT IGNORE INTO who_pbu_lms (jenis_kelamin, usia_bulan, l, m, s) VALUES (?, ?, ?, ?, ?)`, [jk, u, l, m, s]);
    }

    console.log('Inisialisasi selesai! Anda dapat menjalankan server sekarang.');

  } catch (error) {
    console.error('Terjadi kesalahan:', error);
  } finally {
    await connection.end();
  }
}

setupDatabase();
