const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * Generate PDF Laporan Antropometri (Desain Premium)
 * @param {Object} data Data pengukuran dan profil bayi
 * @param {String} outputPath Path output file PDF
 * @returns {Promise<String>} Promise yang me-resolve ke path file jika sukses
 */
function generateLaporanPDF(data, outputPath) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      const width = doc.page.width;
      const height = doc.page.height;
      
      const primary = '#0f172a';
      const secondary = '#475569';
      const muted = '#94a3b8';
      
      const boxBg = '#f8fafc';
      const boxBorder = '#e2e8f0';
      
      const red = '#ef4444';
      const orange = '#f97316';
      const green = '#22c55e';
      const grey = '#cbd5e1';
      
      const redBg = '#fef2f2';
      const orangeBg = '#fff7ed';
      const greenBg = '#f0fdf4';


      doc.roundedRect(20, 20, width - 40, height - 40, 5)
         .lineWidth(1)
         .strokeColor('#e2e8f0')
         .stroke();
     
      doc.roundedRect(25, 25, width - 50, height - 50, 5)
         .lineWidth(1)
         .strokeColor('#f1f5f9')
         .stroke();

      let y = 70;

      doc.font('Helvetica-Bold').fontSize(11).fillColor(secondary);
      doc.text('SISTEM MONITORING DETEKSI DINI', 0, y, { align: 'center', width: width });
      
      y += 15;
      doc.text('RISIKO STUNTING BERBASIS IOT', 0, y, { align: 'center', width: width });
      
      y += 35;
      doc.font('Helvetica-Bold').fontSize(20).fillColor(primary);
      doc.text('LAPORAN HASIL PENGUKURAN', 0, y, { align: 'center', width: width });
      
      y += 24;
      doc.text('ANTROPOMETRI', 0, y, { align: 'center', width: width });
      
      y += 45;


      const marginX = 45;
      const gap = 20;
      const boxWidth = (width - (marginX * 2) - gap) / 2;
      
      doc.roundedRect(marginX, y, boxWidth, 120, 10).fillAndStroke(boxBg, boxBorder);
      
      doc.fillColor(primary).font('Helvetica-Bold').fontSize(13);
      doc.text('Identitas Bayi', marginX + 15, y + 15);
      
      const lblX = marginX + 15;
      const valX = marginX + 110;
      let startY = y + 45;
      
      doc.font('Helvetica').fontSize(11).fillColor(secondary);
      doc.text('Nama', lblX, startY); doc.text(`: ${data.nama_bayi}`, valX, startY); startY += 18;
      doc.text('Jenis Kelamin', lblX, startY); doc.text(`: ${data.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}`, valX, startY); startY += 18;
      doc.text('Nama Orang Tua', lblX, startY); doc.text(`: ${data.nama_ortu}`, valX, startY); startY += 18;
      doc.text('Usia', lblX, startY); doc.text(`: ${data.usia_bulan} Bulan`, valX, startY);
      
      const rightX = marginX + boxWidth + gap;
      doc.roundedRect(rightX, y, boxWidth, 120, 10).fillAndStroke(boxBg, boxBorder);
      doc.fillColor(primary).font('Helvetica-Bold').fontSize(13);
      doc.text('Hasil Pengukuran Terkini', rightX + 15, y + 15);
      doc.font('Helvetica-Bold').fontSize(15).fillColor('#334155');
      doc.text(new Date().toISOString().split('T')[0], rightX + 45, y + 45);      
      doc.font('Helvetica-Bold').fontSize(16).fillColor(primary);
      doc.text(`${data.berat_kg} kg`, rightX + 45, y + 70);
      doc.text(`${data.panjang_cm} cm`, rightX + 45, y + 92);
      
      y += 140;


      doc.roundedRect(marginX, y, width - (marginX * 2), 165, 10).fillAndStroke(boxBg, boxBorder);
      
      doc.fillColor(primary).font('Helvetica-Bold').fontSize(13);
      doc.text('Klasifikasi Status Pertumbuhan (WHO)', marginX + 15, y + 15);
      
      const barX = marginX + 15;
      const barY = y + 70;
      const barW = width - (marginX * 2) - 30;
      const segW = barW / 7;
      
      doc.rect(barX, barY, segW*1, 8).fill(red);
      doc.rect(barX + segW*1, barY, segW*1, 8).fill(orange);
      doc.rect(barX + segW*2, barY, segW*4, 8).fill(green);
      doc.rect(barX + segW*6, barY, segW*1, 8).fill(grey);
      doc.font('Helvetica').fontSize(10).fillColor(secondary);
      doc.text('-3', barX + segW*1 - 6, barY + 15);
      doc.text('-2', barX + segW*2 - 6, barY + 15);
      doc.text('-1', barX + segW*3 - 6, barY + 15);
      doc.text('0', barX + segW*4 - 3, barY + 15);
      doc.text('+1', barX + segW*5 - 6, barY + 15);
      doc.text('+2', barX + segW*6 - 6, barY + 15);

      let z = data.zscore_pbu;
      if (z < -3.9) z = -3.9;
      if (z > 2.9) z = 2.9;
      
      const pinX = barX + ((z - (-4)) / 7) * barW;
      
      doc.roundedRect(pinX - 20, barY - 28, 40, 18, 4).fill('#1e293b');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
      doc.text(data.zscore_pbu.toString(), pinX - 20, barY - 23, { align: 'center', width: 40 });

      doc.moveTo(pinX, barY - 5).lineTo(pinX - 5, barY - 10).lineTo(pinX + 5, barY - 10).fill('#1e293b');

      doc.font('Helvetica').fontSize(11).fillColor(secondary);
      doc.text('Z-Score', marginX + 15, y + 42);

      let statTxtColor = green;
      if (data.status_stunting === 'Stunted') statTxtColor = orange;
      if (data.status_stunting === 'Severely Stunted') statTxtColor = red;
      doc.fillColor(statTxtColor).text(data.status_stunting, barX + barW - 60, y + 42, { align: 'right', width: 60 });

      let statBg = greenBg;
      if (data.status_stunting === 'Stunted') statBg = orangeBg;
      if (data.status_stunting === 'Severely Stunted') statBg = redBg;
      
      doc.roundedRect(marginX + 15, y + 115, barW, 35, 6).fill(statBg);
      doc.fillColor(statTxtColor).font('Helvetica-Bold').fontSize(15);
      doc.text(`Status: ${data.status_stunting.toUpperCase()}`, marginX + 15, y + 125, { align: 'center', width: barW });
      
      y += 185;

      doc.roundedRect(marginX, y, width - (marginX * 2), 100, 10).fillAndStroke(boxBg, boxBorder);
      
      doc.fillColor(primary).font('Helvetica-Bold').fontSize(13);
      doc.text('Rekomendasi / Tindak Lanjut', marginX + 15, y + 15);
      
      doc.font('Helvetica').fontSize(11).fillColor(secondary);
      let recText = 'Perkembangan anak Anda berada pada rentang normal. Terus berikan ASI eksklusif atau nutrisi seimbang sesuai usia, serta rutin kunjungi Posyandu.';
      if (data.status_stunting !== 'Normal') {
        recText = 'Terdapat indikasi perlambatan pertumbuhan dan risiko stunting. Segera konsultasikan hasil pengukuran ini dengan dokter spesialis anak atau tenaga kesehatan di Puskesmas terdekat untuk intervensi dan penanganan gizi lebih lanjut.';
      }
      doc.text(recText, marginX + 15, y + 45, { width: width - (marginX * 2) - 30, align: 'justify', lineGap: 3 });

      const footerY = height - 70;
      doc.font('Helvetica').fontSize(8).fillColor(muted);
      doc.text(`Generation : ${new Date().toLocaleString('id-ID')}`, 0, footerY, { align: 'right', width: width - 45 });
      doc.text('Dokumen ini dihasilkan secara otomatis oleh', 0, footerY + 14, { align: 'right', width: width - 45 });
      doc.font('Helvetica-Bold').text('Sistem Monitoring Antropometri Berbasis IoT', 0, footerY + 26, { align: 'right', width: width - 45 });

      doc.end();

      stream.on('finish', () => resolve(outputPath));
      stream.on('error', (err) => reject(err));
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateLaporanPDF };
