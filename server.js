const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data'); 
const { generateLaporanPDF } = require('./pdf_generator');
const zcalc = require('./zscore_calculator');
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'; 
const TOKEN_FONNTE = process.env.TOKEN_FONNTE || 'TOKEN_FONNTE_KAMU_DISINI'; 
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


app.use(express.static(path.join(__dirname, 'public')));
if (!fs.existsSync(path.join(__dirname, 'public', 'laporan'))) {
  fs.mkdirSync(path.join(__dirname, 'public', 'laporan'), { recursive: true });
}
app.use('/laporan', express.static(path.join(__dirname, 'public', 'laporan')));


const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'db_stunting',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});


pool.query(`
  CREATE TABLE IF NOT EXISTS laporan_pdf (
    id_laporan INT PRIMARY KEY AUTO_INCREMENT,
    id_ukur INT,
    file_path VARCHAR(255),
    tanggal_generate DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_ukur) REFERENCES pengukuran(id_ukur) ON DELETE CASCADE
  )
`).catch(console.error);


let currentSensorData = {
  berat_kg: 0.0,
  panjang_cm: 0.0,
  last_update: null
};



app.post('/api/sensor/data', (req, res) => {
  const { berat_kg, panjang_cm } = req.body;
  if (berat_kg !== undefined && panjang_cm !== undefined) {
    currentSensorData = {
      berat_kg: parseFloat(berat_kg),
      panjang_cm: parseFloat(panjang_cm),
      last_update: new Date()
    };
    return res.json({ status: 'success', message: 'Sensor data updated' });
  }
  return res.status(400).json({ status: 'error', message: 'Data tidak lengkap' });
});

app.get('/api/sensor/data', (req, res) => {
  res.json({ status: 'success', data: currentSensorData });
});



