const App = (() => {
  const cfg = window.APP_CONFIG;
  const supabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  const state = {
    entry: document.body.dataset.entry || 'public',
    session: null,
    role: null,
    me: null,
    dealerQR: null,
    lang: 'ar'
  };

  const ADMINS = {
    'asem@munis': 'Asem@munis1',
    'marketing@manager': 'Marketing@manager1',
    'admin@user': 'Admin@user1',
    'admin@manager': 'Admin@manager1'
  };

  const ui = {
    app: () => document.getElementById('app'),
    boot: () => document.querySelector('.boot-screen'),
  };

  const h = (strings, ...vals) => strings.reduce((a, s, i) => a + s + (vals[i] ?? ''), '');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const normPhone = v => {
    let p = String(v || '').replace(/\D/g,'');
    if (p.startsWith('05')) p = '966' + p.slice(1);
    if (p.length === 9 && p.startsWith('5')) p = '966' + p;
    return p;
  };
  const icon = name => `assets/img/icons/${name}.svg`;
  const iconImg = name => `<img class="icon" src="${icon(name)}" alt="">`;
  const msg = (text, type='ok') => text ? `<div class="alert ${type}">${esc(text)}</div>` : '';
  const route = () => location.hash.replace(/^#/, '') || (state.entry === 'admin' ? '/admin-login' : '/');
  const now = () => new Date().toISOString();
  const max = (arr) => Math.max(1, ...arr, 1);

  function setBootOnce() {
    const key = 'zan_boot_seen_v7';
    const boot = ui.boot();
    if (!boot) return;
    if (sessionStorage.getItem(key)) {
      boot.style.display = 'none';
      return;
    }
    const x = document.getElementById('boot-xpel');
    const z = document.getElementById('boot-zan');
    setTimeout(() => x && x.classList.add('show'), 100);
    setTimeout(() => x && x.classList.remove('show'), 1100);
    setTimeout(() => z && z.classList.add('show'), 2100);
    setTimeout(() => {
      boot.style.display = 'none';
      sessionStorage.setItem(key, '1');
    }, 3300);
  }

  async function loadIdentity() {
    const { data: { session } } = await supabase.auth.getSession();
    state.session = session;
    state.role = null;
    state.me = null;
    state.dealerQR = null;
    if (!session) return;
    const uid = session.user.id;
    const admin = await supabase.from('admins').select('*').eq('id', uid).maybeSingle();
    if (admin.data) {
      state.role = 'admin';
      state.me = admin.data;
      return;
    }
    const dealer = await supabase.from('dealers').select('*').eq('id', uid).maybeSingle();
    if (dealer.data) {
      state.role = 'dealer';
      state.me = dealer.data;
      const qr = await supabase.from('dealer_qr_codes').select('*').eq('dealer_id', uid).maybeSingle();
      state.dealerQR = qr.data || null;
    }
  }

  function topbar(extra='') {
    return `
      <div class="topbar">
        <div class="brand">
          <img class="zan" src="assets/img/zan-black.png" alt="ZAN">
          <img class="xpel" src="assets/img/xpel-black.png" alt="XPEL">
        </div>
        <div class="top-actions">
          ${extra}
        </div>
      </div>
    `;
  }

  function publicShell(content) {
    ui.app().innerHTML = `
      ${topbar(state.entry === 'admin' ? `<a class="btn btn-outline" href="index.html">الرئيسية</a>` : '')}
      <div class="wrap">${content}<div class="footer-credit">${esc(cfg.FOOTER_SIGNATURE || "Developed by Marketing Manager Asem Munis")}</div></div>
      <a class="wa-float" href="https://wa.me/${cfg.SUPPORT_WHATSAPP}" target="_blank" rel="noopener">
        <img src="assets/img/whatsapp.png" alt=""><span>تواصل</span>
      </a>
    `;
  }

  function sidebar(role, active) {
    const items = role === 'admin'
      ? [
          ['dashboard','#/admin-dashboard','dashboard','لوحة التحكم'],
          ['dealers','#/admin-dealers','dealer','المراكز'],
          ['rolls','#/admin-rolls','roll','الرولات'],
          ['requests','#/admin-requests','bell','طلبات الإعادة'],
          ['verifications','#/admin-verifications','verify','تحققات الرول'],
          ['reports','#/admin-reports','report','التقارير'],
          ['chat','#/admin-chat','chat','الدعم الداخلي'],
          ['settings','#/admin-settings','settings','الإعدادات']
        ]
      : [
          ['dashboard','#/dealer-dashboard','dashboard','لوحة المركز'],
          ['qr','#/dealer-qr','qr','باركود المركز'],
          ['warranty','#/dealer-warranty','car','تسجيل ضمان'],
          ['records','#/dealer-records','report','الضمانات'],
          ['verifications','#/dealer-verifications','verify','المتحققون'],
          ['chat','#/dealer-chat','chat','الدعم الداخلي']
        ];
    return `
      <aside class="sidebar">
        <div class="brand">
          <img class="xpel" src="assets/img/xpel-white.png" alt="XPEL">
          <img class="zan" src="assets/img/zan-white.png" alt="ZAN">
        </div>
        <div class="side-links">
          ${items.map(([k,href,ic,label]) => `<a class="side-link ${active===k?'active':''}" href="${href}">${iconImg(ic)}<span>${label}</span></a>`).join('')}
          <a class="side-link" href="#/logout">${iconImg('settings')}<span>خروج</span></a>
        </div>
      </aside>
    `;
  }

  function layout(role, active, content) {
    ui.app().innerHTML = `
      <div class="sidebar-layout">
        ${sidebar(role, active)}
        <main class="main">${content}</main>
      </div>
      <a class="wa-float" href="${role==='admin'?'#/admin-chat':'#/dealer-chat'}">
        <img src="assets/img/whatsapp.png" alt=""><span>${role==='admin'?'الدعم الداخلي':'دردشة الدعم'}</span>
      </a>
    `;
  }

  function publicLanding(alert='') {
    publicShell(`
      <div class="hero">
        <div class="card card-pad hero-side">
          <div class="kicker">${iconImg('verify')} XPEL • ZAN ARABIA</div>
          <div style="margin:24px 0 20px">
            <img src="assets/img/xpel-white.png" alt="XPEL" style="height:74px;display:block;margin-bottom:18px">
            <img src="assets/img/zan-white.png" alt="ZAN" style="height:58px;display:block">
          </div>
          <h1 class="title">اسأل زان عن رقم رول المنتج</h1>
          <p class="sub">منصة تحقق وضمان احترافية مع QR فريد لكل مركز، تتبع كامل لعمليات التحقق، وتسجيل الضمانات بدقة مع تجربة بصرية أقوى وWorkflow منظم.</p>
          <div class="note note-dark" style="margin-top:16px">
            عند تسجيل كل مركز يتم توليد كود داخلي وباركود فريد. كل تحقق من العميل النهائي يُسجل لدينا تلقائيًا على ذلك المركز.
          </div>
        </div>

        <div class="card card-pad">
          ${alert}
          <div class="tabs">
            <button class="tab active" data-tab="dealer-login">${iconImg('dealer')} دخول المراكز</button>
            <button class="tab" data-tab="dealer-register">${iconImg('qr')} تسجيل مركز جديد</button>
            <button class="tab" data-tab="verify-roll">${iconImg('verify')} التحقق من الرول</button>
          </div>

          <div class="tab-panel active" id="dealer-login">
            <h3 class="section-title">تسجيل دخول المراكز المعتمدة</h3>
            <form id="dealer-login-form">
              <div class="grid-2">
                <div><label>${iconImg('dealer')} البريد الإلكتروني</label><input name="email" type="email" required></div>
                <div><label>${iconImg('verify')} رقم الهاتف</label><input name="phone" required></div>
                <div class="full"><label>${iconImg('settings')} كلمة المرور</label><input name="password" type="password" required></div>
              </div>
              <div class="btn-row" style="margin-top:14px">
                <button class="btn btn-primary">دخول</button>
                <button class="btn btn-ghost" type="button" data-go-forgot>نسيت كلمة المرور؟</button>
              </div>
            </form>
          </div>

          <div class="tab-panel" id="dealer-register">
            <h3 class="section-title">تسجيل مركز جديد</h3>
            <form id="dealer-register-form">
              <div class="grid-2">
                <div><label>${iconImg('dealer')} اسم المركز</label><input name="dealer_name" required></div>
                <div><label>${iconImg('dashboard')} المدينة</label><input name="city"></div>
                <div><label>${iconImg('dealer')} البريد الإلكتروني</label><input name="email" type="email" required></div>
                <div><label>${iconImg('verify')} رقم الهاتف</label><input name="phone" required></div>
                <div class="full"><label>${iconImg('settings')} كلمة المرور</label><input name="password" type="password" required></div>
              </div>
              <div class="btn-row" style="margin-top:14px"><button class="btn btn-primary">تسجيل المركز</button></div>
            </form>
            <div id="dealer-register-result" style="margin-top:18px"></div>
          </div>

          <div class="tab-panel" id="verify-roll">
            <h3 class="section-title">تحقق من رقم رول المنتج</h3>
            <form id="verify-form-public">
              <div class="grid-2">
                <div><label>${iconImg('dealer')} كود المركز</label><input name="dealer_code" required></div>
                <div><label>${iconImg('roll')} رقم الرول</label><input name="roll_number" required></div>
                <div><label>${iconImg('dealer')} اسم العميل</label><input name="customer_name"></div>
                <div><label>${iconImg('verify')} رقم الجوال</label><input name="customer_mobile"></div>
                <div class="full"><label>${iconImg('dealer')} البريد الإلكتروني (اختياري)</label><input name="customer_email" type="email"></div>
              </div>
              <div class="btn-row" style="margin-top:14px"><button class="btn btn-primary">تحقق الآن</button></div>
            </form>
            <div id="public-verify-result" style="margin-top:16px"></div>
          </div>


          <div class="tab-panel" id="forgot-panel">
            <h3 class="section-title">طلب تغيير كلمة المرور</h3>
            <p class="sub" style="margin-bottom:14px">يرسل الطلب إلى الإدارة، وبعد الموافقة يتم السماح للمركز بتغيير كلمة المرور.</p>
            <form id="dealer-forgot-password-form">
              <div class="grid-2">
                <div><label>${iconImg('dealer')} البريد الإلكتروني</label><input name="email" type="email" required></div>
                <div><label>${iconImg('verify')} رقم الهاتف</label><input name="phone" required></div>
              </div>
              <div class="btn-row" style="margin-top:14px">
                <button class="btn btn-primary">إرسال الطلب</button>
                <button class="btn btn-ghost" type="button" data-back-login>رجوع</button>
              </div>
              <div id="forgot-password-result" style="margin-top:12px"></div>
            </form>
          </div>
          <div class="footer-admin">
            <a class="btn btn-ghost" href="admin.html" style="padding:10px 12px;font-size:12px">دخول الإدارة</a>
          </div>
        </div>
      </div>
    `);
    bindPublicTabs();
  }

  function renderAdminLogin(alert='') {
    publicShell(`
      <div class="card card-pad" style="max-width:760px;margin:0 auto">
        <h1 class="title" style="font-size:34px">دخول الإدارة</h1>
        <p class="sub">كل الأدمنات يملكون كامل الصلاحيات في هذه النسخة.</p>
        ${alert}
        <form id="admin-login-form">
          <div class="grid-2">
            <div><label>${iconImg('dealer')} اسم المستخدم</label><input name="username" required></div>
            <div><label>${iconImg('settings')} كلمة المرور</label><input name="password" type="password" required></div>
          </div>
          <div class="btn-row" style="margin-top:14px">
            <button class="btn btn-primary">دخول</button>
            <button type="button" class="btn btn-outline" id="seed-admin-btn">تهيئة أول دخول للأدمن</button>
          </div>
        </form>
      </div>
    `);
  }

  async function ensureDefaultAdmin(username, password) {
    const email = `${username.replace(/@/g,'.')}@admin.zanarabia.local`;
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username, user_type: 'admin', full_name: username } }
    });
    if (signUpError && !/registered/i.test(signUpError.message)) return { ok:false, error: signUpError.message };
    let user = signUpData?.user || null;
    if (!user) {
      const temp = await supabase.auth.signInWithPassword({ email, password });
      user = temp.data?.user || null;
      if (temp.error) return { ok:false, error: temp.error.message };
      await supabase.auth.signOut();
    }
    if (user) {
      await supabase.from('admins').upsert([{ id:user.id, username, email, full_name:username }], { onConflict:'id' });
    }
    return { ok:true };
  }

  async function adminLogin(username, password) {
    const email = `${username.replace(/@/g,'.')}@admin.zanarabia.local`;
    let login = await supabase.auth.signInWithPassword({ email, password });
    if (login.error && ADMINS[username] === password) {
      const created = await ensureDefaultAdmin(username, password);
      if (!created.ok) return { ok:false, error:created.error };
      login = await supabase.auth.signInWithPassword({ email, password });
    }
    if (login.error) return { ok:false, error: login.error.message };
    return { ok:true };
  }

  async function dealerRegister(data) {
    const dealer_name = data.get('dealer_name')?.trim();
    const email = data.get('email')?.trim().toLowerCase();
    const phone = normPhone(data.get('phone'));
    const city = data.get('city')?.trim() || '';
    const password = data.get('password')?.trim();
    if (!dealer_name || !email || !phone || !password) return { ok:false, error:'أكمل جميع الحقول المطلوبة.' };
    const sign = await supabase.auth.signUp({
      email,
      password,
      options: { data: { dealer_name, phone, city, user_type: 'dealer' } }
    });
    if (sign.error) return { ok:false, error: sign.error.message };
    // Fetch generated dealer/qr if possible
    let qrHtml = '';
    if (sign.data?.user?.id) {
      const qr = await supabase.from('dealer_qr_codes').select('*').eq('dealer_id', sign.data.user.id).maybeSingle();
      const dealer = await supabase.from('dealers').select('*').eq('id', sign.data.user.id).maybeSingle();
      if (qr.data && dealer.data) {
        qrHtml = `
          <div class="qr-card">
            <div class="qr-box">
              <img src="${esc(qr.data.qr_image_url)}" alt="QR">
              <div class="small" style="margin-top:10px">يرجى أخذ لقطة شاشة لهذا الباركود</div>
            </div>
            <div class="note">
              <strong>كود المركز:</strong> ${esc(dealer.data.dealer_code)}<br><br>
              تم تسجيل المركز. يرجى أخذ لقطة شاشة لهذا الباركود الخاص بكم والاحتفاظ به. يمكنكم الرجوع إليه لاحقًا وتحميله في أي وقت من لوحة المركز.
            </div>
          </div>
        `;
      }
    }
    return { ok:true, html: qrHtml || '<div class="alert ok">تم تسجيل المركز وينتظر التفعيل من الإدارة.</div>' };
  }

  async function dealerLogin(data) {
    const email = data.get('email')?.trim().toLowerCase();
    const phone = normPhone(data.get('phone'));
    const password = data.get('password')?.trim();
    const login = await supabase.auth.signInWithPassword({ email, password });
    if (login.error) return { ok:false, error:'بيانات الدخول غير صحيحة.' };
    await loadIdentity();
    if (state.role !== 'dealer') return { ok:false, error:'هذا الحساب ليس حساب مركز.' };
    if (normPhone(state.me.phone || '') !== phone) {
      await supabase.auth.signOut();
      return { ok:false, error:'رقم الهاتف غير مطابق.' };
    }
    if (state.me.status !== 'active') {
      await supabase.auth.signOut();
      return { ok:false, error:'الحساب غير مفعل بعد.' };
    }
    return { ok:true };
  }

  async function requestPasswordReset(email, phone) {
    const dq = await supabase.from('dealers').select('*').eq('email', String(email||'').trim().toLowerCase()).maybeSingle();
    const dealer = dq.data || null;
    if (!dealer) return { ok:false, error:'المركز غير موجود.' };
    if (normPhone(dealer.phone || '') !== normPhone(phone)) return { ok:false, error:'رقم الهاتف غير مطابق.' };
    const ins = await supabase.from('password_reset_requests').insert([{ dealer_id: dealer.id, email: dealer.email, phone: dealer.phone, status: 'pending' }]);
    if (ins.error) return { ok:false, error: ins.error.message };
    const admins = await supabase.from('admins').select('id');
    if (admins.data?.length) {
      await supabase.from('notifications').insert(admins.data.map(a => ({ user_type:'admin', user_id:a.id, title:'طلب تغيير كلمة المرور', body:`المركز ${dealer.dealer_name} طلب تغيير كلمة المرور.` })));
    }
    return { ok:true };
  }

  async function verifyRoll(data, prefilledCode='') {
    const dealer_code = (data.get('dealer_code') || prefilledCode || '').trim().toUpperCase();
    const roll_number = (data.get('roll_number') || '').trim();
    const customer_name = (data.get('customer_name') || '').trim();
    const customer_mobile = normPhone(data.get('customer_mobile'));
    const customer_email = (data.get('customer_email') || '').trim().toLowerCase();

    let dealer = null;
    if (dealer_code) {
      const dq = await supabase.from('dealers').select('*').eq('dealer_code', dealer_code).maybeSingle();
      dealer = dq.data || null;
    }
    const rq = await supabase.from('rolls').select('*').eq('roll_number', roll_number).maybeSingle();
    const roll = rq.data || null;

    let result = null;
    if (!roll) {
      result = { status:'invalid', text:'هذا الرقم غير صحيح' };
    } else if (dealer && dealer.id !== roll.dealer_id) {
      result = { status:'invalid', text:'هذا الرقم غير صحيح' };
    } else if (roll.verification_status === 'pending_review') {
      result = { status:'review', text:'هذا الرول تحت المراجعة من المنصة' };
    } else if ((roll.current_uses || 0) === 0 || roll.verification_status === 'reopened') {
      result = { status:'unused', text:`هذا الرول لم يتم استخدامه وهو لدى مركز ${roll.dealer_name}` };
    } else {
      const lastW = await supabase.from('warranties').select('install_date,city').eq('roll_number', roll_number).order('created_at', { ascending:false }).limit(1).maybeSingle();
      const dt = lastW.data?.install_date || '-';
      const city = lastW.data?.city || roll.last_city || '-';
      result = {
        status:'used',
        text:`تم استخدام هذا الرول بتاريخ ${dt} لدى مركز ${roll.dealer_name} بمنطقة ${city}`,
        warning:`يرجى التحقق من رقم الرول والحذر من المنتجات المقلدة. في حالة وجود رصد أي مخالفة يرجى التواصل مع زان العربية عبر الدعم أو واتساب أو البريد: ${cfg.SUPPORT_EMAIL}`
      };
    }

    await supabase.from('roll_verifications').insert([{
      dealer_id: dealer?.id || null,
      dealer_name: dealer?.dealer_name || null,
      dealer_code: dealer_code || null,
      roll_number,
      customer_name: customer_name || null,
      customer_mobile: customer_mobile || null,
      customer_email: customer_email || null,
      result_status: result.status,
      result_message: result.text,
      verification_source: prefilledCode ? 'qr_center' : 'manual',
      ip_address: '',
      user_agent: navigator.userAgent
    }]);

    return result;
  }

  function verificationHtml(result) {
    if (!result) return '';
    return `
      <div class="verify-result ${esc(result.status)}">
        <strong>${esc(result.text)}</strong>
        ${result.warning ? `<div class="verify-warning">${esc(result.warning)}</div>` : ''}
      </div>
    `;
  }

  async function dealerDashboard() {
    const [rollsR, warrantiesR, verificationsR, notifsR] = await Promise.all([
      supabase.from('rolls').select('*').eq('dealer_id', state.me.id).order('created_at', { ascending:false }),
      supabase.from('warranties').select('*').eq('dealer_id', state.me.id).order('created_at', { ascending:false }),
      supabase.from('roll_verifications').select('*').eq('dealer_id', state.me.id).order('verified_at', { ascending:false }),
      supabase.from('notifications').select('*').eq('user_type', 'dealer').eq('user_id', state.me.id).order('created_at', { ascending:false }).limit(10),
    ]);
    const rolls = rollsR.data || [];
    const warranties = warrantiesR.data || [];
    const verifications = verificationsR.data || [];
    const notifs = notifsR.data || [];
    const stats = {
      available: rolls.filter(r => (r.current_uses || 0) < (r.max_allowed_uses || 1)).length,
      used: rolls.filter(r => (r.current_uses || 0) > 0).length,
      warranties: warranties.length,
      verifications: verifications.length
    };

    layout('dealer', 'dashboard', `
      <div class="headline">
        <div>
          <h1 class="title" style="font-size:34px">لوحة المركز</h1>
          <p class="sub">${esc(state.me.dealer_name)} — الكود الداخلي: ${esc(state.me.dealer_code)}</p>
        </div>
        <div class="inline-actions">
          <a class="btn btn-outline" href="index.html">الرئيسية</a>
        </div>
      </div>

      <div class="stats">
        <div class="stat"><div class="k">${iconImg('roll')} رولات قابلة للاستخدام</div><div class="v">${stats.available}</div></div>
        <div class="stat"><div class="k">${iconImg('roll')} رولات مستخدمة</div><div class="v">${stats.used}</div></div>
        <div class="stat"><div class="k">${iconImg('car')} الضمانات</div><div class="v">${stats.warranties}</div></div>
        <div class="stat"><div class="k">${iconImg('verify')} عمليات التحقق</div><div class="v">${stats.verifications}</div></div>
      </div>

      <div class="chart-grid" style="margin-top:18px">
        <div class="chart-card">
          <h3 class="section-title">آخر الإشعارات</h3>
          ${notifs.length ? notifs.map(n => `<div class="note" style="margin-bottom:10px"><strong>${esc(n.title)}</strong><br>${esc(n.body)}</div>`).join('') : '<div class="note">لا توجد إشعارات جديدة.</div>'}
        </div>
        <div class="chart-card">
          <h3 class="section-title">ملخص التشغيل</h3>
          <div class="note">
            يستخدم هذا المركز QR فريدًا للتحقق من رقم الرول. كل تحقق يصل من العميل النهائي يُسجل في قاعدة البيانات ويرتبط بهذا المركز تلقائيًا.
          </div>
        </div>
      </div>
    `);
  }

  async function dealerQRPage() {
    layout('dealer', 'qr', `
      <div class="headline">
        <div><h1 class="title" style="font-size:34px">باركود المركز</h1><p class="sub">يمكن الرجوع إليه وتحميله في أي وقت.</p></div>
      </div>
      <div class="card card-pad">
        ${state.dealerQR ? `
          <div class="qr-card">
            <div class="qr-box">
              <img src="${esc(state.dealerQR.qr_image_url)}" alt="QR">
              <div class="small" style="margin-top:10px">امسح للتحقق من رقم رول المنتج</div>
            </div>
            <div>
              <div class="note">
                <strong>كود المركز:</strong> ${esc(state.dealerQR.dealer_code)}<br><br>
                <strong>رابط التحقق:</strong><br>
                <a href="${esc(state.dealerQR.verification_url)}" target="_blank">${esc(state.dealerQR.verification_url)}</a><br><br>
                يرجى أخذ لقطة شاشة لهذا الباركود والاحتفاظ به. يمكنكم الرجوع إليه وتحميله لاحقًا أو إرساله للمركز عند الحاجة.
              </div>
              <div class="btn-row" style="margin-top:14px">
                <a class="btn btn-primary" href="${esc(state.dealerQR.qr_image_url)}" target="_blank">${iconImg('download')} فتح / تحميل الباركود</a>
                <a class="btn btn-outline" href="${esc(state.dealerQR.verification_url)}" target="_blank">${iconImg('verify')} فتح صفحة التحقق</a>
              </div>
            </div>
          </div>
        ` : `<div class="alert info">لم يتم العثور على QR لهذا المركز بعد.</div>`}
      </div>
    `);
  }

  async function dealerWarrantyPage(alert='') {
    const rollsRes = await supabase.from('rolls').select('*').eq('dealer_id', state.me.id).order('created_at', { ascending:false });
    const rolls = rollsRes.data || [];
    layout('dealer', 'warranty', `
      <div class="headline">
        <div><h1 class="title" style="font-size:34px">تسجيل ضمان</h1><p class="sub">أدخل بيانات العميل والسيارة وارفع الملفات المطلوبة.</p></div>
      </div>
      <div class="card card-pad">
        ${alert}
        <form id="dealer-warranty-form">
          <div class="grid-2">
            <div><label>${iconImg('dealer')} اسم العميل</label><input name="customer_name" required></div>
            <div><label>${iconImg('verify')} جوال العميل</label><input name="customer_mobile" required></div>
            <div><label>${iconImg('dealer')} البريد الإلكتروني</label><input name="customer_email" type="email"></div>
            <div><label>${iconImg('car')} VIN No</label><input name="vin_no" required></div>
            <div><label>${iconImg('car')} سنة الصنع</label><input name="manufacture_year" required></div>
            <div><label>${iconImg('car')} موديل السيارة</label><input name="car_model" required></div>
            <div><label>${iconImg('car')} لون السيارة</label><input name="car_color" required></div>
            <div><label>${iconImg('car')} License Plate No</label><input name="license_plate_no" required></div>
            <div><label>${iconImg('report')} رقم الفاتورة</label><input name="invoice_number" required></div>
            <div><label>${iconImg('dashboard')} المدينة</label><input name="city" required></div>
            <div class="full">
              <label>${iconImg('roll')} رقم الرول</label>
              <select name="roll_number" required>
                <option value="">اختر</option>
                ${rolls.map(r => `<option value="${esc(r.roll_number)}">${esc(r.roll_number)} — ${esc(r.product_category)} — استخدام ${r.current_uses || 0}/${r.max_allowed_uses || 1}</option>`).join('')}
              </select>
            </div>
            <div class="full"><label>${iconImg('report')} ملاحظات اختيارية</label><textarea name="notes" placeholder="مثال: نصف حماية / ربع حماية / ملاحظات على الفاتورة"></textarea></div>

            <div><label>${iconImg('car')} صورة أمام</label><input type="file" name="front_image" accept="image/*" required><div class="preview"></div></div>
            <div><label>${iconImg('car')} صورة خلف</label><input type="file" name="rear_image" accept="image/*" required><div class="preview"></div></div>
            <div><label>${iconImg('car')} صورة يسار</label><input type="file" name="left_image" accept="image/*" required><div class="preview"></div></div>
            <div><label>${iconImg('car')} صورة يمين</label><input type="file" name="right_image" accept="image/*" required><div class="preview"></div></div>
            <div><label>${iconImg('report')} صورة رخصة السيارة</label><input type="file" name="license_image" accept="image/*" required><div class="preview"></div></div>
            <div><label>${iconImg('report')} صورة الفاتورة</label><input type="file" name="invoice_image" accept="image/*,.pdf" required><div class="preview"></div></div>
          </div>
          <div class="btn-row" style="margin-top:14px">
            <button class="btn btn-primary">${iconImg('download')} حفظ الضمان</button>
          </div>
        </form>
      </div>
    `);
  }

  async function uploadFile(file, folder='warranty') {
    const ext = file.name.split('.').pop();
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from('warranty-files').upload(path, file, { upsert: false });
    if (up.error) throw new Error(up.error.message);
    const pub = supabase.storage.from('warranty-files').getPublicUrl(path);
    return pub.data.publicUrl;
  }

  async function saveWarranty(form) {
    const fd = new FormData(form);
    const required = ['customer_name','customer_mobile','vin_no','manufacture_year','car_model','car_color','license_plate_no','invoice_number','roll_number','city'];
    for (const r of required) if (!String(fd.get(r) || '').trim()) return { ok:false, error:'أكمل جميع الحقول المطلوبة.' };
    const imgs = ['front_image','rear_image','left_image','right_image','license_image','invoice_image'];
    for (const i of imgs) if (!(form.querySelector(`[name="${i}"]`).files[0])) return { ok:false, error:'يجب رفع 4 صور للسيارة وصورة الرخصة وصورة الفاتورة.' };

    const roll_number = String(fd.get('roll_number')).trim();
    const rollQ = await supabase.from('rolls').select('*').eq('roll_number', roll_number).eq('dealer_id', state.me.id).maybeSingle();
    const roll = rollQ.data;
    if (!roll) return { ok:false, error:'هذا الرول غير مخصص لهذا المركز.' };
    const currentUses = roll.current_uses || 0;
    const maxUses = roll.max_allowed_uses || 1;

    const files = {};
    for (const i of imgs) {
      files[i] = await uploadFile(form.querySelector(`[name="${i}"]`).files[0], `dealer_${state.me.id}`);
    }

    const coverageMap = {
      0:'حماية كاملة',
      1:'نصف حماية',
      2:'ربع + ربع',
      3:'ربع حماية'
    };
    const usage_segment = coverageMap[currentUses] || 'حماية';
    const status = currentUses === 0 ? 'approved' : 'pending_review';

    const ins = await supabase.from('warranties').insert([{
      dealer_id: state.me.id,
      dealer_name: state.me.dealer_name,
      customer_name: String(fd.get('customer_name')).trim(),
      customer_mobile: normPhone(fd.get('customer_mobile')),
      customer_email: String(fd.get('customer_email') || '').trim() || null,
      vin_no: String(fd.get('vin_no')).trim(),
      manufacture_year: String(fd.get('manufacture_year')).trim(),
      car_model: String(fd.get('car_model')).trim(),
      car_color: String(fd.get('car_color')).trim(),
      license_plate_no: String(fd.get('license_plate_no')).trim(),
      invoice_number: String(fd.get('invoice_number')).trim(),
      roll_number,
      city: String(fd.get('city')).trim(),
      usage_segment,
      notes: String(fd.get('notes') || '').trim() || null,
      status,
      front_image: files.front_image,
      rear_image: files.rear_image,
      left_image: files.left_image,
      right_image: files.right_image,
      license_image: files.license_image,
      invoice_image: files.invoice_image,
      install_date: new Date().toISOString().slice(0,10),
    }]);
    if (ins.error) return { ok:false, error:ins.error.message };

    if (currentUses === 0) {
      await supabase.from('rolls').update({
        current_uses: currentUses + 1,
        verification_status: 'used',
        last_used_at: now(),
        last_city: String(fd.get('city')).trim(),
        last_invoice_no: String(fd.get('invoice_number')).trim(),
        last_customer_name: String(fd.get('customer_name')).trim()
      }).eq('roll_number', roll_number);
      return { ok:true, info:'تم استخدام الرول وتوثيق الضمان.' };
    }

    if (currentUses < maxUses) {
      await supabase.from('roll_usage_requests').insert([{
        dealer_id: state.me.id,
        roll_number,
        current_uses: currentUses,
        requested_uses: Math.min(4, currentUses + 1),
        notes: String(fd.get('notes') || '').trim() || null,
        status: 'pending'
      }]);
      await supabase.from('rolls').update({ verification_status:'pending_review' }).eq('roll_number', roll_number);
      // push to admins
      const admins = await supabase.from('admins').select('id');
      if (admins.data?.length) {
        await supabase.from('notifications').insert(admins.data.map(a => ({
          user_type:'admin',
          user_id:a.id,
          title:'طلب إعادة استخدام رول',
          body:`المركز ${state.me.dealer_name} يريد استخدام الرول ${roll_number} مرة أخرى.`
        })));
      }
      return { ok:true, info:'يتم مراجعة هذا الرول والتحقق منه من المنصة.' };
    }
    return { ok:false, error:'هذا الرول استنفد عدد الاستخدامات المسموح بها.' };
  }

  async function dealerRecordsPage() {
    const warranties = (await supabase.from('warranties').select('*').eq('dealer_id', state.me.id).order('created_at',{ascending:false})).data || [];
    layout('dealer', 'records', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">سجلات الضمان</h1><p class="sub">آخر السجلات الخاصة بالمركز.</p></div></div>
      <div class="card card-pad">
        <div class="table-wrap">
          <table>
            <thead><tr><th>العميل</th><th>VIN</th><th>الرول</th><th>الفاتورة</th><th>نوع التغطية</th><th>الحالة</th><th>التاريخ</th></tr></thead>
            <tbody>
              ${warranties.map(w => `<tr>
                <td>${esc(w.customer_name)}</td>
                <td>${esc(w.vin_no)}</td>
                <td>${esc(w.roll_number)}</td>
                <td>${esc(w.invoice_number)}</td>
                <td>${esc(w.usage_segment)}</td>
                <td><span class="badge ${esc(w.status)}">${esc(w.status)}</span></td>
                <td>${esc(w.install_date)}</td>
              </tr>`).join('') || `<tr><td colspan="7">لا توجد بيانات</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  async function dealerVerificationsPage() {
    const rows = (await supabase.from('roll_verifications').select('*').eq('dealer_id', state.me.id).order('verified_at',{ascending:false}).limit(100)).data || [];
    layout('dealer', 'verifications', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">سجل المتحققين</h1><p class="sub">كل العمليات التي وصلت من QR أو من كود مركزكم.</p></div></div>
      <div class="card card-pad">
        <div class="table-wrap">
          <table>
            <thead><tr><th>الرول</th><th>اسم العميل</th><th>الجوال</th><th>البريد</th><th>النتيجة</th><th>الوقت</th></tr></thead>
            <tbody>
              ${rows.map(v => `<tr>
                <td>${esc(v.roll_number)}</td>
                <td>${esc(v.customer_name)}</td>
                <td>${esc(v.customer_mobile)}</td>
                <td>${esc(v.customer_email)}</td>
                <td><span class="badge ${esc(v.result_status)}">${esc(v.result_status)}</span></td>
                <td>${esc(new Date(v.verified_at).toLocaleString('en-GB'))}</td>
              </tr>`).join('') || `<tr><td colspan="6">لا توجد بيانات</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  async function dealerChatPage() {
    let thread = (await supabase.from('chat_threads').select('*').eq('dealer_id', state.me.id).maybeSingle()).data;
    if (!thread) {
      const created = await supabase.from('chat_threads').insert([{ dealer_id: state.me.id, status:'open' }]).select().single();
      thread = created.data;
    }
    const messages = (await supabase.from('chat_messages').select('*').eq('thread_id', thread.id).order('created_at',{ascending:true})).data || [];
    layout('dealer', 'chat', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">الدعم الداخلي</h1><p class="sub">المحادثة محفوظة دائمًا ولا تُحذف.</p></div></div>
      <div class="card card-pad">
        <div class="chat-window">
          <div class="chat-messages">
            ${messages.map(m => `<div class="bubble ${m.sender_type==='dealer'?'me':'other'}">${esc(m.message_text).replace(/\n/g,'<br>')}</div>`).join('')}
          </div>
          <form id="dealer-chat-form" data-thread="${thread.id}">
            <textarea name="message_text" placeholder="اكتب رسالتك للدعم الداخلي"></textarea>
            <div class="btn-row" style="margin-top:12px"><button class="btn btn-primary">إرسال</button></div>
          </form>
        </div>
      </div>
    `);
  }

  async function sendDealerChat(form) {
    const message_text = form.message_text.value.trim();
    if (!message_text) return { ok:false, error:'اكتب الرسالة أولًا.' };
    const thread_id = form.dataset.thread;
    const res = await supabase.from('chat_messages').insert([{
      thread_id,
      sender_type:'dealer',
      sender_id: state.me.id,
      message_text
    }]);
    if (res.error) return { ok:false, error:res.error.message };
    const admins = await supabase.from('admins').select('id');
    if (admins.data?.length) {
      await supabase.from('notifications').insert(admins.data.map(a => ({
        user_type:'admin',
        user_id:a.id,
        title:'رسالة دعم جديدة',
        body:`رسالة جديدة من المركز ${state.me.dealer_name}.`
      })));
    }
    return { ok:true };
  }

  async function adminDashboard() {
    const [dealersR, rollsR, warrantiesR, verR, reqR, notifR] = await Promise.all([
      supabase.from('dealers').select('*').order('created_at', {ascending:false}),
      supabase.from('rolls').select('*'),
      supabase.from('warranties').select('*'),
      supabase.from('roll_verifications').select('*'),
      supabase.from('roll_usage_requests').select('*').eq('status','pending'),
      supabase.from('notifications').select('*').eq('user_type','admin').eq('user_id', state.me.id).order('created_at',{ascending:false}).limit(10),
    ]);
    const dealers = dealersR.data || [];
    const rolls = rollsR.data || [];
    const warranties = warrantiesR.data || [];
    const verifications = verR.data || [];
    const requests = reqR.data || [];
    const notifications = notifR.data || [];

    const byMonth = {};
    warranties.forEach(w => {
      const m = String(w.created_at).slice(0,7);
      byMonth[m] = (byMonth[m] || 0) + 1;
    });
    const byDealer = {};
    verifications.forEach(v => {
      const k = v.dealer_name || 'غير محدد';
      byDealer[k] = (byDealer[k] || 0) + 1;
    });
    const months = Object.entries(byMonth).sort((a,b)=>a[0].localeCompare(b[0]));
    const dealerCounts = Object.entries(byDealer).sort((a,b)=>b[1]-a[1]).slice(0,5);

    layout('admin', 'dashboard', `
      <div class="headline">
        <div><h1 class="title" style="font-size:34px">لوحة التحكم</h1><p class="sub">المستخدم الحالي: ${esc(state.me.username)}</p></div>
        <div class="inline-actions">
          <a class="btn btn-outline" href="index.html">الرئيسية</a>
        </div>
      </div>

      <div class="stats">
        <div class="stat"><div class="k">${iconImg('dealer')} مراكز معلقة</div><div class="v">${dealers.filter(d=>d.status==='pending').length}</div></div>
        <div class="stat"><div class="k">${iconImg('dealer')} مراكز نشطة</div><div class="v">${dealers.filter(d=>d.status==='active').length}</div></div>
        <div class="stat"><div class="k">${iconImg('roll')} إجمالي الرولات</div><div class="v">${rolls.length}</div></div>
        <div class="stat"><div class="k">${iconImg('car')} عدد الضمانات</div><div class="v">${warranties.length}</div></div>
      </div>

      <div class="stats" style="margin-top:14px">
        <div class="stat"><div class="k">${iconImg('verify')} إجمالي التحققات</div><div class="v">${verifications.length}</div></div>
        <div class="stat"><div class="k">${iconImg('bell')} طلبات إعادة الاستخدام</div><div class="v">${requests.length}</div></div>
        <div class="stat"><div class="k">${iconImg('chat')} محادثات الدعم</div><div class="v">${(await supabase.from('chat_threads').select('*')).data?.length || 0}</div></div>
        <div class="stat"><div class="k">${iconImg('settings')} الحالة</div><div class="v" style="font-size:20px">نشط</div></div>
      </div>

      <div class="chart-grid" style="margin-top:18px">
        <div class="chart-card">
          <h3 class="section-title">الضمانات الشهرية</h3>
          <div class="mini-bars">
            ${months.map(([m,c]) => `<div class="bar-wrap"><div class="bar" style="height:${Math.max(14, Math.round((c/max(months.map(x=>x[1])))*160))}px"></div><div class="small">${esc(m)}</div><strong>${c}</strong></div>`).join('') || '<div class="note">لا توجد بيانات</div>'}
          </div>
        </div>
        <div class="chart-card">
          <h3 class="section-title">أكثر المراكز تحققًا</h3>
          ${dealerCounts.map(([d,c]) => `<div class="hbar-row"><div>${esc(d)}</div><div><div class="hbar" style="width:${Math.round((c/max(dealerCounts.map(x=>x[1])))*100)}%"></div></div><strong>${c}</strong></div>`).join('') || '<div class="note">لا توجد بيانات</div>'}
        </div>
      </div>

      <div class="card card-pad" style="margin-top:18px">
        <h3 class="section-title">آخر الإشعارات</h3>
        ${notifications.length ? notifications.map(n => `<div class="note" style="margin-bottom:10px"><strong>${esc(n.title)}</strong><br>${esc(n.body)}</div>`).join('') : '<div class="note">لا توجد إشعارات جديدة.</div>'}
      </div>
    `);
  }

  async function adminDealersPage(alert='') {
    const dealers = (await supabase.from('dealers').select('*').order('created_at',{ascending:false})).data || [];
    layout('admin', 'dealers', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">المراكز</h1><p class="sub">تفعيل وتعطيل المراكز ومراجعة بياناتها.</p></div></div>
      ${alert}
      <div class="card card-pad">
        <div class="table-wrap">
          <table>
            <thead><tr><th>الاسم</th><th>الكود</th><th>البريد</th><th>الهاتف</th><th>المدينة</th><th>الحالة</th><th>الإجراء</th></tr></thead>
            <tbody>
              ${dealers.map(d => `<tr>
                <td>${esc(d.dealer_name)}</td>
                <td>${esc(d.dealer_code)}</td>
                <td>${esc(d.email)}</td>
                <td>${esc(d.phone)}</td>
                <td>${esc(d.city)}</td>
                <td><span class="badge ${esc(d.status)}">${esc(d.status)}</span></td>
                <td class="inline-actions">
                  ${d.status !== 'active' ? `<button class="btn btn-primary dealer-activate-btn" data-id="${d.id}">تفعيل</button>` : `<button class="btn btn-soft dealer-deactivate-btn" data-id="${d.id}">تعطيل</button>`}
                </td>
              </tr>`).join('') || `<tr><td colspan="7">لا توجد بيانات</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  async function adminRollsPage(alert='') {
    const [dealers, rolls] = await Promise.all([
      (await supabase.from('dealers').select('*').eq('status','active').order('dealer_name')).data || [],
      (await supabase.from('rolls').select('*').order('created_at',{ascending:false}).limit(200)).data || []
    ]);
    layout('admin', 'rolls', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">الرولات</h1><p class="sub">تخصيص الرولات للمراكز وإدارة عدد الاستخدامات.</p></div></div>
      ${alert}
      <div class="card card-pad">
        <form id="admin-rolls-form">
          <div class="grid-3">
            <div><label>${iconImg('dealer')} المركز</label><select name="dealer_id" required><option value="">اختر</option>${dealers.map(d=>`<option value="${d.id}" data-name="${esc(d.dealer_name)}">${esc(d.dealer_name)} — ${esc(d.dealer_code)}</option>`).join('')}</select></div>
            <div><label>${iconImg('roll')} فئة المنتج</label><select name="product_category" required><option>حماية</option><option>تظليل</option><option>عناية</option><option>منتجات أخرى</option></select></div>
            <div><label>${iconImg('verify')} عدد الاستخدامات المسموح</label><select name="max_allowed_uses" required><option value="1">1 - حماية كاملة</option><option value="2">2 - كاملة + نصف</option><option value="3">3 - نصف + ربع + ربع</option><option value="4">4 - ربع + ربع + ربع + ربع</option></select></div>
            <div class="full"><label>${iconImg('roll')} أرقام الرولات - كل رقم في سطر</label><textarea name="roll_numbers" required></textarea></div>
          </div>
          <div class="btn-row" style="margin-top:14px"><button class="btn btn-primary">إضافة الرولات</button></div>
        </form>
      </div>

      <div class="card card-pad" style="margin-top:18px">
        <div class="table-wrap">
          <table>
            <thead><tr><th>الرول</th><th>المركز</th><th>الفئة</th><th>الاستخدام</th><th>الحالة</th></tr></thead>
            <tbody>
              ${rolls.map(r => `<tr>
                <td>${esc(r.roll_number)}</td>
                <td>${esc(r.dealer_name)}</td>
                <td>${esc(r.product_category)}</td>
                <td>${r.current_uses || 0}/${r.max_allowed_uses || 1}</td>
                <td><span class="badge ${esc(r.verification_status)}">${esc(r.verification_status)}</span></td>
              </tr>`).join('') || `<tr><td colspan="5">لا توجد بيانات</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  async function adminRequestsPage(alert='') {
    const reqs = (await supabase.from('roll_usage_requests').select('*, dealers(dealer_name)').eq('status','pending').order('created_at',{ascending:false})).data || [];
    layout('admin', 'requests', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">طلبات إعادة الاستخدام</h1><p class="sub">الموافقة على إعادة استخدام الرول أو رفضها.</p></div></div>
      ${alert}
      <div class="card card-pad">
        <div class="table-wrap">
          <table>
            <thead><tr><th>المركز</th><th>الرول</th><th>الاستخدام الحالي</th><th>المطلوب</th><th>الملاحظة</th><th>الإجراء</th></tr></thead>
            <tbody>
              ${reqs.map(r => `<tr>
                <td>${esc(r.dealers?.dealer_name || '')}</td>
                <td>${esc(r.roll_number)}</td>
                <td>${r.current_uses}</td>
                <td>${r.requested_uses}</td>
                <td>${esc(r.notes)}</td>
                <td class="inline-actions">
                  <select class="reuse-approve-select" data-id="${r.id}">
                    <option value="2">مرتين</option>
                    <option value="3">ثلاث مرات</option>
                    <option value="4">أربع مرات</option>
                  </select>
                  <button class="btn btn-primary reuse-approve-btn" data-id="${r.id}">اعتماد</button>
                </td>
              </tr>`).join('') || `<tr><td colspan="6">لا توجد طلبات معلقة</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  async function adminVerificationsPage() {
    const rows = (await supabase.from('roll_verifications').select('*').order('verified_at',{ascending:false}).limit(200)).data || [];
    layout('admin', 'verifications', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">تحققات الرول</h1><p class="sub">كل عمليات التحقق المرتبطة بالمراكز والعملاء النهائيين.</p></div></div>
      <div class="card card-pad">
        <div class="table-wrap">
          <table>
            <thead><tr><th>المركز</th><th>الكود</th><th>الرول</th><th>اسم العميل</th><th>الجوال</th><th>النتيجة</th><th>المصدر</th><th>الوقت</th></tr></thead>
            <tbody>
              ${rows.map(v => `<tr>
                <td>${esc(v.dealer_name)}</td>
                <td>${esc(v.dealer_code)}</td>
                <td>${esc(v.roll_number)}</td>
                <td>${esc(v.customer_name)}</td>
                <td>${esc(v.customer_mobile)}</td>
                <td><span class="badge ${esc(v.result_status)}">${esc(v.result_status)}</span></td>
                <td>${esc(v.verification_source)}</td>
                <td>${esc(new Date(v.verified_at).toLocaleString('en-GB'))}</td>
              </tr>`).join('') || `<tr><td colspan="8">لا توجد بيانات</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  function buildReportHtml(title, headers, rows) {
    return `
      <!doctype html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8">
        <title>${esc(title)}</title>
        <style>
          body{font-family:Arial,sans-serif;padding:24px;color:#111}
          .report-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}
          .report-brand img{display:block}
          table{width:100%;border-collapse:collapse}
          th,td{border:1px solid #ddd;padding:10px;text-align:right}
          th{background:#f7f7f7}
          .report-sign{margin-top:30px;padding-top:16px;border-top:1px solid #ddd;text-align:left;color:#444}
        </style>
      </head>
      <body>
        <div class="report-header">
          <div class="report-brand">
            <img src="assets/img/zan-black.png" style="height:34px">
            <img src="assets/img/xpel-black.png" style="height:24px;margin-top:8px">
          </div>
          <div>
            <h2 style="margin:0">${esc(title)}</h2>
            <div style="color:#666">${esc(new Date().toLocaleString('en-GB'))}</div>
          </div>
        </div>
        <table>
          <thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
        <div class="report-sign">
          Marketing Department - Asem Munis
        </div>
      </body>
      </html>
    `;
  }

  function downloadText(filename, content, mime='text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  function exportCsv(filename, headers, rows) {
    const lines = [headers.join(',')].concat(rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')));
    downloadText(filename, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
  }

  function exportDoc(filename, html) {
    downloadText(filename, html, 'application/msword');
  }

  function openPrintWindow(html) {
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 300);
  }

  async function adminReportsPage() {
    layout('admin', 'reports', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">التقارير والتصدير</h1><p class="sub">تصدير بصيغ متعددة مع هوية زان العربية وXPEL وتوقيع الإدارة.</p></div></div>
      <div class="card card-pad">
        <div class="quick-actions">
          <button class="quick-card export-btn" data-kind="dealers" type="button"><strong>تقرير المراكز</strong><span>CSV / DOC / PDF Print</span></button>
          <button class="quick-card export-btn" data-kind="rolls" type="button"><strong>تقرير الرولات</strong><span>CSV / DOC / PDF Print</span></button>
          <button class="quick-card export-btn" data-kind="warranties" type="button"><strong>تقرير الضمانات</strong><span>CSV / DOC / PDF Print</span></button>
          <button class="quick-card export-btn" data-kind="verifications" type="button"><strong>تقرير التحققات</strong><span>CSV / DOC / PDF Print</span></button>
        </div>
      </div>
    `);
  }

  async function fetchReport(kind) {
    if (kind === 'dealers') {
      const data = (await supabase.from('dealers').select('*').order('created_at',{ascending:false})).data || [];
      return {
        title: 'Dealers Report',
        headers: ['Dealer Name','Dealer Code','Email','Phone','City','Status','Created At'],
        rows: data.map(d => [d.dealer_name,d.dealer_code,d.email,d.phone,d.city,d.status,d.created_at])
      };
    }
    if (kind === 'rolls') {
      const data = (await supabase.from('rolls').select('*').order('created_at',{ascending:false})).data || [];
      return {
        title: 'Rolls Report',
        headers: ['Roll Number','Dealer','Dealer Code','Category','Uses','Status','Created At'],
        rows: data.map(r => [r.roll_number,r.dealer_name,r.dealer_code,r.product_category,`${r.current_uses||0}/${r.max_allowed_uses||1}`,r.verification_status,r.created_at])
      };
    }
    if (kind === 'warranties') {
      const data = (await supabase.from('warranties').select('*').order('created_at',{ascending:false})).data || [];
      return {
        title: 'Warranties Report',
        headers: ['Dealer','Customer','VIN','Roll','Invoice','Coverage','Status','Date'],
        rows: data.map(w => [w.dealer_name,w.customer_name,w.vin_no,w.roll_number,w.invoice_number,w.usage_segment,w.status,w.install_date])
      };
    }
    const data = (await supabase.from('roll_verifications').select('*').order('verified_at',{ascending:false})).data || [];
    return {
      title: 'Verifications Report',
      headers: ['Dealer','Dealer Code','Roll','Customer','Mobile','Status','Source','Verified At'],
      rows: data.map(v => [v.dealer_name,v.dealer_code,v.roll_number,v.customer_name,v.customer_mobile,v.result_status,v.verification_source,v.verified_at])
    };
  }

  async function adminChatPage() {
    const threads = (await supabase.from('chat_threads').select('*, dealers(dealer_name)').order('created_at',{ascending:false})).data || [];
    const selectedId = new URLSearchParams(location.hash.split('?')[1] || '').get('thread');
    let messages = [];
    let selected = null;
    if (selectedId) {
      selected = threads.find(t => t.id === selectedId) || null;
      if (selected) {
        messages = (await supabase.from('chat_messages').select('*').eq('thread_id', selected.id).order('created_at',{ascending:true})).data || [];
      }
    }
    layout('admin', 'chat', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">الدعم الداخلي</h1><p class="sub">كل المحادثات محفوظة للتدريب والمتابعة.</p></div></div>
      <div class="card card-pad">
        <div class="chat-box">
          <div class="chat-list">
            ${threads.map(t => `<a class="chat-thread ${selectedId===t.id?'active':''}" href="#/admin-chat?thread=${t.id}"><strong>${esc(t.dealers?.dealer_name || '')}</strong><div class="small">المحادثة</div></a>`).join('') || '<div class="note">لا توجد محادثات.</div>'}
          </div>
          <div class="chat-window">
            ${selected ? `
              <div class="chat-messages">
                ${messages.map(m => `<div class="bubble ${m.sender_type==='admin'?'me':'other'}">${esc(m.message_text).replace(/\n/g,'<br>')}</div>`).join('')}
              </div>
              <form id="admin-chat-form" data-thread="${selected.id}" data-dealer="${selected.dealer_id}">
                <textarea name="message_text" placeholder="اكتب رسالتك"></textarea>
                <div class="btn-row" style="margin-top:12px"><button class="btn btn-primary">إرسال</button></div>
              </form>
            ` : '<div class="note">اختر محادثة من القائمة.</div>'}
          </div>
        </div>
      </div>
    `);
  }

  async function sendAdminChat(form) {
    const message_text = form.message_text.value.trim();
    if (!message_text) return { ok:false, error:'اكتب الرسالة أولًا.' };
    const thread_id = form.dataset.thread;
    const dealer_id = form.dataset.dealer;
    const res = await supabase.from('chat_messages').insert([{
      thread_id,
      sender_type:'admin',
      sender_id: state.me.id,
      message_text
    }]);
    if (res.error) return { ok:false, error:res.error.message };
    await supabase.from('notifications').insert([{
      user_type:'dealer',
      user_id: dealer_id,
      title:'رسالة دعم جديدة',
      body:'لديك رسالة جديدة من إدارة زان العربية.'
    }]);
    return { ok:true };
  }

  async function adminSettingsPage(alert='') {
    const admins = (await supabase.from('admins').select('*').order('created_at',{ascending:false})).data || [];
    layout('admin', 'settings', `
      <div class="headline"><div><h1 class="title" style="font-size:34px">الإعدادات</h1><p class="sub">إضافة أدمن جديد بنفس الصلاحيات.</p></div></div>
      ${alert}
      <div class="card card-pad">
        <h3 class="section-title">الأدمنات الحاليون</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>اسم المستخدم</th><th>البريد</th><th>الاسم</th></tr></thead>
            <tbody>${admins.map(a => `<tr><td>${esc(a.username)}</td><td>${esc(a.email)}</td><td>${esc(a.full_name)}</td></tr>`).join('')}</tbody>
          </table>
        </div>
        <div style="height:18px"></div>
        <h3 class="section-title">إضافة أدمن جديد</h3>
        <form id="add-admin-form">
          <div class="grid-2">
            <div><label>${iconImg('dealer')} اسم المستخدم</label><input name="username" required></div>
            <div><label>${iconImg('settings')} كلمة المرور</label><input name="password" type="password" required></div>
          </div>
          <div class="btn-row" style="margin-top:14px"><button class="btn btn-primary">إنشاء الأدمن</button></div>
        </form>
      </div>
    `);
  }

  async function addAdmin(form) {
    const username = form.username.value.trim().toLowerCase();
    const password = form.password.value.trim();
    if (!username || !password) return { ok:false, error:'أكمل الحقول المطلوبة.' };
    const email = `${username.replace(/@/g,'.')}@admin.zanarabia.local`;
    const sign = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username, user_type:'admin', full_name:username } }
    });
    if (sign.error && !/registered/i.test(sign.error.message)) return { ok:false, error:sign.error.message };
    let user = sign.data?.user || null;
    if (!user) {
      const login = await supabase.auth.signInWithPassword({ email, password });
      if (login.error) return { ok:false, error:login.error.message };
      user = login.data.user;
      await supabase.auth.signOut();
      // restore current admin session
      location.reload();
      return { ok:true };
    }
    await supabase.from('admins').upsert([{ id:user.id, username, email, full_name:username }], { onConflict:'id' });
    return { ok:true };
  }

  async function activateDealer(id, active=true) {
    const status = active ? 'active' : 'inactive';
    const res = await supabase.from('dealers').update({ status }).eq('id', id);
    if (res.error) return { ok:false, error:res.error.message };
    return { ok:true };
  }

  async function addRolls(form) {
    const dealer_id = form.dealer_id.value;
    const opt = form.dealer_id.selectedOptions[0];
    const dealer_name = opt?.dataset?.name || '';
    const product_category = form.product_category.value;
    const max_allowed_uses = Number(form.max_allowed_uses.value || 1);
    const roll_numbers = form.roll_numbers.value.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
    if (!dealer_id || !product_category || !roll_numbers.length) return { ok:false, error:'أكمل الحقول المطلوبة.' };
    const dealer = (await supabase.from('dealers').select('*').eq('id', dealer_id).single()).data;
    const rows = roll_numbers.map(r => ({
      roll_number:r,
      dealer_id,
      dealer_name: dealer.dealer_name,
      dealer_code: dealer.dealer_code,
      dealer_email: dealer.email,
      product_category,
      max_allowed_uses,
      current_uses:0,
      verification_status:'unused'
    }));
    const res = await supabase.from('rolls').insert(rows);
    if (res.error) return { ok:false, error:res.error.message };
    return { ok:true };
  }

  async function approveReuse(id, approved_uses) {
    const req = (await supabase.from('roll_usage_requests').select('*').eq('id', id).single()).data;
    const up1 = await supabase.from('roll_usage_requests').update({
      status:'approved',
      reviewed_by: state.me.id,
      reviewed_at: now(),
      approved_uses: Number(approved_uses)
    }).eq('id', id);
    if (up1.error) return { ok:false, error:up1.error.message };
    const up2 = await supabase.from('rolls').update({
      max_allowed_uses: Number(approved_uses),
      verification_status:'reopened'
    }).eq('roll_number', req.roll_number);
    if (up2.error) return { ok:false, error:up2.error.message };
    await supabase.from('notifications').insert([{
      user_type:'dealer',
      user_id: req.dealer_id,
      title:'تم فتح استخدام الرول',
      body:`تمت الموافقة على إعادة استخدام الرول ${req.roll_number}.`
    }]);
    return { ok:true };
  }

  function bindPublicTabs() {
    document.querySelectorAll('.tab[data-tab]').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab[data-tab]').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.tab)?.classList.add('active');
      });
    });
  }

  async function render() {
    await loadIdentity();
    const r = route();

    if (r === '/') return publicLanding();
    if (r === '/admin-login') return renderAdminLogin();
    if (r === '/logout') {
      await supabase.auth.signOut();
      location.hash = state.entry === 'admin' ? '#/admin-login' : '#/';
      return;
    }
    if (r === '/verify') {
      const qs = new URLSearchParams(location.hash.split('?')[1] || '');
      return renderStandaloneVerify(qs.get('dealer') || '');
    }

    if (state.entry === 'admin' && !state.session) return renderAdminLogin();
    if (!state.session) return publicLanding(msg('يرجى تسجيل الدخول أولًا.','bad'));

    if (state.role === 'dealer') {
      if (r === '/dealer-dashboard') return dealerDashboard();
      if (r === '/dealer-qr') return dealerQRPage();
      if (r === '/dealer-warranty') return dealerWarrantyPage();
      if (r === '/dealer-records') return dealerRecordsPage();
      if (r === '/dealer-verifications') return dealerVerificationsPage();
      if (r === '/dealer-chat') return dealerChatPage();
      location.hash = '#/dealer-dashboard';
      return;
    }

    if (state.role === 'admin') {
      if (r === '/admin-dashboard') return adminDashboard();
      if (r === '/admin-dealers') return adminDealersPage();
      if (r === '/admin-rolls') return adminRollsPage();
      if (r === '/admin-requests') return adminRequestsPage();
      if (r === '/admin-verifications') return adminVerificationsPage();
      if (r === '/admin-reports') return adminReportsPage();
      if (r === '/admin-chat') return adminChatPage();
      if (r === '/admin-settings') return adminSettingsPage();
      location.hash = '#/admin-dashboard';
      return;
    }

    publicLanding(msg('الدخول تم ولكن لا توجد صلاحية لهذا المسار.','bad'));
  }

  function renderStandaloneVerify(prefilled='') {
    publicShell(`
      <div class="card card-pad" style="max-width:920px;margin:0 auto">
        <h1 class="title" style="font-size:34px">تحقق من رقم رول المنتج</h1>
        <p class="sub">أدخل بيانات التحقق. عند الدخول من QR الخاص بالمركز سيتم تعبئة كود المركز تلقائيًا وربط العملية به.</p>
        <form id="verify-form-standalone" data-prefilled="${esc(prefilled)}" style="margin-top:18px">
          <div class="grid-2">
            <div><label>${iconImg('dealer')} كود المركز</label><input name="dealer_code" value="${esc(prefilled)}" ${prefilled?'readonly':''} required></div>
            <div><label>${iconImg('roll')} رقم الرول</label><input name="roll_number" required></div>
            <div><label>${iconImg('dealer')} اسم العميل</label><input name="customer_name"></div>
            <div><label>${iconImg('verify')} رقم الجوال</label><input name="customer_mobile"></div>
            <div class="full"><label>${iconImg('dealer')} البريد الإلكتروني (اختياري)</label><input name="customer_email" type="email"></div>
          </div>
          <div class="btn-row" style="margin-top:14px"><button class="btn btn-primary">تحقق الآن</button></div>
        </form>
        <div id="standalone-verify-result" style="margin-top:16px"></div>
      </div>
    `);
  }

  function bindGlobal() {
    document.addEventListener('submit', async (e) => {
      if (e.target.id === 'dealer-register-form') {
        e.preventDefault();
        const res = await dealerRegister(new FormData(e.target));
        document.getElementById('dealer-register-result').innerHTML = res.ok ? res.html : msg(res.error, 'bad');
      }
      if (e.target.id === 'dealer-login-form') {
        e.preventDefault();
        const res = await dealerLogin(new FormData(e.target));
        if (!res.ok) return publicLanding(msg(res.error, 'bad'));
        location.hash = '#/dealer-dashboard';
        render();
      }
      if (e.target.id === 'admin-login-form') {
        e.preventDefault();
        const data = new FormData(e.target);
        const res = await adminLogin(data.get('username').trim().toLowerCase(), data.get('password').trim());
        if (!res.ok) return renderAdminLogin(msg(res.error, 'bad'));
        location.hash = '#/admin-dashboard';
        render();
      }
      if (e.target.id === 'dealer-forgot-password-form') {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = await requestPasswordReset(fd.get('email'), fd.get('phone'));
        document.getElementById('forgot-password-result').innerHTML = msg(res.ok ? 'تم إرسال الطلب إلى الإدارة.' : res.error, res.ok ? 'ok' : 'bad');
        return;
      }
      if (e.target.id === 'verify-form-public') {
        e.preventDefault();
        const result = await verifyRoll(new FormData(e.target));
        document.getElementById('public-verify-result').innerHTML = verificationHtml(result);
      }
      if (e.target.id === 'verify-form-standalone') {
        e.preventDefault();
        const prefilled = e.target.dataset.prefilled || '';
        const result = await verifyRoll(new FormData(e.target), prefilled);
        document.getElementById('standalone-verify-result').innerHTML = verificationHtml(result);
      }
      if (e.target.id === 'dealer-warranty-form') {
        e.preventDefault();
        const res = await saveWarranty(e.target);
        await dealerWarrantyPage(msg(res.ok ? res.info : res.error, res.ok ? 'ok' : 'bad'));
      }
      if (e.target.id === 'dealer-chat-form') {
        e.preventDefault();
        const res = await sendDealerChat(e.target);
        if (res.ok) return dealerChatPage();
        alert(res.error);
      }
      if (e.target.id === 'admin-chat-form') {
        e.preventDefault();
        const res = await sendAdminChat(e.target);
        if (res.ok) return adminChatPage();
        alert(res.error);
      }
      if (e.target.id === 'add-admin-form') {
        e.preventDefault();
        const res = await addAdmin(e.target);
        return adminSettingsPage(msg(res.ok ? 'تم إنشاء حساب الأدمن.' : res.error, res.ok ? 'ok' : 'bad'));
      }
      if (e.target.id === 'admin-rolls-form') {
        e.preventDefault();
        const res = await addRolls(e.target);
        return adminRollsPage(msg(res.ok ? 'تمت إضافة الرولات بنجاح.' : res.error, res.ok ? 'ok' : 'bad'));
      }
    });

    document.addEventListener('click', async (e) => {
      if (e.target.matches('[data-go-forgot]')) {
        document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
        document.getElementById('forgot-panel')?.classList.add('active');
        return;
      }
      if (e.target.matches('[data-back-login]')) {
        document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
        document.getElementById('dealer-login')?.classList.add('active');
        document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
        document.querySelector('[data-tab="dealer-login"]')?.classList.add('active');
        return;
      }
      if (e.target.closest('#seed-admin-btn')) {
        for (const [u,p] of Object.entries(ADMINS)) await ensureDefaultAdmin(u,p);
        return renderAdminLogin(msg('تم تجهيز حسابات الأدمن الافتراضية.', 'ok'));
      }
      if (e.target.classList.contains('dealer-activate-btn')) {
        const res = await activateDealer(e.target.dataset.id, true);
        return adminDealersPage(msg(res.ok ? 'تم تفعيل المركز.' : res.error, res.ok ? 'ok' : 'bad'));
      }
      if (e.target.classList.contains('dealer-deactivate-btn')) {
        const res = await activateDealer(e.target.dataset.id, false);
        return adminDealersPage(msg(res.ok ? 'تم تعطيل المركز.' : res.error, res.ok ? 'ok' : 'bad'));
      }
      if (e.target.classList.contains('reuse-approve-btn')) {
        const select = document.querySelector(`.reuse-approve-select[data-id="${e.target.dataset.id}"]`);
        const res = await approveReuse(e.target.dataset.id, select.value);
        return adminRequestsPage(msg(res.ok ? 'تمت الموافقة على إعادة استخدام الرول.' : res.error, res.ok ? 'ok' : 'bad'));
      }
      if (e.target.classList.contains('export-btn') || e.target.closest('.export-btn')) {
        const btn = e.target.closest('.export-btn');
        const report = await fetchReport(btn.dataset.kind);
        const html = buildReportHtml(report.title, report.headers, report.rows);
        exportCsv(`${btn.dataset.kind}.csv`, report.headers, report.rows);
        exportDoc(`${btn.dataset.kind}.doc`, html);
        openPrintWindow(html);
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target.matches('input[type="file"]')) {
        const file = e.target.files && e.target.files[0];
        const preview = e.target.parentElement.querySelector('.preview');
        if (!preview || !file) return;
        if (file.type.startsWith('image/')) {
          const fr = new FileReader();
          fr.onload = () => preview.innerHTML = `<img src="${fr.result}" alt="">`;
          fr.readAsDataURL(file);
        } else {
          preview.textContent = file.name;
        }
      }
    });

    window.addEventListener('hashchange', render);
  }

  async function start() {
    setBootOnce();
    bindGlobal();
    render();
  }

  return { start };
})();

window.addEventListener('DOMContentLoaded', App.start);
  function renderDealerForgotPassword(m="", ok=false){
    app.innerHTML = `<div class="shell">${topbar()}<div class="wrap"><div class="card card-pad" style="max-width:820px;margin:auto">
      <div class="top-actions">${backBtn("#/dealer-login")}</div>
      <h1 class="title" style="font-size:34px">${t("forgotPasswordTitle")}</h1>
      <p class="sub" style="margin-bottom:18px">${t("forgotPasswordSub")}</p>
      <form id="dealer-forgot-password-form">
        <div class="grid-2">
          <div><label>${t("email")}</label><input name="email" type="email" required></div>
          <div><label>${t("phone")}</label><input name="phone" required></div>
        </div>
        <div class="row" style="margin-top:14px"><button class="btn btn-primary">${t("requestPasswordReset")}</button>${backBtn("#/dealer-login")}</div>
        ${msg(m,ok)}
      </form>
    </div></div></div>${footerCredit()}`;
  }

  async function dealerForgotPassword(fd){
    const email = String(fd.get("email")||"").trim().toLowerCase();
    const phone = normPhone(fd.get("phone")||"");
    const dealerRes = await supabase.from("dealers").select("*").eq("email", email).maybeSingle();
    const dealer = dealerRes.data;
    if (!dealer) return renderDealerForgotPassword("المركز غير موجود.", false);
    if (normPhone(dealer.phone || "") !== phone) return renderDealerForgotPassword("رقم الهاتف غير مطابق.", false);
    const ins = await supabase.from("password_reset_requests").insert([{dealer_id:dealer.id, email:dealer.email, phone:dealer.phone, status:"pending"}]);
    if (ins.error) return renderDealerForgotPassword(ins.error.message, false);
    const admins = await supabase.from("admins").select("id");
    if (admins.data?.length) {
      await supabase.from("notifications").insert(admins.data.map(a => ({user_type:"admin", user_id:a.id, title:"طلب تغيير كلمة المرور", body:`المركز ${dealer.dealer_name} طلب تغيير كلمة المرور.`})));
    }
    renderDealerForgotPassword("تم إرسال طلب تغيير كلمة المرور للإدارة.", true);
  }


