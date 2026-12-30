let stuntingChartInstance = null;
let stuntingChartLaporanInstance = null;
let riwayatChartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
  loadDataBayi();
  loadStats();
  loadBayiDropdown();

  setInterval(fetchLiveSensor, 1000);

  document.getElementById('searchBayi').addEventListener('input', function(e) {
    const term = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#bayiTable tbody tr');
    rows.forEach(row => {
      const name = row.children[0]?.textContent.toLowerCase() || '';
      const ortu = row.children[2]?.textContent.toLowerCase() || '';
      if (name.includes(term) || ortu.includes(term)) {
        row.style.display = '';
      } else {
        row.style.display = 'none';
      }
    });
  });

  const savedTheme = localStorage.getItem('theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
});


function showSection(sectionId, linkEl) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  
  const target = document.getElementById('section-' + sectionId);
  if (target) target.classList.add('active');
  
  document.querySelectorAll('.sidebar-nav li').forEach(li => li.classList.remove('active'));
  if (linkEl) linkEl.closest('li').classList.add('active');
  
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('active');
  
  if (sectionId === 'laporan') {
    loadStats(); 
  }
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  sidebar.classList.toggle('open');
  overlay.classList.toggle('active');
}


function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
}


async function loadDataBayi() {
  const tbody = document.querySelector('#bayiTable tbody');
  tbody.innerHTML = '<tr><td colspan="9" class="text-center">Memuat data...</td></tr>';

  try {
    const response = await fetch('/api/dashboard/bayi');
    const result = await response.json();

    if (result.status === 'success') {
      const data = result.data;
      if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center">Belum ada data bayi terdaftar.</td></tr>';
        return;
      }

      tbody.innerHTML = '';
      data.forEach(bayi => {
        let badgeClass = 'badge-default';
        if (bayi.status_stunting === 'Normal') badgeClass = 'badge-green';
        else if (bayi.status_stunting === 'Stunted') badgeClass = 'badge-orange';
        else if (bayi.status_stunting === 'Severely Stunted') badgeClass = 'badge-red';

        const btnRiwayat = `<button class="btn-icon" title="Lihat Riwayat" onclick="bukaModalRiwayat(${bayi.id_bayi}, '${bayi.nama}')">📊</button>`;
        const btnPdf = bayi.pdf_url ? `<a href="${bayi.pdf_url}" target="_blank" class="btn-icon" title="Unduh PDF">📄</a>` : '';
        const btnWa = bayi.id_ukur ? `<button class="btn-icon" title="Kirim via WhatsApp" onclick="kirimWa(${bayi.id_ukur}, this)">📲</button>` : '';
        const btnHapus = `<button class="btn-icon" title="Hapus Bayi" onclick="hapusBayi(${bayi.id_bayi}, '${bayi.nama}')">🗑️</button>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${bayi.nama}</strong></td>
          <td>${bayi.jenis_kelamin === 'L' ? '♂️' : '♀️'}</td>
          <td>${bayi.nama_ortu || '-'}</td>
          <td>${bayi.tanggal_ukur ? new Date(bayi.tanggal_ukur).toLocaleDateString('id-ID') : '-'}</td>
          <td>${bayi.berat_kg ? bayi.berat_kg : '-'}</td>
          <td>${bayi.panjang_cm ? bayi.panjang_cm : '-'}</td>
          <td>${bayi.zscore_pbu != null ? bayi.zscore_pbu : '-'}</td>
          <td><span class="badge ${badgeClass}">${bayi.status_stunting || 'Belum Diukur'}</span></td>
          <td>${btnRiwayat} ${btnPdf} ${btnWa} ${btnHapus}</td>
        `;
        tbody.appendChild(tr);
      });
    }
  } catch (error) {
    console.error('Error loading data:', error);
    tbody.innerHTML = '<tr><td colspan="9" class="text-center" style="color:var(--red)">Gagal memuat data</td></tr>';
  }
}

async function loadStats() {
  try {
    const response = await fetch('/api/dashboard/stats');
    const result = await response.json();

    if (result.status === 'success') {
      const data = result.data;
      document.getElementById('totalBayi').innerText = data.total_bayi;

      let normal = 0, stunted = 0, severe = 0;
      data.status_distribusi.forEach(item => {
        if (item.status_stunting === 'Normal') normal = item.count;
        if (item.status_stunting === 'Stunted') stunted = item.count;
        if (item.status_stunting === 'Severely Stunted') severe = item.count;
      });

      document.getElementById('totalNormal').innerText = normal;
      document.getElementById('totalStunted').innerText = stunted;
      document.getElementById('totalSevere').innerText = severe;

      renderChart('stuntingChart', normal, stunted, severe, 'stuntingChartInstance');
      
      const laporanCanvas = document.getElementById('stuntingChartLaporan');
      if (laporanCanvas) {
        renderChart('stuntingChartLaporan', normal, stunted, severe, 'stuntingChartLaporanInstance');
      }
    }
  } catch (error) {
    console.error('Error loading stats:', error);
  }
}

