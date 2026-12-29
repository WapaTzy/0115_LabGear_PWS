const UMY_FACULTIES = {
  'Fakultas Teknik': ['Teknologi Informasi', 'Teknik Sipil', 'Teknik Elektro', 'Teknik Mesin'],
  'Fakultas Kedokteran dan Ilmu Kesehatan': ['Kedokteran', 'Kedokteran Gigi', 'Ilmu Keperawatan', 'Farmasi'],
  'Fakultas Pertanian': ['Agroteknologi', 'Agribisnis'],
  'Fakultas Ilmu Sosial dan Ilmu Politik': ['Ilmu Komunikasi', 'Ilmu Pemerintahan', 'Hubungan Internasional'],
  'Fakultas Ekonomi dan Bisnis': ['Manajemen', 'Akuntansi', 'Ekonomi'],
  'Fakultas Agama Islam': ['Pendidikan Agama Islam', 'Komunikasi dan Penyiaran Islam', 'Ekonomi Syariah'],
  'Fakultas Hukum': ['Ilmu Hukum'],
  'Fakultas Pendidikan Bahasa': ['Pendidikan Bahasa Inggris', 'Pendidikan Bahasa Arab', 'Pendidikan Bahasa Jepang'],
  'Program Vokasi': ['Teknologi Elektromedis', 'Teknologi Mesin', 'Teknologi Rekayasa Otomotif'],
}

const state = {
  accessToken: localStorage.getItem('lg_access') || '',
  refreshToken: localStorage.getItem('lg_refresh') || '',
  user: JSON.parse(localStorage.getItem('lg_user') || 'null'),
  authMode: 'login',
  regRole: 'MAHASISWA',
  tab: 'katalog',
  categories: [],
  equipments: [],
  loans: [],
  users: [],
  keys: [],
  chatHistory: [],
  chatOpen: false,
  searchEq: '',
  catFilter: 0,
  availOnly: false,
  loanStatus: 'ALL',
  searchLoan: '',
}

function saveAuth(payload) {
  state.accessToken = payload.access_token || ''
  state.refreshToken = payload.refresh_token || ''
  state.user = payload.user || null
  localStorage.setItem('lg_access', state.accessToken)
  localStorage.setItem('lg_refresh', state.refreshToken)
  localStorage.setItem('lg_user', JSON.stringify(state.user))
}

function clearAuth() {
  state.accessToken = ''
  state.refreshToken = ''
  state.user = null
  state.chatOpen = false
  localStorage.removeItem('lg_access')
  localStorage.removeItem('lg_refresh')
  localStorage.removeItem('lg_user')
}

function toast(msg, err = false) {
  const root = document.getElementById('toast-root')
  const el = document.createElement('div')
  el.className = 'toast' + (err ? ' err' : '')
  el.textContent = msg
  root.appendChild(el)
  setTimeout(() => el.remove(), 3500)
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) }
  if (state.accessToken) headers.Authorization = 'Bearer ' + state.accessToken
  if (opts.body && !(opts.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    opts.body = JSON.stringify(opts.body)
  }
  let res = await fetch('/api' + path, { ...opts, headers })
  if (res.status === 401 && state.refreshToken && !opts._retried) {
    const r = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: state.refreshToken }),
    })
    if (r.ok) {
      saveAuth(await r.json())
      return api(path, { ...opts, _retried: true })
    }
    clearAuth()
    render()
    throw new Error('Sesi berakhir, silakan login ulang.')
  }
  const isJson = res.headers.get('content-type')?.includes('application/json')
  const data = isJson ? await res.json() : await res.blob()
  if (!res.ok) throw new Error(data?.message || 'Permintaan gagal (' + res.status + ')')
  return data
}

function initials(name) {
  const p = String(name || 'U').trim().split(/\s+/).filter(Boolean)
  if (!p.length) return 'U'
  return p.length === 1 ? p[0].slice(0, 2).toUpperCase() : (p[0][0] + p[1][0]).toUpperCase()
}

function qrSvg(code) {
  let hash = 0
  for (let i = 0; i < code.length; i++) hash = (hash * 31 + code.charCodeAt(i)) | 0
  let rects = ''
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const corner = (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3)
      const bit = corner || (((hash >> ((r * 9 + c) % 24)) ^ (r * 7 + c * 13)) & 1) === 1
      if (bit) rects += `<rect x="${c * 10}" y="${r * 10}" width="8.5" height="8.5" fill="#0a192f" rx="1"/>`
    }
  }
  return `<svg class="qr-svg" viewBox="0 0 90 90" aria-label="QR ${esc(code)}">${rects}</svg>`
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = ''
}

function openModal(html, bind) {
  const root = document.getElementById('modal-root')
  root.innerHTML = `<div class="modal-backdrop" id="modal-bg"><div class="modal-box">${html}</div></div>`
  document.getElementById('modal-bg').addEventListener('click', (e) => {
    if (e.target.id === 'modal-bg') closeModal()
  })
  if (bind) bind()
}

async function loadData() {
  if (!state.user) return
  try {
    const [cats, eqs, loans, hist] = await Promise.all([
      api('/categories'),
      api('/equipments'),
      api('/loans'),
      api('/chatbot/history'),
    ])
    state.categories = cats
    state.equipments = eqs
    state.loans = loans
    state.chatHistory = hist.slice().reverse()
    if (state.user.role === 'LABORAN') {
      state.users = await api('/users')
    } else {
      state.keys = await api('/keys')
    }
  } catch (e) {
    toast(e.message, true)
  }
  render()
}

