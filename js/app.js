(() => {
  const KEYS = {
    products: 'ICANT_PRODUCTS',
    settings: 'ICANT_SETTINGS',
    cart: 'ICANT_CART',
    orders: 'ICANT_ORDERS',
    tickets: 'ICANT_TICKETS'
  };
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const get = (k, fallback) => {
    try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
  };
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  function seed() {
    if (!localStorage.getItem(KEYS.products)) set(KEYS.products, window.ICANT_SEED_PRODUCTS || []);
    if (!localStorage.getItem(KEYS.settings)) set(KEYS.settings, window.ICANT_DEFAULT_SETTINGS || {});
    if (!localStorage.getItem(KEYS.orders)) set(KEYS.orders, []);
    if (!localStorage.getItem(KEYS.tickets)) set(KEYS.tickets, []);
  }

  let products = [];
  let settings = {};
  let cart = [];
  let currentSearch = '';

  function loadState() {
    products = get(KEYS.products, []);
    settings = get(KEYS.settings, {});
    cart = get(KEYS.cart, []);
  }

  function saveCart() { set(KEYS.cart, cart); }
  function productById(id) { return products.find(p => p.id === id); }
  function cleanProducts(list) { return list.filter(p => p && Number(p.stock) > 0); }
  function filteredProducts(list) {
    if (!currentSearch) return cleanProducts(list);
    const q = currentSearch.toLowerCase().trim();
    return cleanProducts(list).filter(p => [p.name, p.category, p.description, String(p.price)].join(' ').toLowerCase().includes(q));
  }

  function render() {
    settings = get(KEYS.settings, settings);
    products = get(KEYS.products, products);
    $$('[data-tagline]').forEach(el => el.textContent = settings.tagline || 'Can’t? Make it happen.');
    $$('[data-link-instagram]').forEach(el => el.href = settings.instagram || '#');
    renderGrid('recentes', products.filter(p => p.recent).slice(0, 6));
    renderGrid('camisetas', products.filter(p => p.category === 'camisetas').slice(0, 6));
    renderGrid('calcas', products.filter(p => p.category === 'calcas').slice(0, 6));
    renderGrid('calcados', products.filter(p => p.category === 'calcados').slice(0, 6));
    renderGrid('acessorios', products.filter(p => p.category === 'acessorios').slice(0, 6));
    renderCart();
    renderOutfitOptions();
    setWhatsAppLinks();
    const linkOption = $('[data-card-link-option]');
    if (linkOption) linkOption.style.display = settings.mercadoPagoLink ? 'flex' : 'none';
  }

  function card(product) {
    const article = document.createElement('article');
    article.className = 'product-card';
    article.innerHTML = `
      <button class="product-media" data-open-product="${product.id}" aria-label="Abrir ${escapeHtml(product.name)}">
        <img src="${escapeAttr(product.image)}" alt="${escapeAttr(product.name)}" loading="lazy">
        <span class="product-add" data-add-product="${product.id}" aria-label="Adicionar ao carrinho">+</span>
      </button>
      <div class="product-info"><span title="${escapeAttr(product.name)}">${escapeHtml(product.name)}</span><small>${brl(product.price)}</small></div>
    `;
    return article;
  }

  function renderGrid(name, list) {
    const grid = $(`[data-grid="${name}"]`);
    if (!grid) return;
    grid.innerHTML = '';
    const items = filteredProducts(list);
    if (!items.length) {
      grid.innerHTML = `<p class="muted">Nenhum produto encontrado.</p>`;
      return;
    }
    items.forEach(p => grid.appendChild(card(p)));
  }

  function viewAll(category) {
    const section = $(`[data-section="${category}"]`) || $('[data-section="recentes"]');
    const grid = $(`[data-grid="${category}"]`);
    if (!grid) return;
    let list = category === 'recentes' ? products.filter(p => p.recent) : products.filter(p => p.category === category);
    grid.innerHTML = '';
    filteredProducts(list).forEach(p => grid.appendChild(card(p)));
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function addToCart(id, qty = 1, size = '') {
    const product = productById(id);
    if (!product) return;
    const key = `${id}:${size}`;
    const existing = cart.find(i => i.key === key);
    if (existing) existing.qty += qty;
    else cart.push({ key, productId: id, qty, size });
    saveCart();
    renderCart();
    openCart();
  }

  function renderCart() {
    const count = cart.reduce((sum, item) => sum + Number(item.qty || 0), 0);
    $$('[data-cart-count]').forEach(el => el.textContent = count);
    const wrap = $('[data-cart-items]');
    const subtotalEl = $('[data-cart-subtotal]');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (!cart.length) {
      wrap.innerHTML = '<p class="muted">Seu carrinho está vazio.</p>';
    } else {
      cart.forEach(item => {
        const p = productById(item.productId);
        if (!p) return;
        const row = document.createElement('div');
        row.className = 'cart-item';
        row.innerHTML = `
          <img src="${escapeAttr(p.image)}" alt="${escapeAttr(p.name)}">
          <div>
            <h3>${escapeHtml(p.name)}</h3>
            <p>${brl(p.price)} ${item.size ? '· Tam. ' + escapeHtml(item.size) : ''}</p>
            <div class="qty-row"><button data-qty-minus="${item.key}">−</button><span>${item.qty}</span><button data-qty-plus="${item.key}">+</button></div>
          </div>
          <button class="remove-item" data-remove-item="${item.key}">Excluir</button>
        `;
        wrap.appendChild(row);
      });
    }
    if (subtotalEl) subtotalEl.textContent = brl(cartTotal());
    const checkoutTotal = $('[data-checkout-total]');
    if (checkoutTotal) checkoutTotal.textContent = brl(cartTotal() + Number(settings.shippingFee || 0));
  }

  function cartTotal() {
    return cart.reduce((sum, item) => {
      const p = productById(item.productId);
      return sum + (p ? Number(p.price) * Number(item.qty || 1) : 0);
    }, 0);
  }

  function openCart() { $('[data-cart-drawer]')?.classList.add('open'); $('[data-overlay]')?.classList.add('open'); }
  function closeCart() { $('[data-cart-drawer]')?.classList.remove('open'); $('[data-overlay]')?.classList.remove('open'); }

  function openProduct(id) {
    const p = productById(id);
    const dialog = $('[data-product-dialog]');
    const body = $('[data-product-dialog-body]');
    if (!p || !dialog || !body) return;
    const sizes = ['PP', 'P', 'M', 'G', 'GG', 'XG'];
    const isWear = ['camisetas','calcas'].includes(p.category);
    body.innerHTML = `
      <div class="dialog-media"><img src="${escapeAttr(p.image)}" alt="${escapeAttr(p.name)}"></div>
      <div class="dialog-info">
        <div><span class="eyebrow">${escapeHtml(p.category)}</span><h2>${escapeHtml(p.name)}</h2></div>
        <strong class="price-big">${brl(p.price)}</strong>
        <p>${escapeHtml(p.description || 'Produto ICANT.')}</p>
        ${isWear ? `<div><p class="muted">Escolha o tamanho:</p><div class="size-row">${sizes.map((s,i)=>`<label><input type="radio" name="size" value="${s}" ${i===2?'checked':''}><span>${s}</span></label>`).join('')}</div></div>` : ''}
        <button class="primary-button full" data-modal-add="${p.id}">ADICIONAR AO CARRINHO</button>
      </div>
    `;
    dialog.showModal();
  }

  function renderOutfitOptions() {
    $$('[data-outfit-select]').forEach(sel => {
      const cat = sel.dataset.outfitSelect;
      const options = products.filter(p => p.category === cat && Number(p.stock) > 0);
      sel.innerHTML = options.map(p => `<option value="${p.id}">${escapeHtml(p.name)} — ${brl(p.price)}</option>`).join('');
    });
    updateOutfitCanvas();
  }

  function updateOutfitCanvas() {
    const canvas = $('[data-outfit-canvas]');
    if (!canvas) return;
    canvas.innerHTML = '';
    $$('[data-outfit-select]').forEach(sel => {
      const p = productById(sel.value);
      if (!p) return;
      const div = document.createElement('div');
      div.className = 'outfit-item';
      div.innerHTML = `<img src="${escapeAttr(p.image)}" alt="${escapeAttr(p.name)}">`;
      canvas.appendChild(div);
    });
  }

  function addOutfit() {
    $$('[data-outfit-select]').forEach(sel => { if (sel.value) addToCart(sel.value, 1, ''); });
  }

  function setWhatsAppLinks(orderText = '') {
    const phone = onlyNumbers(settings.whatsapp || '');
    const url = phone ? `https://wa.me/${phone}${orderText ? `?text=${encodeURIComponent(orderText)}` : ''}` : '';
    $$('[data-whatsapp-support]').forEach(a => {
      if (url) { a.href = url; a.hidden = false; }
      else a.hidden = true;
    });
  }

  function submitCheckout(form) {
    if (!cart.length) { alert('Carrinho vazio.'); return; }
    const data = Object.fromEntries(new FormData(form).entries());
    const orderItems = cart.map(item => ({ ...item, product: productById(item.productId) })).filter(i => i.product);
    const total = cartTotal() + Number(settings.shippingFee || 0);
    const order = {
      id: uid('ICANT'),
      createdAt: new Date().toISOString(),
      customer: { name: data.name, phone: data.phone, email: data.email, cep: data.cep, address: data.address },
      note: data.note || '',
      items: orderItems.map(i => ({ productId: i.productId, name: i.product.name, price: i.product.price, qty: i.qty, size: i.size, image: i.product.image })),
      total,
      payment: data.payment || 'pix',
      status: 'Novo pedido'
    };
    const orders = get(KEYS.orders, []);
    orders.unshift(order);
    set(KEYS.orders, orders);

    const message = orderMessage(order);
    const result = $('[data-pix-result]');
    const box = $('[data-pix-box]');
    const orderMsg = $('[data-order-message]');
    const wa = $('[data-whatsapp-order]');
    if (orderMsg) orderMsg.textContent = `Pedido ${order.id} registrado. Total: ${brl(total)}.`;
    const phone = onlyNumbers(settings.whatsapp || '');
    if (wa && phone) { wa.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`; wa.hidden = false; }

    if (order.payment === 'link' && settings.mercadoPagoLink) {
      window.open(settings.mercadoPagoLink, '_blank');
      if (box) box.hidden = true;
    } else {
      const pixKey = String(settings.pixKey || '').trim();
      if (pixKey && pixKey !== 'SUA_CHAVE_PIX_AQUI') {
        const payload = makePixPayload({ key: pixKey, name: settings.pixName || 'ICANT', city: settings.pixCity || 'BELO HORIZONTE', amount: total, txid: order.id.slice(0, 25), description: 'ICANT' });
        const code = $('[data-pix-code]');
        const qr = $('[data-pix-qr]');
        if (code) code.value = payload;
        if (qr) qr.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(payload)}`;
        if (box) box.hidden = false;
      } else {
        if (box) box.hidden = true;
        if (orderMsg) orderMsg.textContent += ' Configure sua chave PIX no painel admin para gerar o PIX automaticamente.';
      }
    }

    form.hidden = true;
    if (result) result.hidden = false;
    cart = [];
    saveCart();
    renderCart();
  }

  function orderMessage(order) {
    const lines = [
      `Novo pedido ICANT: ${order.id}`,
      `Cliente: ${order.customer.name}`,
      `Telefone: ${order.customer.phone}`,
      `E-mail: ${order.customer.email}`,
      `Endereço: ${order.customer.address}`,
      '',
      'Itens:'
    ];
    order.items.forEach(i => lines.push(`- ${i.qty}x ${i.name}${i.size ? ` Tam. ${i.size}` : ''} — ${brl(i.price * i.qty)}`));
    lines.push('', `Total: ${brl(order.total)}`, order.note ? `Obs: ${order.note}` : '');
    return lines.join('\n');
  }

  function submitSupport(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    const ticket = { id: uid('ATD'), createdAt: new Date().toISOString(), status: 'Aberto', replies: [], ...data };
    const tickets = get(KEYS.tickets, []);
    tickets.unshift(ticket);
    set(KEYS.tickets, tickets);
    form.reset();
    const ok = $('[data-support-success]');
    if (ok) { ok.hidden = false; setTimeout(() => ok.hidden = true, 4000); }
  }

  function makePixPayload({ key, name, city, amount, txid, description }) {
    const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;
    const safeName = sanitizePix(name).slice(0, 25) || 'ICANT';
    const safeCity = sanitizePix(city).slice(0, 15) || 'BELO HORIZONTE';
    const safeTxid = sanitizePix(txid).replace(/[^A-Z0-9]/g, '').slice(0, 25) || 'ICANT';
    const merchant = tlv('00', 'br.gov.bcb.pix') + tlv('01', String(key).trim()) + (description ? tlv('02', sanitizePix(description).slice(0, 30)) : '');
    const additional = tlv('05', safeTxid);
    let payload = '';
    payload += tlv('00', '01');
    payload += tlv('26', merchant);
    payload += tlv('52', '0000');
    payload += tlv('53', '986');
    payload += tlv('54', Number(amount).toFixed(2));
    payload += tlv('58', 'BR');
    payload += tlv('59', safeName);
    payload += tlv('60', safeCity);
    payload += tlv('62', additional);
    payload += '6304';
    return payload + crc16(payload);
  }

  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  function sanitizePix(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 $%*+\-\.\/]/g, ' ').trim(); }
  function onlyNumbers(v) { return String(v || '').replace(/\D/g, ''); }
  function escapeHtml(v) { return String(v ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c])); }
  function escapeAttr(v) { return escapeHtml(v).replace(/'/g, '&#039;'); }

  function bind() {
    document.addEventListener('click', (e) => {
      const add = e.target.closest('[data-add-product]');
      if (add) { e.preventDefault(); e.stopPropagation(); addToCart(add.dataset.addProduct); }
      const open = e.target.closest('[data-open-product]');
      if (open) openProduct(open.dataset.openProduct);
      const modalAdd = e.target.closest('[data-modal-add]');
      if (modalAdd) {
        const size = $('input[name="size"]:checked', $('[data-product-dialog]'))?.value || '';
        addToCart(modalAdd.dataset.modalAdd, 1, size);
        $('[data-product-dialog]')?.close();
      }
      const view = e.target.closest('[data-view-all]');
      if (view) viewAll(view.dataset.viewAll);
      if (e.target.closest('[data-cart-open]')) openCart();
      if (e.target.closest('[data-cart-close]') || e.target.closest('[data-overlay]')) closeCart();
      if (e.target.closest('[data-cart-clear]')) { cart = []; saveCart(); renderCart(); }
      const minus = e.target.closest('[data-qty-minus]');
      if (minus) { const item = cart.find(i => i.key === minus.dataset.qtyMinus); if (item) item.qty = Math.max(1, item.qty - 1); saveCart(); renderCart(); }
      const plus = e.target.closest('[data-qty-plus]');
      if (plus) { const item = cart.find(i => i.key === plus.dataset.qtyPlus); if (item) item.qty += 1; saveCart(); renderCart(); }
      const remove = e.target.closest('[data-remove-item]');
      if (remove) { cart = cart.filter(i => i.key !== remove.dataset.removeItem); saveCart(); renderCart(); }
      if (e.target.closest('[data-dialog-close]')) $('[data-product-dialog]')?.close();
      if (e.target.closest('[data-menu-toggle]')) $('[data-mobile-menu]')?.classList.toggle('open');
      if (e.target.closest('[data-menu-link]')) $('[data-mobile-menu]')?.classList.remove('open');
      if (e.target.closest('[data-support-open]')) $('[data-support-dialog]')?.showModal();
      if (e.target.closest('[data-support-close]')) $('[data-support-dialog]')?.close();
      if (e.target.closest('[data-checkout-open]')) {
        if (!cart.length) { alert('Adicione um produto primeiro.'); return; }
        closeCart();
        const d = $('[data-checkout-dialog]');
        $('[data-checkout-form]').hidden = false;
        $('[data-pix-result]').hidden = true;
        d?.showModal();
        renderCart();
      }
      if (e.target.closest('[data-checkout-close]')) $('[data-checkout-dialog]')?.close();
      if (e.target.closest('[data-finish-order]')) $('[data-checkout-dialog]')?.close();
      if (e.target.closest('[data-copy-pix]')) { navigator.clipboard?.writeText($('[data-pix-code]')?.value || ''); alert('Código PIX copiado.'); }
      if (e.target.closest('[data-search-clear]')) { currentSearch=''; $('[data-search-input]').value=''; render(); }
      if (e.target.closest('.search-open')) { const box=$('[data-search-box]'); box.hidden=!box.hidden; if(!box.hidden) $('[data-search-input]').focus(); }
      if (e.target.closest('[data-add-outfit]')) addOutfit();
    });
    $$('[data-outfit-select]').forEach(sel => sel.addEventListener('change', updateOutfitCanvas));
    $('[data-search-input]')?.addEventListener('input', e => { currentSearch = e.target.value; render(); });
    $('[data-checkout-form]')?.addEventListener('submit', e => { e.preventDefault(); submitCheckout(e.currentTarget); });
    $('[data-support-form]')?.addEventListener('submit', e => { e.preventDefault(); submitSupport(e.currentTarget); });
  }

  seed();
  loadState();
  bind();
  render();
})();