function renderChart(canvasId, normal, stunted, severe, instanceKey) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  
  if (instanceKey === 'stuntingChartInstance' && stuntingChartInstance) stuntingChartInstance.destroy();
  if (instanceKey === 'stuntingChartLaporanInstance' && stuntingChartLaporanInstance) stuntingChartLaporanInstance.destroy();

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#9aa0a6' : '#5f6368';

  const chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Normal', 'Stunted', 'Severely Stunted'],
      datasets: [{
        data: [normal, stunted, severe],
        backgroundColor: ['#00b894', '#fdcb6e', '#ff6b6b'],
        borderWidth: 0,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            font: { family: 'Inter', size: 12, weight: '500' },
            padding: 20,
            color: textColor,
            usePointStyle: true,
            pointStyleWidth: 10
          }
        }
      },
      cutout: '72%'
    }
  });

  if (instanceKey === 'stuntingChartInstance') stuntingChartInstance = chart;
  if (instanceKey === 'stuntingChartLaporanInstance') stuntingChartLaporanInstance = chart;
}


let currentLiveBerat = 0;
let currentLivePanjang = 0;

async function fetchLiveSensor() {
  try {
    const response = await fetch('/api/sensor/data');
    const result = await response.json();
    if (result.status === 'success' && result.data) {
      currentLiveBerat = result.data.berat_kg;
      currentLivePanjang = result.data.panjang_cm;
      
      document.getElementById('liveBerat').innerText = currentLiveBerat.toFixed(2);
      document.getElementById('livePanjang').innerText = currentLivePanjang.toFixed(1);
      
      const lastUpdate = new Date(result.data.last_update);
      const now = new Date();
      const statusEl = document.getElementById('sensorStatus');
      if (result.data.last_update && (now - lastUpdate) < 15000) {
        statusEl.innerText = '🟢 Sensor Aktif';
        statusEl.style.color = 'var(--green)';
      } else {
        statusEl.innerText = '🔴 Sensor Offline';
        statusEl.style.color = 'var(--red)';
      }
    }
  } catch (err) {
  }
}


async function loadBayiDropdown() {
  try {
    const response = await fetch('/api/bayi/list');
    const result = await response.json();
    if (result.status === 'success') {
      const select = document.getElementById('pilihBayi');
      while (select.options.length > 1) select.remove(1);
      
      result.data.forEach(bayi => {
        const option = document.createElement('option');
        option.value = bayi.id_bayi;
        option.text = `${bayi.nama} (${bayi.jenis_kelamin === 'L' ? '♂️' : '♀️'}) — ${bayi.nama_ortu}`;
        select.appendChild(option);
      });
      
      select.addEventListener('change', (e) => {
        document.getElementById('btnSimpan').disabled = (e.target.value === '');
      });
    }
  } catch (err) {
    console.error('Error loading bayi list:', err);
  }
}