function renderAuth() {
  const isReg = state.authMode === 'register'
  const facs = Object.keys(UMY_FACULTIES)
  const firstFac = facs[0]
  const firstProdi = UMY_FACULTIES[firstFac][0]

  document.getElementById('app').innerHTML = `
    <div class="auth-wrap">
      <div class="auth-hero">
        <div class="auth-badge">Lab Informatika • Universitas Muhammadiyah Yogyakarta</div>
        <h1 style="margin:0;font-size:28px;font-weight:900">LabGear UMY (PWS)</h1>
        <p style="margin:6px 0 0;color:#a7f3d0;font-size:13px">Sistem Peminjaman Alat Lab TI, REST API &amp; Asisten Chatbot</p>
      </div>
      <div class="auth-card">
        <div class="row-between" style="margin-bottom:14px">
          <h2 style="margin:0;font-size:19px">${isReg ? 'Daftar Akun LabGear' : 'Masuk ke Akun'}</h2>
          <a href="/api-docs/" class="btn btn-secondary" style="text-decoration:none">Swagger API</a>
        </div>
        ${
          isReg
            ? `
          <div class="field">
            <label>Jenis Akun</label>
            <div class="row-gap">
              <button type="button" class="chip ${state.regRole === 'MAHASISWA' ? 'active' : ''}" id="r-mhs">Mahasiswa UMY</button>
              <button type="button" class="chip ${state.regRole === 'LABORAN' ? 'active' : ''}" id="r-lab">Laboran (Pegawai)</button>
            </div>
          </div>
          <form id="auth-form">
            <div class="field"><label>Nama Lengkap</label><input class="input" name="full_name" required /></div>
            <div class="field"><label>${state.regRole === 'MAHASISWA' ? 'NIM UMY' : 'NIP / ID Pegawai'}</label><input class="input" name="nim_nip" required /></div>
            <div class="field"><label>${state.regRole === 'MAHASISWA' ? 'Email UMY' : 'Email Pegawai'}</label><input class="input" type="email" name="email" required /></div>
            <div class="field"><label>No. WhatsApp / HP</label><input class="input" name="phone_number" /></div>
            ${
              state.regRole === 'MAHASISWA'
                ? `
              <div class="field">
                <label>Fakultas (UMY)</label>
                <select name="faculty" id="sel-fac">${facs.map((f) => `<option value="${esc(f)}">${esc(f)}</option>`).join('')}</select>
              </div>
              <div class="field">
                <label>Program Studi (Prodi)</label>
                <select name="study_program" id="sel-prodi">${UMY_FACULTIES[firstFac].map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('')}</select>
              </div>
            `
                : '<p class="muted" style="background:#d1fae5;color:#064e3b;padding:8px 10px;border-radius:10px">Mode Pegawai Kampus / Pengelola Lab Informatika UMY (tanpa NIM, Fakultas &amp; Prodi).</p>'
            }
            <div class="field"><label>Password (min. 8 karakter)</label><input class="input" type="password" name="password" minlength="8" required /></div>
            <button class="btn btn-primary btn-block" type="submit">Daftar Akun</button>
          </form>
          <p class="muted" style="text-align:center;margin-top:14px">Sudah punya akun? <a href="#" id="toggle-auth" style="color:var(--emerald);font-weight:700">Masuk di sini</a></p>
        `
            : `
          <form id="auth-form">
            <div class="field"><label>Email</label><input class="input" type="email" name="email" id="login-email" placeholder="mahasiswa@labgear.test" required /></div>
            <div class="field"><label>Password</label><input class="input" type="password" name="password" id="login-pass" required /></div>
            <button class="btn btn-primary btn-block" type="submit">Masuk Sekarang</button>
          </form>
          <div class="row-gap" style="margin-top:12px">
            <button type="button" class="btn btn-secondary" style="flex:1" id="fill-mhs">Isi Email Mahasiswa</button>
            <button type="button" class="btn btn-secondary" style="flex:1" id="fill-lab">Isi Email Laboran</button>
          </div>
          <p class="muted" style="text-align:center;margin-top:14px">Belum punya akun? <a href="#" id="toggle-auth" style="color:var(--emerald);font-weight:700">Daftar Akun UMY</a></p>
        `
        }
      </div>
    </div>
  `

  document.getElementById('toggle-auth').addEventListener('click', (e) => {
    e.preventDefault()
    state.authMode = isReg ? 'login' : 'register'
    render()
  })

  if (isReg) {
    document.getElementById('r-mhs').addEventListener('click', () => {
      state.regRole = 'MAHASISWA'
      render()
    })
    document.getElementById('r-lab').addEventListener('click', () => {
      state.regRole = 'LABORAN'
      render()
    })
    const selFac = document.getElementById('sel-fac')
    const selProdi = document.getElementById('sel-prodi')
    if (selFac && selProdi) {
      selFac.addEventListener('change', () => {
        const list = UMY_FACULTIES[selFac.value] || []
        selProdi.innerHTML = list.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('')
      })
    }
    document.getElementById('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault()
      const fd = new FormData(e.target)
      const body = Object.fromEntries(fd.entries())
      body.role = state.regRole
      if (state.regRole === 'LABORAN') {
        delete body.faculty
        delete body.study_program
      } else if (!body.study_program) {
        body.study_program = firstProdi
      }
      try {
        await api('/auth/register', { method: 'POST', body })
        toast('Registrasi berhasil! Silakan login dengan akun baru Anda.')
        state.authMode = 'login'
        render()
      } catch (err) {
        toast(err.message, true)
      }
    })
  } else {
    document.getElementById('fill-mhs').addEventListener('click', () => {
      document.getElementById('login-email').value = 'mahasiswa@labgear.test'
      document.getElementById('login-pass').focus()
    })
    document.getElementById('fill-lab').addEventListener('click', () => {
      document.getElementById('login-email').value = 'laboran@labgear.test'
      document.getElementById('login-pass').focus()
    })
    document.getElementById('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault()
      const body = Object.fromEntries(new FormData(e.target).entries())
      try {
        const data = await api('/auth/login', { method: 'POST', body })
        saveAuth(data)
        state.tab = data.user.role === 'LABORAN' ? 'dashboard' : 'katalog'
        toast('Selamat datang, ' + data.user.full_name)
        await loadData()
      } catch (err) {
        toast(err.message, true)
      }
    })
  }
}

