(() => {
  const KEYS = {
    products: 'ICANT_PRODUCTS',
    settings: 'ICANT_SETTINGS',
    orders: 'ICANT_ORDERS',
    tickets: 'ICANT_TICKETS',
    session: 'ICANT_ADMIN_SESSION'
  };
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const uid = () => `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const get = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  function seed() {
    if (!localStorage.getItem(KEYS.products)) set(KEYS.products, window.ICANT_SEED_PRODUCTS || []);
    if (!localStorage.getItem(KEYS.settings)) set(KEYS.settings, window.ICANT_DEFAULT_SETTINGS || {});
    if (!localStorage.getItem(KEYS.orders)) set(KEYS.orders, []);
    if (!localStorage.getItem(KEYS.tickets)) set(KEYS.tickets, []);
  }

  let products = [];
  let settings = {};
  let orders = [];
  let tickets = [];
  let productSearch = '';
  let uploadedImage = '';

  function load() {
    products = get(KEYS.products, []);
    settings = get(KEYS.settings, window.ICANT_DEFAULT_SETTINGS || {});
    orders = get(KEYS.orders, []);
    tickets = get(KEYS.tickets, []);
  }
  function saveProducts() { set(KEYS.products, products); }
  function saveSettings() { set(KEYS.settings, settings); }
  function saveOrders() { set(KEYS.orders, orders); }
  function saveTickets() { set(KEYS.tickets, tickets); }
  function isLogged() { return sessionStorage.getItem(KEYS.session) === 'ok'; }

  function showApp() {
    $('[data-admin-login]').hidden = true;
    $('[data-admin-app]').hidden = false;
    renderAll();
  }
  function showLogin() {
    $('[data-admin-login]').hidden = false;
    $('[data-admin-app]').hidden = true;
  }

  function renderAll() {
    load();
    renderStats();
    renderProducts();
    renderOrders();
    renderTickets();
    renderSettingsForm();
  }
  function renderStats() {
    $('[data-stat-products]').textContent = products.length;
    $('[data-stat-orders]').textContent = orders.length;
    $('[data-stat-tickets]').textContent = tickets.length;
    $('[data-stat-revenue]').textContent = brl(orders.reduce((s, o) => s + Number(o.total || 0), 0));
  }

  function renderProducts() {
    const wrap = $('[data-admin-products]');
    if (!wrap) return;
    const q = productSearch.toLowerCase().trim();
    const list = products.filter(p => !q || [p.name, p.category, p.description].join(' ').toLowerCase().includes(q));
    wrap.innerHTML = '';
    if (!list.length) { wrap.innerHTML = '<p class="muted">Nenhum produto encontrado.</p>'; return; }
    list.forEach(p => {
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.innerHTML = `
        <img src="${escapeAttr(p.image)}" alt="${escapeAttr(p.name)}">
        <div><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.category)} · ${brl(p.price)} · estoque: ${Number(p.stock || 0)}${p.recent ? ' · recente' : ''}</p></div>
        <div class="row-actions"><button class="mini-button" data-edit-product="${p.id}">Editar</button><button class="mini-button danger" data-delete-product="${p.id}">Excluir</button></div>
      `;
      wrap.appendChild(row);
    });
  }

  function renderOrders() {
    const wrap = $('[data-admin-orders]');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (!orders.length) { wrap.innerHTML = '<p class="muted">Nenhum pedido ainda.</p>'; return; }
    orders.forEach(o => {
      const row = document.createElement('div');
      row.className = 'order-row';
      row.innerHTML = `
        <header><div><h3>${escapeHtml(o.id)}</h3><p>${new Date(o.createdAt).toLocaleString('pt-BR')} · ${escapeHtml(o.customer?.name || '')}</p></div><span class="pill">${escapeHtml(o.status || 'Novo')}</span></header>
        <p>${escapeHtml(o.customer?.phone || '')} · ${escapeHtml(o.customer?.email || '')}</p>
        <p>${escapeHtml(o.customer?.address || '')}</p>
        <div>${(o.items || []).map(i => `<p>${Number(i.qty)}x ${escapeHtml(i.name)} ${i.size ? '· Tam. ' + escapeHtml(i.size) : ''} — ${brl(Number(i.price) * Number(i.qty))}</p>`).join('')}</div>
        <strong>Total: ${brl(o.total)}</strong>
        ${o.note ? `<p>Obs: ${escapeHtml(o.note)}</p>` : ''}
        <div class="row-actions">
          <button class="mini-button" data-order-status="${o.id}" data-status="Pago">Marcar pago</button>
          <button class="mini-button" data-order-status="${o.id}" data-status="Enviado">Marcar enviado</button>
          <button class="mini-button" data-order-status="${o.id}" data-status="Concluído">Concluir</button>
          <button class="mini-button danger" data-delete-order="${o.id}">Excluir</button>
        </div>
      `;
      wrap.appendChild(row);
    });
  }

  function renderTickets() {
    const wrap = $('[data-admin-tickets]');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (!tickets.length) { wrap.innerHTML = '<p class="muted">Nenhum atendimento ainda.</p>'; return; }
    tickets.forEach(t => {
      const row = document.createElement('div');
      row.className = 'ticket-row';
      row.innerHTML = `
        <header><div><h3>${escapeHtml(t.subject)}</h3><p>${escapeHtml(t.name)} · ${escapeHtml(t.contact)} · ${new Date(t.createdAt).toLocaleString('pt-BR')}</p></div><span class="pill">${escapeHtml(t.status || 'Aberto')}</span></header>
        <p>${escapeHtml(t.message)}</p>
        <div>${(t.replies || []).map(r => `<p><strong>Resposta:</strong> ${escapeHtml(r.message)} <small>${new Date(r.createdAt).toLocaleString('pt-BR')}</small></p>`).join('')}</div>
        <div class="inline-reply"><textarea data-reply-text="${t.id}" placeholder="Escreva a resposta para registrar aqui..."></textarea><div class="row-actions"><button class="mini-button" data-reply-ticket="${t.id}">Salvar resposta</button><button class="mini-button" data-ticket-status="${t.id}" data-status="Resolvido">Resolver</button><button class="mini-button danger" data-delete-ticket="${t.id}">Excluir</button></div></div>
      `;
      wrap.appendChild(row);
    });
  }

  function renderSettingsForm() {
    const form = $('[data-settings-form]');
    if (!form) return;
    Object.entries(settings).forEach(([key, value]) => {
      const input = form.elements[key];
      if (input) input.value = value ?? '';
    });
  }

  function setTab(name) {
    $$('[data-admin-tab]').forEach(b => b.classList.toggle('active', b.dataset.adminTab === name));
    $$('[data-panel]').forEach(p => p.classList.toggle('active', p.dataset.panel === name));
    $('[data-admin-title]').textContent = name === 'products' ? 'Produtos' : name === 'orders' ? 'Pedidos' : name === 'support' ? 'Atendimento' : name === 'settings' ? 'Configurações' : 'Dashboard';
  }

  function editProduct(id) {
    const p = products.find(x => x.id === id);
    const form = $('[data-product-form]');
    if (!p || !form) return;
    form.elements.id.value = p.id;
    form.elements.name.value = p.name || '';
    form.elements.price.value = p.price || 0;
    form.elements.category.value = p.category || 'camisetas';
    form.elements.stock.value = p.stock || 0;
    form.elements.description.value = p.description || '';
    form.elements.image.value = p.image || '';
    form.elements.recent.checked = !!p.recent;
    form.elements.featured.checked = !!p.featured;
    uploadedImage = '';
    $('[data-product-form-title]').textContent = 'Editar produto';
    updatePreview(p.image);
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetProductForm() {
    const form = $('[data-product-form]');
    form.reset();
    form.elements.id.value = '';
    uploadedImage = '';
    $('[data-product-form-title]').textContent = 'Novo produto';
    updatePreview('');
  }

  function saveProduct(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    const id = data.id || uid();
    const image = uploadedImage || data.image || 'assets/products/icant-logo-tee.svg';
    const product = {
      id,
      name: (data.name || '').trim().toUpperCase(),
      price: Number(data.price || 0),
      category: data.category,
      stock: Number(data.stock || 0),
      description: data.description || '',
      image,
      recent: !!form.elements.recent.checked,
      featured: !!form.elements.featured.checked
    };
    const idx = products.findIndex(p => p.id === id);
    if (idx >= 0) products[idx] = product;
    else products.unshift(product);
    saveProducts();
    resetProductForm();
    renderAll();
  }

  function updatePreview(src) {
    const prev = $('[data-image-preview]');
    if (!prev) return;
    prev.innerHTML = src ? `<img src="${escapeAttr(src)}" alt="Prévia">` : '<span>Prévia da imagem</span>';
  }

  function saveSettingsFromForm(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    settings = { ...settings, ...data, shippingFee: Number(data.shippingFee || 0) };
    saveSettings();
    alert('Configurações salvas.');
    renderAll();
  }

  function bind() {
    $('[data-login-form]')?.addEventListener('submit', e => {
      e.preventDefault();
      load();
      const password = new FormData(e.currentTarget).get('password');
      if (password === (settings.adminPassword || '87759129Br**')) {
        sessionStorage.setItem(KEYS.session, 'ok');
        showApp();
      } else alert('Senha incorreta.');
    });

    document.addEventListener('click', e => {
      const tab = e.target.closest('[data-admin-tab]');
      if (tab?.dataset.adminTab) setTab(tab.dataset.adminTab);
      if (e.target.closest('[data-logout]')) { sessionStorage.removeItem(KEYS.session); showLogin(); }
      if (e.target.closest('[data-save-all]')) { saveProducts(); saveSettings(); saveOrders(); saveTickets(); alert('Tudo salvo.'); }
      const edit = e.target.closest('[data-edit-product]');
      if (edit) editProduct(edit.dataset.editProduct);
      const del = e.target.closest('[data-delete-product]');
      if (del && confirm('Excluir este produto?')) { products = products.filter(p => p.id !== del.dataset.deleteProduct); saveProducts(); renderAll(); }
      if (e.target.closest('[data-product-reset]')) resetProductForm();
      const orderStatus = e.target.closest('[data-order-status]');
      if (orderStatus) { const o = orders.find(x => x.id === orderStatus.dataset.orderStatus); if (o) o.status = orderStatus.dataset.status; saveOrders(); renderAll(); }
      const delOrder = e.target.closest('[data-delete-order]');
      if (delOrder && confirm('Excluir este pedido?')) { orders = orders.filter(o => o.id !== delOrder.dataset.deleteOrder); saveOrders(); renderAll(); }
      const reply = e.target.closest('[data-reply-ticket]');
      if (reply) {
        const t = tickets.find(x => x.id === reply.dataset.replyTicket);
        const text = $(`[data-reply-text="${reply.dataset.replyTicket}"]`)?.value.trim();
        if (t && text) { t.replies = t.replies || []; t.replies.push({ message: text, createdAt: new Date().toISOString() }); t.status = 'Respondido'; saveTickets(); renderAll(); }
      }
      const ticketStatus = e.target.closest('[data-ticket-status]');
      if (ticketStatus) { const t = tickets.find(x => x.id === ticketStatus.dataset.ticketStatus); if (t) t.status = ticketStatus.dataset.status; saveTickets(); renderAll(); }
      const delTicket = e.target.closest('[data-delete-ticket]');
      if (delTicket && confirm('Excluir este atendimento?')) { tickets = tickets.filter(t => t.id !== delTicket.dataset.deleteTicket); saveTickets(); renderAll(); }
      if (e.target.closest('[data-reset-demo]') && confirm('Recriar produtos fake? Isso substitui todos os produtos atuais.')) { products = window.ICANT_SEED_PRODUCTS || []; saveProducts(); renderAll(); }
    });

    $('[data-product-form]')?.addEventListener('submit', e => { e.preventDefault(); saveProduct(e.currentTarget); });
    $('[data-settings-form]')?.addEventListener('submit', e => { e.preventDefault(); saveSettingsFromForm(e.currentTarget); });
    $('[data-admin-product-search]')?.addEventListener('input', e => { productSearch = e.target.value; renderProducts(); });
    $('[data-product-form]')?.elements.image?.addEventListener('input', e => updatePreview(e.target.value));
    $('[data-product-form]')?.elements.imageFile?.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { alert('Envie um arquivo de imagem.'); return; }
      if (file.size > 950000) alert('Imagem grande pode não caber no localStorage. Para produção, use URL/Firebase Storage.');
      const reader = new FileReader();
      reader.onload = () => { uploadedImage = reader.result; updatePreview(uploadedImage); };
      reader.readAsDataURL(file);
    });
  }

  function escapeHtml(v) { return String(v ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c])); }
  function escapeAttr(v) { return escapeHtml(v).replace(/'/g, '&#039;'); }

  seed();
  load();
  bind();
  if (isLogged()) showApp(); else showLogin();
})();