app.get('/api/bayi/list', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id_bayi, nama, jenis_kelamin, nama_ortu FROM bayi ORDER BY nama ASC');
    res.json({ status: 'success', data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});

app.post('/api/bayi', async (req, res) => {
  const { nama, tanggal_lahir, jenis_kelamin, nama_ortu, no_wa_ortu } = req.body;
  if (!nama || !tanggal_lahir || !jenis_kelamin) {
    return res.status(400).json({ status: 'error', message: 'Data tidak lengkap' });
  }
  try {
    const [result] = await pool.query(
      'INSERT INTO bayi (nama, tanggal_lahir, jenis_kelamin, nama_ortu, no_wa_ortu) VALUES (?, ?, ?, ?, ?)',
      [nama, tanggal_lahir, jenis_kelamin, nama_ortu, no_wa_ortu]
    );
    res.json({ status: 'success', message: 'Bayi berhasil didaftarkan', data: { id_bayi: result.insertId } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Gagal menambahkan bayi' });
  }
});


app.delete('/api/bayi/:id', async (req, res) => {
  try {
    const id = req.params.id;
    await pool.query('DELETE FROM bayi WHERE id_bayi = ?', [id]);
    res.json({ status: 'success', message: 'Data bayi berhasil dihapus' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Gagal menghapus data bayi' });
  }
});


app.get('/api/bayi/:id/riwayat', async (req, res) => {
  try {
    const id = req.params.id;
    const [bayiRows] = await pool.query('SELECT * FROM bayi WHERE id_bayi = ?', [id]);
    if (bayiRows.length === 0) return res.status(404).json({ status: 'error', message: 'Bayi tidak ditemukan' });
    
    const [riwayatRows] = await pool.query(`
      SELECT p.*, l.file_path as pdf_url 
      FROM pengukuran p 
      LEFT JOIN laporan_pdf l ON p.id_ukur = l.id_ukur 
      WHERE p.id_bayi = ? 
      ORDER BY p.tanggal_ukur ASC
    `, [id]);
    
    res.json({ status: 'success', data: { profil: bayiRows[0], riwayat: riwayatRows } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});


app.post('/api/pengukuran', async (req, res) => {
  const { id_bayi, berat_kg, panjang_cm } = req.body;

  if (!id_bayi || !berat_kg || !panjang_cm) {
    return res.status(400).json({ status: 'error', message: 'Data tidak lengkap' });
  }

  try {
    const [rowsBayi] = await pool.query(
      `SELECT id_bayi, nama, jenis_kelamin, nama_ortu, no_wa_ortu,
              PERIOD_DIFF(EXTRACT(YEAR_MONTH FROM CURDATE()), EXTRACT(YEAR_MONTH FROM tanggal_lahir)) AS usia_bulan 
       FROM bayi WHERE id_bayi = ?`,
      [id_bayi]
    );

    if (rowsBayi.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Bayi tidak ditemukan' });
    }

    const bayi = rowsBayi[0];
    const usiaBulan = parseInt(bayi.usia_bulan);

    const [rowsRef] = await pool.query(
      `SELECT * FROM who_pbu WHERE jenis_kelamin = ? AND umur_bulan = ?`,
      [bayi.jenis_kelamin, usiaBulan]
    );

    if (rowsRef.length === 0) {
      return res.status(404).json({ 
        status: 'error', 
        message: `Tabel referensi WHO untuk usia ${usiaBulan} bulan (${bayi.jenis_kelamin}) belum tersedia.` 
      });
    }

    const refData = rowsRef[0];
    const zscore = zcalc.hitungZScoreAsimetris(parseFloat(panjang_cm), refData);
    const zscoreFormatted = parseFloat(zscore.toFixed(2));

    let statusStunting = 'Normal';
    if (zscoreFormatted < -3.00) {
      statusStunting = 'Severely Stunted';
    } else if (zscoreFormatted < -2.00) {
      statusStunting = 'Stunted';
    }

    const insertQuery = `
      INSERT INTO pengukuran (id_bayi, usia_bulan, berat_kg, panjang_cm, zscore_pbu, status_stunting)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [resultInsert] = await pool.query(insertQuery, [
      id_bayi, usiaBulan, berat_kg, panjang_cm, zscoreFormatted, statusStunting
    ]);

    const fileName = `laporan_${id_bayi}_${Date.now()}.pdf`;
    const outputPath = path.join(__dirname, 'public', 'laporan', fileName);
    const pdfData = {
      nama_bayi: bayi.nama,
      jenis_kelamin: bayi.jenis_kelamin,
      nama_ortu: bayi.nama_ortu,
      usia_bulan: usiaBulan,
      berat_kg: parseFloat(berat_kg),
      panjang_cm: parseFloat(panjang_cm),
      zscore_pbu: zscoreFormatted,
      status_stunting: statusStunting
    };
    
    await generateLaporanPDF(pdfData, outputPath);
    const publicPdfUrl = `${BASE_URL}/laporan/${fileName}`;

    await pool.query('INSERT INTO laporan_pdf (id_ukur, file_path) VALUES (?, ?)', [resultInsert.insertId, publicPdfUrl]);

    return res.status(201).json({
      status: 'success',
      message: 'Pengukuran berhasil disimpan & PDF dibuat.',
      data: {
        ...pdfData,
        id_ukur: resultInsert.insertId,
        pdf_url: publicPdfUrl
      }
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});


app.post('/api/pengukuran/:id/kirim-wa', async (req, res) => {
  const idUkur = req.params.id;

  if (!TOKEN_FONNTE || TOKEN_FONNTE === 'TOKEN_FONNTE_KAMU_DISINI') {
    return res.status(400).json({ status: 'error', message: 'Token Fonnte belum dikonfigurasi (set environment variable TOKEN_FONNTE)' });
  }

  try {
    const query = `
      SELECT b.nama_ortu, b.nama, b.no_wa_ortu, p.status_stunting, l.file_path as pdf_url
      FROM pengukuran p
      JOIN bayi b ON p.id_bayi = b.id_bayi
      LEFT JOIN laporan_pdf l ON p.id_ukur = l.id_ukur
      WHERE p.id_ukur = ?
    `;
    const [rows] = await pool.query(query, [idUkur]);

    if (rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Data pengukuran tidak ditemukan' });
    }

    const data = rows[0];

    if (!data.no_wa_ortu || data.no_wa_ortu.length < 9) {
      return res.status(400).json({ status: 'error', message: 'Nomor WhatsApp orang tua tidak valid atau kosong' });
    }

    if (!data.pdf_url) {
      return res.status(400).json({ status: 'error', message: 'File PDF belum digenerate untuk pengukuran ini' });
    }

    const fileName = data.pdf_url.substring(data.pdf_url.lastIndexOf('/') + 1);
    const localFilePath = path.join(__dirname, 'public', 'laporan', fileName);

    if (!fs.existsSync(localFilePath)) {
      return res.status(404).json({ status: 'error', message: 'File PDF tidak ditemukan di server' });
    }

    const form = new FormData();
    form.append('target', data.no_wa_ortu);
    form.append('message', `Halo Bpk/Ibu ${data.nama_ortu},\nBerikut terlampir laporan hasil pengukuran antropometri untuk ananda *${data.nama}*.\nStatus Pertumbuhan (WHO): *${data.status_stunting}*.`);
    form.append('filename', fileName);
    form.append('file', fs.createReadStream(localFilePath));

    const response = await axios.post('https://api.fonnte.com/send', form, {
      headers: {
        Authorization: TOKEN_FONNTE,
        ...form.getHeaders()
      }
    });

    console.log('Fonnte response:', JSON.stringify(response.data));
    console.log('WhatsApp berhasil dikirim ke', data.no_wa_ortu);

    res.json({ status: 'success', message: 'Laporan berhasil dikirim ke WhatsApp' });
  } catch (err) {
    console.error('Error saat mengirim WA:', err.response ? JSON.stringify(err.response.data) : err.message);
    res.status(500).json({ status: 'error', message: 'Gagal mengirim pesan melalui API Fonnte' });
  }
});


app.get('/api/dashboard/bayi', async (req, res) => {
  try {
    const query = `
      SELECT b.id_bayi, b.nama, b.jenis_kelamin, b.nama_ortu, b.no_wa_ortu,
             p.id_ukur, p.tanggal_ukur, p.berat_kg, p.panjang_cm, p.zscore_pbu, p.status_stunting,
             l.file_path as pdf_url
      FROM bayi b
      LEFT JOIN pengukuran p ON b.id_bayi = p.id_bayi
      LEFT JOIN laporan_pdf l ON p.id_ukur = l.id_ukur
      WHERE p.id_ukur = (
          SELECT MAX(id_ukur) FROM pengukuran WHERE id_bayi = b.id_bayi
      ) OR p.id_ukur IS NULL
      ORDER BY p.tanggal_ukur DESC
    `;
    const [rows] = await pool.query(query);
    res.json({ status: 'success', data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});

app.get('/api/dashboard/stats', async (req, res) => {
  try {
    const [rowsTotal] = await pool.query('SELECT COUNT(*) as total FROM bayi');
    const [rowsStatus] = await pool.query(`
      SELECT status_stunting, COUNT(*) as count 
      FROM pengukuran p
      INNER JOIN (
        SELECT id_bayi, MAX(id_ukur) as max_id FROM pengukuran GROUP BY id_bayi
      ) latest ON p.id_ukur = latest.max_id
      GROUP BY status_stunting
    `);
    
    res.json({ 
      status: 'success', 
      data: {
        total_bayi: rowsTotal[0].total,
        status_distribusi: rowsStatus
      } 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
});

app.get('/api/export/csv', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT b.nama, b.jenis_kelamin, b.nama_ortu, b.no_wa_ortu,
             p.tanggal_ukur, p.usia_bulan, p.berat_kg, p.panjang_cm, p.zscore_pbu, p.status_stunting
      FROM bayi b
      LEFT JOIN pengukuran p ON b.id_bayi = p.id_bayi
      ORDER BY b.nama ASC, p.tanggal_ukur DESC
    `);

    let csv = 'Nama Bayi,Jenis Kelamin,Nama Ortu,No WA,Tanggal Ukur,Usia (Bulan),Berat (kg),Panjang (cm),Z-Score,Status\n';
    rows.forEach(r => {
      const tgl = r.tanggal_ukur ? new Date(r.tanggal_ukur).toLocaleDateString('id-ID') : '-';
      csv += `"${r.nama}","${r.jenis_kelamin}","${r.nama_ortu || ''}","${r.no_wa_ortu || ''}","${tgl}","${r.usia_bulan || ''}","${r.berat_kg || ''}","${r.panjang_cm || ''}","${r.zscore_pbu || ''}","${r.status_stunting || ''}"\n`;
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=data_stunting.csv');
    res.send('\uFEFF' + csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: 'Gagal export CSV' });
  }
});

app.listen(3000, () => {
  console.log('Server Backend MySQL aktif di http://localhost:3000');
});