function renderChatWidget() {
  const msgs = state.chatHistory
    .map(
      (m) => `
      <div class="bubble-q">${esc(m.question)}</div>
      <div class="bubble-a">${esc(m.answer)}</div>`,
    )
    .join('')

  return `
    <button class="fab-chat" id="toggle-chat">💬 Chatbot Lab TI</button>
    ${
      state.chatOpen
        ? `
      <div class="chat-drawer">
        <div class="chat-head">
          <div>
            <div style="font-weight:800;font-size:14px">Asisten Chatbot LabGear UMY</div>
            <div style="font-size:11px;color:#a7f3d0">Cek stok alat, lokasi lab &amp; status pinjaman</div>
          </div>
          <button class="btn-glass" id="close-chat">✕</button>
        </div>
        <div class="chat-body" id="chat-body">
          ${msgs || '<div class="bubble-a">Halo! Tanyakan stok alat Lab TI UMY (mis. "Ada mikrotik?"), "Katalog &amp; lokasi lab", "Pinjaman saya", atau "Cara pengembalian".</div>'}
        </div>
        <div class="chat-foot">
          <div class="row-gap" style="margin-bottom:8px">
            <button type="button" class="chip chat-q" data-q="Lokasi lab dan kategori">Lokasi Lab</button>
            <button type="button" class="chip chat-q" data-q="Ada mikrotik?">Stok MikroTik</button>
            <button type="button" class="chip chat-q" data-q="Pinjaman saya">Pinjaman Saya</button>
            ${state.user.role === 'LABORAN' ? '<button type="button" class="chip chat-q" data-q="Stok menipis">Stok Menipis</button>' : ''}
          </div>
          <form id="chat-form" class="row-gap" style="flex-wrap:nowrap">
            <input class="input" id="chat-input" placeholder="Tulis pertanyaan..." required />
            <button class="btn btn-primary" type="submit">Kirim</button>
          </form>
        </div>
      </div>`
        : ''
    }
  `
}

function bindChatEvents() {
  document.getElementById('toggle-chat')?.addEventListener('click', () => {
    state.chatOpen = !state.chatOpen
    render()
    const b = document.getElementById('chat-body')
    if (b) b.scrollTop = b.scrollHeight
  })
  document.getElementById('close-chat')?.addEventListener('click', () => {
    state.chatOpen = false
    render()
  })
  document.querySelectorAll('.chat-q').forEach((btn) => {
    btn.addEventListener('click', () => sendChat(btn.dataset.q))
  })
  document.getElementById('chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault()
    const inp = document.getElementById('chat-input')
    const q = inp.value.trim()
    if (!q) return
    inp.value = ''
    sendChat(q)
  })
}

async function sendChat(question) {
  try {
    const res = await api('/chatbot/chat', { method: 'POST', body: { question } })
    state.chatHistory.push({ id: res.id, question, answer: res.answer })
    state.chatOpen = true
    render()
    const b = document.getElementById('chat-body')
    if (b) b.scrollTop = b.scrollHeight
  } catch (e) {
    toast(e.message, true)
  }
}

function openBorrowModal(eq) {
  const today = new Date().toISOString().slice(0, 10)
  const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  openModal(
    `
    <h3 style="margin:0 0 6px">Ajukan Peminjaman Alat</h3>
    <p class="muted" style="margin:0 0 14px">${esc(eq.name)} (${esc(eq.code)}) • Tersedia ${eq.available_stock} unit</p>
    <form id="borrow-form">
      <div class="field"><label>Jumlah Unit</label><input class="input" type="number" name="quantity" min="1" max="${eq.available_stock}" value="1" required /></div>
      <div class="field"><label>Tanggal Kembali</label><input class="input" type="date" name="due_date" value="${due}" required /></div>
      <div class="field"><label>Keperluan Praktikum / Riset TI UMY</label><textarea name="purpose" rows="2" required></textarea></div>
      <div class="row-gap">
        <button type="button" class="btn btn-secondary" id="m-cancel" style="flex:1">Batal</button>
        <button type="submit" class="btn btn-primary" style="flex:1">Submit Tiket</button>
      </div>
    </form>
  `,
    () => {
      document.getElementById('m-cancel').addEventListener('click', closeModal)
      document.getElementById('borrow-form').addEventListener('submit', async (e) => {
        e.preventDefault()
        const fd = new FormData(e.target)
        try {
          await api('/loans', {
            method: 'POST',
            body: {
              equipment_id: eq.id,
              quantity: Number(fd.get('quantity')),
              loan_date: new Date(today + 'T08:00:00Z').toISOString(),
              due_date: new Date(fd.get('due_date') + 'T17:00:00Z').toISOString(),
              purpose: fd.get('purpose'),
            },
          })
          closeModal()
          toast('Tiket peminjaman berhasil diajukan!')
          state.tab = 'loans'
          await loadData()
        } catch (err) {
          toast(err.message, true)
        }
      })
    },
  )
}