async function simpanPengukuran() {
  const idBayi = document.getElementById('pilihBayi').value;
  if (!idBayi) return showToast('Pilih bayi terlebih dahulu!', 'warning');
  if (currentLiveBerat === 0 && currentLivePanjang === 0) return showToast('Data sensor masih 0. Pastikan ESP32 mengirim data.', 'warning');

  const btn = document.getElementById('btnSimpan');
  btn.innerText = 'Menyimpan...';
  btn.disabled = true;

  try {
    const response = await fetch('/api/pengukuran', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id_bayi: idBayi,
        berat_kg: currentLiveBerat,
        panjang_cm: currentLivePanjang
      })
    });
    
    const result = await response.json();
    if (result.status === 'success') {
      showToast(`Berhasil! Status: ${result.data.status_stunting}`, 'success');
      loadDataBayi();
      loadStats();
      document.getElementById('pilihBayi').value = '';
      btn.disabled = true;
    } else {
      showToast('Gagal: ' + result.message, 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Terjadi kesalahan jaringan.', 'error');
  } finally {
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Simpan & Klasifikasi`;
  }
}


function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  let icon = 'ℹ️';
  if (type === 'success') icon = '✅';
  if (type === 'error') icon = '❌';
  if (type === 'warning') icon = '⚠️';
  
  toast.innerHTML = `<span>${icon}</span><div>${message}</div>`;
  container.appendChild(toast);
  
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}


function bukaModalBayi() {
  document.getElementById('modalBayi').classList.add('active');
}

function tutupModalBayi() {
  document.getElementById('modalBayi').classList.remove('active');
  document.getElementById('formTambahBayi').reset();
}

async function submitBayi(e) {
  e.preventDefault();
  const btn = document.getElementById('btnSubmitBayi');
  btn.innerText = 'Menyimpan...';
  btn.disabled = true;

  const data = {
    nama: document.getElementById('inputNamaBayi').value,
    tanggal_lahir: document.getElementById('inputTglLahir').value,
    jenis_kelamin: document.getElementById('inputGender').value,
    nama_ortu: document.getElementById('inputNamaOrtu').value,
    no_wa_ortu: document.getElementById('inputNoWa').value
  };

  try {
    const response = await fetch('/api/bayi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (result.status === 'success') {
      showToast('Bayi baru berhasil didaftarkan!', 'success');
      tutupModalBayi();
      loadBayiDropdown();
      loadDataBayi();
      loadStats();
    } else {
      showToast('Gagal: ' + result.message, 'error');
    }
  } catch (err) {
    showToast('Terjadi kesalahan jaringan.', 'error');
  } finally {
    btn.innerText = 'Simpan';
    btn.disabled = false;
  }
}


async function hapusBayi(idBayi, nama) {
  if (!confirm(`Hapus data bayi "${nama}"? Semua riwayat pengukurannya juga akan terhapus.`)) return;
  
  try {
    const response = await fetch(`/api/bayi/${idBayi}`, { method: 'DELETE' });
    const result = await response.json();
    if (result.status === 'success') {
      showToast('Data bayi berhasil dihapus.', 'success');
      loadDataBayi();
      loadStats();
      loadBayiDropdown();
    } else {
      showToast('Gagal: ' + result.message, 'error');
    }
  } catch (err) {
    showToast('Terjadi kesalahan jaringan.', 'error');
  }
}


async function bukaModalRiwayat(idBayi, namaBayi) {
  document.getElementById('riwayatNamaBayi').innerText = ` — ${namaBayi}`;
  document.getElementById('tbodyRiwayat').innerHTML = '<tr><td colspan="7" class="text-center">Memuat riwayat...</td></tr>';
  document.getElementById('modalRiwayat').classList.add('active');

  try {
    const response = await fetch(`/api/bayi/${idBayi}/riwayat`);
    const result = await response.json();
    if (result.status === 'success') {
      renderTableRiwayat(result.data.riwayat);
      renderChartRiwayat(result.data.riwayat);
    }
  } catch (err) {
    showToast('Gagal menarik data riwayat', 'error');
  }
}

function tutupModalRiwayat() {
  document.getElementById('modalRiwayat').classList.remove('active');
}

function renderTableRiwayat(riwayat) {
  const tbody = document.getElementById('tbodyRiwayat');
  tbody.innerHTML = '';
  if (riwayat.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center">Belum ada riwayat pengukuran.</td></tr>';
    return;
  }

  riwayat.forEach(item => {
    let badgeClass = 'badge-default';
    if (item.status_stunting === 'Normal') badgeClass = 'badge-green';
    else if (item.status_stunting === 'Stunted') badgeClass = 'badge-orange';
    else if (item.status_stunting === 'Severely Stunted') badgeClass = 'badge-red';

    const btnPdf = item.pdf_url ? `<a href="${item.pdf_url}" target="_blank" class="btn-icon" title="Unduh PDF">📄</a>` : '-';
    const btnWa = `<button class="btn-icon" title="Kirim via WhatsApp" onclick="kirimWa(${item.id_ukur}, this)">📲</button>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${new Date(item.tanggal_ukur).toLocaleDateString('id-ID')}</td>
      <td>${item.usia_bulan} bln</td>
      <td>${item.berat_kg}</td>
      <td>${item.panjang_cm}</td>
      <td><strong>${item.zscore_pbu}</strong></td>
      <td><span class="badge ${badgeClass}">${item.status_stunting}</span></td>
      <td>${btnPdf} ${btnWa}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderChartRiwayat(riwayat) {
  const canvas = document.getElementById('riwayatChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  
  if (riwayatChartInstance) riwayatChartInstance.destroy();

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#9aa0a6' : '#5f6368';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';

  const labels = riwayat.map(r => r.usia_bulan + ' bln');
  const dataZScore = riwayat.map(r => r.zscore_pbu);

  riwayatChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Z-Score (Panjang/Usia)',
        data: dataZScore,
        borderColor: '#6c5ce7',
        backgroundColor: 'rgba(108, 92, 231, 0.1)',
        tension: 0.3,
        fill: true,
        pointRadius: 5,
        pointBackgroundColor: '#6c5ce7',
        pointBorderColor: isDark ? '#1a1d27' : '#ffffff',
        pointBorderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          min: -6,
          max: 4,
          title: { display: true, text: 'Z-Score', color: textColor },
          grid: { color: gridColor },
          ticks: { color: textColor }
        },
        x: {
          title: { display: true, text: 'Usia Bayi', color: textColor },
          grid: { color: gridColor },
          ticks: { color: textColor }
        }
      },
      plugins: {
        legend: {
          labels: { color: textColor, font: { family: 'Inter' } }
        }
      }
    }
  });
}


async function kirimWa(idUkur, btnElement) {
  if (!confirm('Kirim laporan ini ke WhatsApp orang tua?')) return;
  
  const originalText = btnElement.innerText;
  btnElement.innerText = '⏳';
  btnElement.disabled = true;

  try {
    const response = await fetch(`/api/pengukuran/${idUkur}/kirim-wa`, { method: 'POST' });
    const result = await response.json();
    
    if (result.status === 'success') {
      showToast('Pesan WhatsApp berhasil dikirim! 🎉', 'success');
    } else {
      showToast('Gagal: ' + result.message, 'error');
    }
  } catch (err) {
    showToast('Terjadi kesalahan jaringan.', 'error');
  } finally {
    btnElement.innerText = originalText;
    btnElement.disabled = false;
  }
}