function openEquipmentDetail(eq) {
  const specs = Object.entries(eq.specifications_json || {})
  openModal(
    `
    <div class="row-between" style="margin-bottom:8px">
      <span class="code-pill">${esc(eq.code)}</span>
      <span class="status-badge st-MENUNGGU_VERIFIKASI">${esc(eq.condition_status)}</span>
    </div>
    <h3 style="margin:0 0 4px">${esc(eq.name)}</h3>
    <p class="muted" style="margin:0 0 14px">${esc(eq.brand_model || '-')} • Stok ${eq.available_stock}/${eq.total_stock}</p>
    <div class="card" style="background:#f8fafc;margin-bottom:14px">
      <div style="font-weight:700;font-size:13px;margin-bottom:8px">Spesifikasi Teknis (JSON)</div>
      ${specs.length ? specs.map(([k, v]) => `<div class="row-between" style="padding:4px 0;border-bottom:1px solid var(--border)"><span class="muted">${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('') : '<p class="muted">Belum ada spesifikasi tambahan.</p>'}
    </div>
    <div class="row-gap">
      <button class="btn btn-secondary" id="m-close" style="flex:1">Tutup</button>
      ${state.user.role === 'MAHASISWA' && eq.available_stock > 0 ? '<button class="btn btn-primary" id="m-borrow" style="flex:1">Pinjam Alat</button>' : ''}
    </div>
  `,
    () => {
      document.getElementById('m-close').addEventListener('click', closeModal)
      document.getElementById('m-borrow')?.addEventListener('click', () => openBorrowModal(eq))
    },
  )
}

async function openLoanDetail(loan) {
  const eq = state.equipments.find((x) => x.id === loan.equipment_id)
  const isStaff = state.user.role === 'LABORAN'
  openModal(
    `
    <div class="ticket-header">
      <div class="row-between">
        <span style="font-family:monospace;font-weight:800;color:#a7f3d0">${esc(loan.ticket_code)}</span>
        <span class="status-badge st-${esc(loan.status)}">${esc(loan.status)}</span>
      </div>
      <div style="font-size:18px;font-weight:800;margin:6px 0">${esc(eq?.name || 'Alat #' + loan.equipment_id)} (${loan.quantity}x)</div>
      <div class="row-between">
        <div style="font-size:12px;color:#cbd5e1">
          <div>Pinjam: ${esc(String(loan.loan_date).slice(0, 10))}</div>
          <div>Kembali: ${esc(String(loan.due_date).slice(0, 10))}</div>
          <div>Keperluan: ${esc(loan.purpose)}</div>
        </div>
        ${qrSvg(loan.ticket_code)}
      </div>
    </div>
    <div id="proof-preview"></div>
    ${
      !isStaff && loan.status === 'DIPINJAM'
        ? `
      <form id="proof-form" style="margin-top:12px">
        <div class="field">
          <label>Wajib Upload Foto Bukti Pengembalian (JPG/PNG maks. 4 MB)</label>
          <input class="input" type="file" name="photo" accept="image/jpeg,image/png" required />
        </div>
        <button class="btn btn-primary btn-block" type="submit">Kembalikan &amp; Upload Foto Bukti</button>
      </form>`
        : ''
    }
    ${
      !isStaff && loan.status === 'MENUNGGU_PERSETUJUAN'
        ? `<button class="btn btn-danger btn-block" id="btn-cancel-loan" style="margin-top:10px">Batalkan Tiket</button>`
        : ''
    }
    ${
      isStaff && loan.status === 'MENUNGGU_PERSETUJUAN'
        ? `
      <div class="row-gap" style="margin-top:12px">
        <button class="btn btn-primary" id="btn-approve" style="flex:1">Serahkan (Dipinjam)</button>
        <button class="btn btn-danger" id="btn-reject">Tolak</button>
      </div>`
        : ''
    }
    ${
      isStaff && loan.status === 'MENUNGGU_VERIFIKASI'
        ? `
      <div style="margin-top:12px">
        <div class="field"><label>Catatan Pemeriksaan Fisik</label><input class="input" id="insp-note" placeholder="Barang lengkap dan berfungsi baik" /></div>
        <button class="btn btn-primary btn-block" id="btn-complete">Fisik OK → Selesaikan (+Stok)</button>
      </div>`
        : ''
    }
    <button class="btn btn-secondary btn-block" id="m-close" style="margin-top:10px">Tutup</button>
  `,
    async () => {
      document.getElementById('m-close').addEventListener('click', closeModal)
      if (loan.return_photo_url) {
        try {
          const blob = await api('/loans/' + loan.id + '/return-proof')
          const url = URL.createObjectURL(blob)
          document.getElementById('proof-preview').innerHTML = `<div style="font-weight:700;font-size:12px">Foto Bukti Pengembalian</div><img class="proof-img" src="${url}" alt="Bukti pengembalian" />`
        } catch {}
      }
      document.getElementById('proof-form')?.addEventListener('submit', async (e) => {
        e.preventDefault()
        try {
          await api('/loans/' + loan.id + '/return-proof', {
            method: 'POST',
            body: new FormData(e.target),
          })
          closeModal()
          toast('Foto bukti berhasil diunggah! Menunggu verifikasi Laboran.')
          await loadData()
        } catch (err) {
          toast(err.message, true)
        }
      })
      document.getElementById('btn-cancel-loan')?.addEventListener('click', async () => {
        try {
          await api('/loans/' + loan.id, { method: 'DELETE' })
          closeModal()
          toast('Tiket dibatalkan.')
          await loadData()
        } catch (err) {
          toast(err.message, true)
        }
      })
      document.getElementById('btn-approve')?.addEventListener('click', async () => {
        try {
          await api('/loans/' + loan.id + '/approve', {
            method: 'PATCH',
            body: { ticket_code: loan.ticket_code },
          })
          closeModal()
          toast('Alat diserahkan & stok berkurang.')
          await loadData()
        } catch (err) {
          toast(err.message, true)
        }
      })
      document.getElementById('btn-reject')?.addEventListener('click', async () => {
        try {
          await api('/loans/' + loan.id + '/reject', { method: 'PATCH', body: {} })
          closeModal()
          toast('Tiket ditolak.')
          await loadData()
        } catch (err) {
          toast(err.message, true)
        }
      })
      document.getElementById('btn-complete')?.addEventListener('click', async () => {
        const note = document.getElementById('insp-note')?.value?.trim()
        try {
          if (note) await api('/inspections', { method: 'POST', body: { loan_id: loan.id, note } })
          await api('/loans/' + loan.id + '/complete', { method: 'PATCH', body: {} })
          closeModal()
          toast('Pengembalian selesai & stok alat kembali!')
          await loadData()
        } catch (err) {
          toast(err.message, true)
        }
      })
    },
  )
}

function openEquipmentForm(eq) {
  const isEdit = Boolean(eq)
  openModal(
    `
    <h3 style="margin:0 0 14px">${isEdit ? 'Edit Alat' : 'Tambah Alat'}</h3>
    <form id="equipment-form">
      <div class="field"><label>Kategori Lab</label><select name="category_id" required>${state.categories.map((c) => `<option value="${c.id}" ${eq?.category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Kode Inventaris</label><input class="input" name="code" value="${esc(eq?.code || '')}" maxlength="30" required /></div>
      <div class="field"><label>Nama Alat</label><input class="input" name="name" value="${esc(eq?.name || '')}" maxlength="100" required /></div>
      <div class="field"><label>Merek / Model (opsional)</label><input class="input" name="brand_model" value="${esc(eq?.brand_model || '')}" maxlength="100" /></div>
      <div class="row-gap">
        <div class="field" style="flex:1"><label>Total Unit</label><input class="input" type="number" name="total_stock" min="0" value="${eq?.total_stock ?? 0}" required /></div>
        <div class="field" style="flex:1"><label>Kondisi</label><select name="condition_status">${['BAIK', 'PERBAIKAN', 'RUSAK'].map((s) => `<option ${eq?.condition_status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Spesifikasi JSON</label><textarea class="input" name="specifications_json" rows="4" required>${esc(JSON.stringify(eq?.specifications_json || {}, null, 2))}</textarea></div>
      <div class="row-gap">
        <button type="button" class="btn btn-secondary" id="equipment-cancel" style="flex:1">Batal</button>
        <button type="submit" class="btn btn-primary" style="flex:1">${isEdit ? 'Simpan Perubahan' : 'Tambah Alat'}</button>
      </div>
    </form>
  `,
    () => {
      document.getElementById('equipment-cancel').addEventListener('click', closeModal)
      document.getElementById('equipment-form').addEventListener('submit', async (event) => {
        event.preventDefault()
        const form = new FormData(event.target)
        let specifications_json
        try {
          specifications_json = JSON.parse(form.get('specifications_json'))
        } catch {
          toast('Spesifikasi harus berupa JSON yang valid.', true)
          return
        }
        const body = {
          category_id: Number(form.get('category_id')),
          code: form.get('code').trim(),
          name: form.get('name').trim(),
          total_stock: Number(form.get('total_stock')),
          condition_status: form.get('condition_status'),
          specifications_json,
        }
        const brandModel = form.get('brand_model').trim()
        if (brandModel) body.brand_model = brandModel
        try {
          await api('/equipments' + (isEdit ? '/' + eq.id : ''), {
            method: isEdit ? 'PUT' : 'POST',
            body,
          })
          closeModal()
          toast(isEdit ? 'Data alat diperbarui.' : 'Alat berhasil ditambahkan.')
          await loadData()
        } catch (error) {
          toast(error.message, true)
        }
      })
    },
  )
}

function renderCatalog() {
  const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c]))
  const q = state.searchEq.trim().toLowerCase()
  const list = state.equipments.filter((e) => {
    if (state.catFilter && e.category_id !== state.catFilter) return false
    if (state.availOnly && (e.available_stock <= 0 || e.condition_status !== 'BAIK')) return false
    if (q && ![e.name, e.code, e.brand_model].some((v) => String(v || '').toLowerCase().includes(q))) return false
    return true
  })

  return `
    <div class="card" style="margin-bottom:14px">
      <div class="row-gap">
        <input class="input" id="eq-search" value="${esc(state.searchEq)}" placeholder="Cari router, switch, ESP32, kode..." style="flex:1;min-width:220px" />
        <button class="chip ${state.availOnly ? 'active' : ''}" id="toggle-avail">Tersedia Saja</button>
        ${state.user.role === 'LABORAN' ? '<button class="btn btn-primary" id="btn-add-equipment">+ Tambah Alat</button>' : ''}
      </div>
      <div class="row-gap" style="margin-top:10px">
        <button class="chip ${state.catFilter === 0 ? 'active' : ''}" data-cat="0">Semua Lab TI</button>
        ${state.categories.map((c) => `<button class="chip ${state.catFilter === c.id ? 'active' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`).join('')}
      </div>
    </div>
    <div class="grid-3">
      ${list
        .map((eq) => {
          const cat = catMap[eq.category_id]
          const pct = eq.total_stock ? Math.round((eq.available_stock / eq.total_stock) * 100) : 0
          return `
            <div class="card">
              <div class="row-between">
                <span class="code-pill">${esc(eq.code)}</span>
                <span class="status-badge ${eq.available_stock > 0 ? 'st-SELESAI' : 'st-DITOLAK'}">${eq.available_stock}/${eq.total_stock} Unit</span>
              </div>
              <h3 style="margin:10px 0 4px;font-size:16px">${esc(eq.name)}</h3>
              <div class="muted">${esc(cat?.name || '')} • ${esc(cat?.lab_location || 'Lab Informatika UMY')}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              <div class="row-gap">
                <button class="btn btn-secondary eq-det" data-id="${eq.id}" style="flex:1">Spesifikasi</button>
                ${state.user.role === 'MAHASISWA' ? `<button class="btn btn-primary eq-bor" data-id="${eq.id}" ${eq.available_stock <= 0 ? 'disabled' : ''} style="flex:1">Pinjam Alat</button>` : ''}
                ${state.user.role === 'LABORAN' ? `<button class="btn btn-primary eq-edit" data-id="${eq.id}" style="flex:1">Edit</button><button class="btn btn-danger eq-del" data-id="${eq.id}">Hapus</button>` : ''}
              </div>
            </div>`
        })
        .join('')}
    </div>
  `
}

function renderLoans(isStaff) {
  const eqMap = Object.fromEntries(state.equipments.map((e) => [e.id, e]))
  const q = state.searchLoan.trim().toLowerCase()
  const list = state.loans.filter((l) => {
    if (state.loanStatus !== 'ALL' && l.status !== state.loanStatus) return false
    if (q && ![l.ticket_code, l.purpose, eqMap[l.equipment_id]?.name].some((v) => String(v || '').toLowerCase().includes(q))) return false
    return true
  })

  return `
    <div class="card" style="margin-bottom:14px">
      <div class="row-gap">
        <input class="input" id="loan-search" value="${esc(state.searchLoan)}" placeholder="Cari kode tiket atau nama alat..." style="flex:1" />
        ${isStaff ? '<button class="btn btn-primary" id="btn-lookup-qr">Lookup Kode QR</button>' : ''}
      </div>
      <div class="row-gap" style="margin-top:10px">
        ${[
          ['ALL', 'Semua'],
          ['MENUNGGU_PERSETUJUAN', 'Menunggu'],
          ['DIPINJAM', 'Dipinjam'],
          ['MENUNGGU_VERIFIKASI', 'Verifikasi Foto'],
          ['SELESAI', 'Selesai'],
        ]
          .map(([k, lbl]) => `<button class="chip ${state.loanStatus === k ? 'active' : ''}" data-lst="${k}">${lbl}</button>`)
          .join('')}
      </div>
    </div>
    <div class="grid-2">
      ${list
        .map(
          (l) => `
          <div class="card loan-card" data-id="${l.id}" style="cursor:pointer">
            <div class="row-between">
              <span class="code-pill">${esc(l.ticket_code)}</span>
              <span class="status-badge st-${esc(l.status)}">${esc(l.status)}</span>
            </div>
            <h3 style="margin:10px 0 4px;font-size:16px">${esc(eqMap[l.equipment_id]?.name || 'Alat #' + l.equipment_id)} (${l.quantity}x)</h3>
            <div class="muted">${esc(String(l.loan_date).slice(0, 10))} → ${esc(String(l.due_date).slice(0, 10))}</div>
            <div style="margin-top:10px;font-size:12px;font-weight:700;color:var(--emerald)">
              ${!isStaff && l.status === 'DIPINJAM' ? 'Kembalikan &amp; Upload Foto Bukti →' : 'Detail &amp; QR Pass →'}
            </div>
          </div>`,
        )
        .join('') || '<div class="card"><p class="muted">Belum ada tiket peminjaman.</p></div>'}
    </div>
  `
}

function renderLaboranDashboard() {
  const pending = state.loans.filter((l) => l.status === 'MENUNGGU_PERSETUJUAN').length
  const verify = state.loans.filter((l) => l.status === 'MENUNGGU_VERIFIKASI').length
  const borrowed = state.loans.filter((l) => l.status === 'DIPINJAM').length
  const low = state.equipments.filter((e) => e.available_stock <= 3).length
  const queue = state.loans.filter((l) => ['MENUNGGU_PERSETUJUAN', 'MENUNGGU_VERIFIKASI'].includes(l.status))

  return `
    <div class="grid-4">
      <div class="kpi-card" data-go="MENUNGGU_PERSETUJUAN"><div class="kpi-lbl">Menunggu Acc</div><div class="kpi-val" style="color:var(--gold)">${pending}</div></div>
      <div class="kpi-card" data-go="MENUNGGU_VERIFIKASI"><div class="kpi-lbl">Cek Bukti Foto</div><div class="kpi-val" style="color:var(--emerald)">${verify}</div></div>
      <div class="kpi-card" data-go="DIPINJAM"><div class="kpi-lbl">Sedang Dipinjam</div><div class="kpi-val" style="color:#1d4ed8">${borrowed}</div></div>
      <div class="kpi-card" data-go="KATALOG"><div class="kpi-lbl">Stok Menipis</div><div class="kpi-val" style="color:var(--danger)">${low}</div></div>
    </div>
    <h3 style="margin:8px 0 12px">Antrean Prioritas Lab Informatika UMY</h3>
    <div class="grid-2">
      ${queue.map((l) => `<div class="card loan-card" data-id="${l.id}" style="cursor:pointer"><div class="row-between"><span class="code-pill">${esc(l.ticket_code)}</span><span class="status-badge st-${esc(l.status)}">${esc(l.status)}</span></div><p style="margin:8px 0 0;font-weight:700">${esc(l.purpose)}</p></div>`).join('') || '<div class="card"><p class="muted">Semua antrean tiket sudah ditangani.</p></div>'}
    </div>
  `
}

function renderUsersAdmin() {
  return `
    <div class="grid-2">
      ${state.users
        .map(
          (u) => `
        <div class="card">
          <div class="row-between">
            <strong>${esc(u.full_name)} (${esc(u.role)})</strong>
            <span class="status-badge ${u.is_active ? 'st-SELESAI' : 'st-DITOLAK'}">${u.is_active ? 'Aktif' : 'Nonaktif'}</span>
          </div>
          <div class="muted" style="margin:4px 0">${esc(u.nim_nip)} • ${esc(u.email)}</div>
          <div class="muted">${u.role === 'LABORAN' ? 'Pegawai Kampus • Lab TI UMY' : esc((u.study_program || '-') + ' • ' + (u.faculty || '-'))}</div>
          ${u.id !== state.user.id ? `<div class="row-gap" style="margin-top:10px"><button class="btn btn-secondary u-toggle" data-id="${u.id}" data-act="${!u.is_active}">${u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button><button class="btn btn-danger u-del" data-id="${u.id}">Hapus</button></div>` : ''}
        </div>`,
        )
        .join('')}
    </div>
  `
}

function renderProfile() {
  const u = state.user
  return `
    <div class="grid-2">
      <div class="card">
        <h3 style="margin:0 0 8px">Profil Pengguna UMY</h3>
        <p><strong>${esc(u.full_name)}</strong> (${esc(u.role)})</p>
        <p class="muted">${esc(u.nim_nip)} • ${esc(u.email)}</p>
        <p class="muted">${u.role === 'LABORAN' ? 'Pegawai Kampus • Lab Informatika UMY' : esc((u.study_program || '-') + ' • ' + (u.faculty || '-'))}</p>
      </div>
      ${
        u.role === 'MAHASISWA'
          ? `
        <div class="card">
          <div class="row-between" style="margin-bottom:8px">
            <h3 style="margin:0">API Key Eksternal</h3>
            <button class="btn btn-primary" id="btn-new-key">+ Buat Key</button>
          </div>
          ${state.keys.map((k) => `<div class="row-between" style="padding:6px 0;border-bottom:1px solid var(--border)"><span>${esc(k.label)}</span><button class="btn btn-danger k-del" data-id="${k.id}">Cabut</button></div>`).join('') || '<p class="muted">Belum ada API key aktif.</p>'}
        </div>`
          : ''
      }
    </div>
  `
}

function render() {
  if (!state.user) return renderAuth()
  const u = state.user
  const isStaff = u.role === 'LABORAN'
  const sub = isStaff
    ? 'Pegawai Kampus • Lab Informatika UMY'
    : `${u.study_program || 'Mahasiswa UMY'} • ${u.nim_nip}`

  const tabs = isStaff
    ? [
        ['dashboard', 'Dasbor'],
        ['loans', 'Validasi Tiket'],
        ['katalog', 'Katalog Lab TI'],
        ['users', 'Pengguna UMY'],
      ]
    : [
        ['katalog', 'Katalog Lab TI'],
        ['loans', 'Pinjaman Saya'],
        ['profil', 'Profil & API Key'],
      ]

  let body = ''
  if (state.tab === 'dashboard' && isStaff) body = renderLaboranDashboard()
  else if (state.tab === 'loans') body = renderLoans(isStaff)
  else if (state.tab === 'users' && isStaff) body = renderUsersAdmin()
  else if (state.tab === 'profil') body = renderProfile()
  else body = renderCatalog()

  document.getElementById('app').innerHTML = `
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand-row">
          <div class="avatar-badge">${esc(initials(u.full_name))}</div>
          <div>
            <div class="sub-id">${esc(sub)}</div>
            <div class="hero-title">Halo, ${esc(u.full_name)}</div>
          </div>
        </div>
        <div class="topbar-actions">
          <a class="btn-glass" href="/api-docs/" target="_blank">Swagger API</a>
          <button class="btn-glass" id="btn-logout">Logout</button>
        </div>
      </div>
    </header>
    <main class="container">
      <div class="nav-tabs">
        ${tabs.map(([id, lbl]) => `<button class="chip ${state.tab === id ? 'active' : ''}" data-tab="${id}">${lbl}</button>`).join('')}
      </div>
      ${body}
    </main>
    ${renderChatWidget()}
  `

  document.getElementById('btn-logout').addEventListener('click', async () => {
    try {
      await api('/auth/logout', { method: 'POST', body: {} })
    } catch {}
    clearAuth()
    render()
  })
  document.querySelectorAll('[data-tab]').forEach((b) =>
    b.addEventListener('click', () => {
      state.tab = b.dataset.tab
      render()
    }),
  )
  document.getElementById('eq-search')?.addEventListener('input', (e) => {
    state.searchEq = e.target.value
    render()
    const inp = document.getElementById('eq-search')
    if (inp) {
      inp.focus()
      inp.setSelectionRange(inp.value.length, inp.value.length)
    }
  })
  document.getElementById('toggle-avail')?.addEventListener('click', () => {
    state.availOnly = !state.availOnly
    render()
  })
  document.querySelectorAll('[data-cat]').forEach((b) =>
    b.addEventListener('click', () => {
      state.catFilter = Number(b.dataset.cat)
      render()
    }),
  )
  document.querySelectorAll('.eq-det').forEach((b) =>
    b.addEventListener('click', () => {
      const eq = state.equipments.find((x) => x.id === Number(b.dataset.id))
      if (eq) openEquipmentDetail(eq)
    }),
  )
  document.querySelectorAll('.eq-bor').forEach((b) =>
    b.addEventListener('click', () => {
      const eq = state.equipments.find((x) => x.id === Number(b.dataset.id))
      if (eq) openBorrowModal(eq)
    }),
  )
  document.getElementById('btn-add-equipment')?.addEventListener('click', () =>
    openEquipmentForm(),
  )
  document.querySelectorAll('.eq-edit').forEach((b) =>
    b.addEventListener('click', () => {
      const eq = state.equipments.find((x) => x.id === Number(b.dataset.id))
      if (eq) openEquipmentForm(eq)
    }),
  )
  document.querySelectorAll('.eq-del').forEach((b) =>
    b.addEventListener('click', async () => {
      const eq = state.equipments.find((x) => x.id === Number(b.dataset.id))
      if (!eq || !confirm(`Hapus ${eq.name} dari katalog?`)) return
      try {
        await api('/equipments/' + eq.id, { method: 'DELETE' })
        toast('Alat dihapus dari katalog.')
        await loadData()
      } catch (error) {
        toast(error.message, true)
      }
    }),
  )
  document.getElementById('loan-search')?.addEventListener('input', (e) => {
    state.searchLoan = e.target.value
    render()
    const inp = document.getElementById('loan-search')
    if (inp) {
      inp.focus()
      inp.setSelectionRange(inp.value.length, inp.value.length)
    }
  })
  document.querySelectorAll('[data-lst]').forEach((b) =>
    b.addEventListener('click', () => {
      state.loanStatus = b.dataset.lst
      render()
    }),
  )
  document.querySelectorAll('.loan-card').forEach((c) =>
    c.addEventListener('click', () => {
      const loan = state.loans.find((x) => x.id === Number(c.dataset.id))
      if (loan) openLoanDetail(loan)
    }),
  )
  document.querySelectorAll('[data-go]').forEach((k) =>
    k.addEventListener('click', () => {
      if (k.dataset.go === 'KATALOG') state.tab = 'katalog'
      else {
        state.loanStatus = k.dataset.go
        state.tab = 'loans'
      }
      render()
    }),
  )
  document.getElementById('btn-lookup-qr')?.addEventListener('click', () => {
    const code = prompt('Masukkan kode tiket QR (mis. LG-...):')
    if (!code) return
    api('/loans/ticket/' + encodeURIComponent(code.trim()))
      .then((loan) => openLoanDetail(loan))
      .catch((err) => toast(err.message, true))
  })
  document.querySelectorAll('.u-toggle').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api('/users/' + b.dataset.id, {
          method: 'PUT',
          body: { is_active: b.dataset.act === 'true' },
        })
        toast('Status akun diperbarui.')
        await loadData()
      } catch (err) {
        toast(err.message, true)
      }
    }),
  )
  document.querySelectorAll('.u-del').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api('/users/' + b.dataset.id, { method: 'DELETE' })
        toast('Pengguna dihapus.')
        await loadData()
      } catch (err) {
        toast(err.message, true)
      }
    }),
  )
  document.getElementById('btn-new-key')?.addEventListener('click', async () => {
    const label = prompt('Label API Key:', 'Integrasi PWS')
    if (!label) return
    try {
      const k = await api('/keys', { method: 'POST', body: { label } })
      alert('Simpan API Key ini (hanya tampil sekali):\n' + k.api_key)
      await loadData()
    } catch (err) {
      toast(err.message, true)
    }
  })
  document.querySelectorAll('.k-del').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api('/keys/' + b.dataset.id, { method: 'DELETE' })
        toast('API Key dicabut.')
        await loadData()
      } catch (err) {
        toast(err.message, true)
      }
    }),
  )
  bindChatEvents()
}

if (state.user) {
  state.tab = state.user.role === 'LABORAN' ? 'dashboard' : 'katalog'
  loadData()
} else {
  render()
}
