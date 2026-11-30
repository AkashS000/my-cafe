async function quickToggleGst() {
  const nextState = !(appState.settings.gstEnabled !== false);
  appState.settings.gstEnabled = nextState;
  await fbPatch('cafe_pos/settings', { gstEnabled: nextState });
  const chk = document.getElementById('set-gst-enabled');
  if (chk) chk.checked = nextState;
  renderAdminAll();
  showNotification(nextState ? 'GST Enabled ✓' : 'GST Turned OFF', nextState ? `Charging ${appState.settings.gstRate ?? 5}% GST.` : '0% GST active.', 'success');
}

async function quickToggleCustomerMenu() {
  const nextState = !(appState.settings.customerMenuEnabled !== false);
  appState.settings.customerMenuEnabled = nextState;
  await fbPatch('cafe_pos/settings', { customerMenuEnabled: nextState });
  renderAdminAll();
  showNotification(nextState ? 'Customer Menu ONLINE ✓' : 'Customer Menu PAUSED', nextState ? 'Customers can order now.' : 'Ordering paused.', nextState ? 'success' : 'error');
}

async function saveMenuPauseMessage() {
  const msg = document.getElementById('set-menu-paused-msg').value.trim() || 'Our kitchen is taking a short break.';
  appState.settings.menuPausedMessage = msg;
  await fbPatch('cafe_pos/settings', { menuPausedMessage: msg });
  showNotification('Pause Message Saved ✓', 'Updated customer notice.', 'success');
}

async function toggleSingleDishAvailability(dishId) {
  const dish = appState.menu[dishId];
  if (!dish) return;
  const nextAvail = !(dish.available !== false);
  dish.available = nextAvail;
  await fbPatch(`cafe_pos/menu/${dishId}`, { available: nextAvail });
  renderAdminMenuManager();
}

function openQuickUpiModal() {
  document.getElementById('quick-upi-input').value = appState.settings.upiId || '';
  document.getElementById('quick-upi-payee').value = appState.settings.upiPayeeName || appState.settings.cafeName || '';
  renderSavedUpiPresets();
  document.getElementById('admin-quick-upi-modal').classList.remove('hidden');
}
function closeQuickUpiModal() { document.getElementById('admin-quick-upi-modal').classList.add('hidden'); }

function renderSavedUpiPresets() {
  const box = document.getElementById('saved-upi-presets-box');
  if (!box) return;
  const list = Array.isArray(appState.settings.savedUpis) ? appState.settings.savedUpis : [appState.settings.upiId].filter(Boolean);
  box.innerHTML = list.length === 0 ? '' : `
    <span class="block text-[10px] font-bold uppercase text-espresso-600">Saved UPI Presets</span>
    <div class="flex flex-wrap gap-1.5">
      ${list.map(u => `<button type="button" onclick="document.getElementById('quick-upi-input').value='${u}'" class="text-xs font-mono font-bold px-2.5 py-1 rounded-lg border ${u === appState.settings.upiId ? 'bg-olive-100 border-olive-600 text-olive-600' : 'bg-white border-cream-300'}">${u}</button>`).join('')}
    </div>`;
}

async function saveQuickUpiChange(addToPresets = false) {
  const newUpi = document.getElementById('quick-upi-input').value.trim();
  const newPayee = document.getElementById('quick-upi-payee').value.trim() || appState.settings.cafeName;
  if (!newUpi || !newUpi.includes('@')) {
    showNotification('Invalid UPI ID', 'Enter valid UPI ID like name@upi', 'error');
    return;
  }
  let presets = Array.isArray(appState.settings.savedUpis) ? [...appState.settings.savedUpis] : [];
  if (addToPresets && !presets.includes(newUpi)) presets.push(newUpi);

  appState.settings.upiId = newUpi;
  appState.settings.upiPayeeName = newPayee;
  appState.settings.savedUpis = presets;
  await fbPatch('cafe_pos/settings', { upiId: newUpi, upiPayeeName: newPayee, savedUpis: presets });

  closeQuickUpiModal();
  renderAdminAll();
  showNotification('UPI ID Updated ✓', `Active UPI: ${newUpi}`, 'success');
}

function handleAdminLogin() {
  if (document.getElementById('input-admin-pin').value.trim() === String(appState.settings.adminPin)) {
    sessionStorage.setItem('cafe_admin_unlocked', '1');
    showAdminWorkspace();
  } else showNotification('Invalid PIN', 'Try again.', 'error');
}

function showAdminWorkspace() {
  document.getElementById('admin-pin-gate').classList.add('hidden');
  document.getElementById('admin-workspace').classList.remove('hidden');

  document.getElementById('set-cafe-name').value = appState.settings.cafeName || '';
  document.getElementById('set-upi-id').value = appState.settings.upiId || '';
  document.getElementById('set-upi-payee').value = appState.settings.upiPayeeName || appState.settings.cafeName || '';
  document.getElementById('set-admin-pin').value = appState.settings.adminPin || '';
  document.getElementById('set-gst-enabled').checked = appState.settings.gstEnabled !== false;
  document.getElementById('set-gst-rate').value = appState.settings.gstRate ?? 5;
  document.getElementById('set-gstin').value = appState.settings.gstin || '';
  document.getElementById('set-cafe-address').value = appState.settings.cafeAddress || '';
  document.getElementById('set-invoice-footer').value = appState.settings.invoiceFooter || '';
  document.getElementById('set-menu-paused-msg').value = appState.settings.menuPausedMessage || '';
  document.getElementById('set-device-api-key').value = appState.settings.deviceSyncKey || '';
  document.getElementById('set-wa-auto-enabled').checked = appState.settings.waAutoEnabled !== false;
  document.getElementById('set-wa-template').value = appState.settings.waTemplate || DEFAULT_WA_TEMPLATE;
  document.getElementById('qr-custom-tagline').value = appState.settings.qrTagline || 'Scan to View Menu & Order';
  document.getElementById('qr-custom-color').value = appState.settings.qrColor || '#140B06';

  const u = new URL(window.location.href); u.search = '';
  document.getElementById('qr-site-url').value = u.toString();
  renderAdminAll();
}

function copyDeviceApiKey() {
  navigator.clipboard?.writeText(document.getElementById('set-device-api-key').value);
  showNotification('Copied', 'Device Sync API Key copied.', 'success');
}

async function regenerateDeviceApiKey() {
  const k = generateNewSyncApiKey();
  await fbPatch('cafe_pos/settings', { deviceSyncKey: k });
  appState.settings.deviceSyncKey = k;
  document.getElementById('set-device-api-key').value = k;
  showNotification('Key Regenerated', k, 'bell');
}

function openAdminTab(tab) {
  ['orders', 'menu', 'customers', 'qr', 'feedback', 'whatsapp', 'settings'].forEach(t => {
    document.getElementById(`view-admin-${t}`).classList.toggle('hidden', t !== tab);
    document.getElementById(`nav-tab-${t}`).className = t === tab
      ? 'px-3.5 py-2 rounded-xl text-xs font-bold bg-terracotta-500 text-white'
      : 'px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 text-cream-100';
  });
  if (tab === 'menu') renderAdminMenuManager();
  if (tab === 'qr') renderQrStudio();
  if (tab === 'whatsapp') renderWebsiteWhatsAppLinker();
  if (tab === 'feedback') renderAdminFeedbackBoard();
  if (tab === 'customers') renderAdminCustomerDirectory();
}

function renderAdminAll() {
  const billsArr = Object.values(appState.bills);
  const txnsArr = Object.values(appState.receivedPayments || {});
  const waArr = Object.values(appState.whatsappQueue || {});
  const fbArr = Object.values(appState.feedbacks || {});

  document.getElementById('nav-badge-orders').textContent = billsArr.filter(b => b.status !== 'Paid/Completed').length;
  document.getElementById('nav-badge-feedback').textContent = fbArr.length;
  document.getElementById('kpi-total-sales').textContent = `₹${billsArr.reduce((s, b) => s + Number(b.total || 0), 0)}`;

  const isMenuOn = appState.settings.customerMenuEnabled !== false;
  document.getElementById('kpi-menu-status-label').textContent = isMenuOn ? '● ONLINE (Open)' : '⏸ OFF (Paused)';
  document.getElementById('btn-quick-toggle-menu').textContent = isMenuOn ? 'Turn OFF' : 'Turn ON';

  const isGstOn = appState.settings.gstEnabled !== false;
  document.getElementById('kpi-gst-rate').textContent = isGstOn ? `● ON (${appState.settings.gstRate ?? 5}%)` : '○ OFF (0%)';
  document.getElementById('btn-quick-toggle-gst').textContent = isGstOn ? 'Turn OFF' : 'Turn ON';

  document.getElementById('kpi-active-upi').textContent = appState.settings.upiId || APP_CONFIG.defaultUpiId;

  const bridge = appState.whatsappBridgeStatus;
  const isOnline = bridge && bridge.online && (Date.now() - bridge.lastSeen < 25000);
  const hasQr = bridge && bridge.qrCode && !isOnline;
  document.getElementById('kpi-wa-bridge-status').innerHTML = isOnline
    ? `<span class="text-olive-600">● Linked</span>`
    : (hasQr ? `<span class="text-terracotta-600 underline">Scan QR ↗</span>` : `<span class="text-amber-700">○ Offline</span>`);

  const tables = Object.values(appState.tables).sort((a, b) => a.number - b.number);
  document.getElementById('admin-tables-control-grid').innerHTML = tables.map(t => `
    <button type="button" onclick="toggleTableSessionState('${t.token}')" class="p-2.5 rounded-xl border text-left ${t.sessionOpen ? 'bg-olive-100 border-olive-600' : 'bg-cream-50 border-cream-300'}">
      <div class="font-bold text-xs truncate">${t.label}</div>
      <div class="text-[10px] font-bold ${t.sessionOpen ? 'text-olive-600' : 'text-red-600'}">${t.sessionOpen ? 'OPEN' : 'LOCKED'}</div>
    </button>
  `).join('');

  renderAdminOrdersBoard();
  renderAdminCustomerDirectory();
  renderAdminFeedbackBoard();
  renderWhatsAppQueueViews(waArr);
  renderDevicePaymentsViews(txnsArr);
  renderWebsiteWhatsAppLinker();
}

function renderAdminOrdersBoard() {
  const filter = document.getElementById('filter-orders-status').value;
  let bills = Object.values(appState.bills);
  if (filter === 'active') bills = bills.filter(b => b.status !== 'Paid/Completed');
  else if (filter === 'Paid/Completed') bills = bills.filter(b => b.status === 'Paid/Completed');

  document.getElementById('admin-orders-cards').innerHTML = bills.length === 0
    ? `<div class="col-span-full admin-card rounded-2xl p-6 text-center text-xs">No bills in this view.</div>`
    : bills.map(b => `
      <div class="admin-card rounded-2xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex justify-between items-center">
            <span class="font-display font-extrabold text-xs px-2.5 py-1 rounded-lg espresso-hero text-white">${b.tableLabel}</span>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="openAdminEditBillModal('${b.id}')" class="text-[10px] font-bold bg-cream-100 px-2 py-0.5 rounded-lg">✎ Edit</button>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${b.status === 'Paid/Completed' ? 'bg-olive-100 text-olive-600' : 'bg-amber-100 text-amber-900'}">${b.status}</span>
            </div>
          </div>
          <div class="text-xs font-bold mt-2">${b.customerName} ${b.customerWhatsapp ? `• 📱 ${b.customerWhatsapp}` : ''}</div>
          <ul class="mt-2 pt-2 border-t border-cream-200 text-xs space-y-1">
            ${(b.items || []).map(i => `<li class="flex justify-between"><span>${i.qty}× ${i.name}</span><span>₹${i.price * i.qty}</span></li>`).join('')}
          </ul>
        </div>
        <div class="pt-2 border-t border-cream-200 flex items-center justify-between gap-2">
          <span class="font-display font-extrabold text-base">₹${b.total}</span>
          <div class="flex items-center gap-1.5">
            <a href="?bill=${b.id}" target="_blank" class="bg-cream-100 font-bold text-xs py-2 px-2.5 rounded-xl">Invoice ↗</a>
            ${b.status !== 'Paid/Completed' ? `<button type="button" onclick="settleAndCompleteBill('${b.id}')" class="bg-olive-600 text-white font-bold text-xs py-2 px-3 rounded-xl">Accept & Send WA ✓</button>` : `<span class="text-xs font-bold text-olive-600">Settled ✓</span>`}
          </div>
        </div>
      </div>
    `).join('');
}

async function settleAndCompleteBill(billId) {
  const bill = appState.bills[billId]; if (!bill) return;
  const finalPayMode = (!bill.paymentMode || bill.paymentMode === 'Unpaid') ? 'Counter Pay' : bill.paymentMode;
  const patchData = { status: 'Paid/Completed', paymentMode: finalPayMode, rounds: (bill.rounds || []).map(r => ({ ...r, kitchenStatus: 'Served' })), updatedAt: Date.now() };
  await fbPatch(`cafe_pos/bills/${billId}`, patchData);
  const updatedBill = { ...bill, ...patchData };
  appState.bills[billId] = updatedBill;

  await enqueueCustomerWhatsAppBill(updatedBill, finalPayMode);

  const matchedTable = Object.values(appState.tables).find(t => t.number === bill.tableNumber);
  if (matchedTable) {
    await fbPatch(`cafe_pos/tables/${matchedTable.token}`, { sessionOpen: false, activeSessionId: '' });
    appState.tables[matchedTable.token].sessionOpen = false;
  }
  renderAdminAll();
  showNotification('Payment Accepted ✓', `${bill.tableLabel} settled & WhatsApp Invoice sent.`, 'success');
}

function renderAdminCustomerDirectory() {
  const tbody = document.getElementById('admin-customer-crm-tbody'); if (!tbody) return;
  const q = (document.getElementById('cust-crm-search')?.value || '').trim().toLowerCase();
  const bills = Object.values(appState.bills).filter(b => !q || `${b.code} ${b.customerName} ${b.customerWhatsapp} ${b.tableLabel}`.toLowerCase().includes(q)).sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
  tbody.innerHTML = bills.length === 0 ? `<tr><td colspan="8" class="px-4 py-8 text-center">No customer bills found.</td></tr>` : bills.map(b => `
    <tr>
      <td class="px-4 py-3 font-bold">${b.code}</td>
      <td class="px-4 py-3 font-bold">${b.customerName || 'Guest'}</td>
      <td class="px-4 py-3 font-mono">${b.customerWhatsapp || '-'}</td>
      <td class="px-4 py-3">${b.tableLabel}</td>
      <td class="px-4 py-3">₹${b.subtotal} + ₹${b.gst || 0} GST</td>
      <td class="px-4 py-3 font-extrabold">₹${b.total}</td>
      <td class="px-4 py-3">${b.status}</td>
      <td class="px-4 py-3 text-right space-x-1.5">
        <button type="button" onclick="openAdminEditBillModal('${b.id}')" class="bg-espresso-900 text-white font-bold text-[11px] px-2.5 py-1.5 rounded-lg">Edit</button>
        <a href="?bill=${b.id}" target="_blank" class="bg-cream-200 font-bold text-[11px] px-2.5 py-1.5 rounded-lg inline-block">Invoice ↗</a>
      </td>
    </tr>`).join('');
}

function openAdminEditBillModal(billId) {
  const b = appState.bills[billId]; if (!b) return;
  document.getElementById('edit-bill-id').value = b.id;
  document.getElementById('edit-bill-subtitle').textContent = `Bill ${b.code} • Subtotal ₹${b.subtotal}`;
  document.getElementById('edit-bill-cust-name').value = b.customerName || '';
  document.getElementById('edit-bill-cust-wa').value = b.customerWhatsapp || '';
  document.getElementById('edit-bill-table-label').value = b.tableLabel || '';
  document.getElementById('edit-bill-pay-mode').value = b.paymentMode || 'Unpaid';
  document.getElementById('edit-bill-gst').value = Number(b.gst || 0);
  document.getElementById('edit-bill-total').value = Number(b.total || 0);
  document.getElementById('admin-edit-bill-modal').classList.remove('hidden');
}
function closeAdminEditBillModal() { document.getElementById('admin-edit-bill-modal').classList.add('hidden'); }
function recalcEditBillTotal() {
  const b = appState.bills[document.getElementById('edit-bill-id').value]; if (!b) return;
  document.getElementById('edit-bill-total').value = Number(b.subtotal || 0) + Number(document.getElementById('edit-bill-gst').value || 0);
}
async function saveAdminEditedBill(resendWhatsapp = false) {
  const billId = document.getElementById('edit-bill-id').value;
  const b = appState.bills[billId]; if (!b) return;
  const updatedPatch = {
    customerName: document.getElementById('edit-bill-cust-name').value.trim() || 'Guest',
    customerWhatsapp: document.getElementById('edit-bill-cust-wa').value.replace(/\D/g, ''),
    tableLabel: document.getElementById('edit-bill-table-label').value.trim() || b.tableLabel,
    paymentMode: document.getElementById('edit-bill-pay-mode').value,
    gst: Number(document.getElementById('edit-bill-gst').value || 0),
    total: Number(document.getElementById('edit-bill-total').value || b.total),
    updatedAt: Date.now()
  };
  await fbPatch(`cafe_pos/bills/${billId}`, updatedPatch);
  const merged = { ...b, ...updatedPatch };
  appState.bills[billId] = merged;
  if (resendWhatsapp) await enqueueCustomerWhatsAppBill(merged, merged.paymentMode, true);
  closeAdminEditBillModal();
  renderAdminAll();
  showNotification('Bill Updated ✓', `${merged.customerName} saved.`, 'success');
}

function renderQrStudio() {
  const tables = Object.values(appState.tables).sort((a, b) => a.number - b.number);
  if (tables.length === 0) { generateEncryptedTableQRs(); return; }
  document.getElementById('qr-num-tables').value = tables.length;
  document.getElementById('qr-table-names-editor').innerHTML = tables.map(t => `
    <div class="bg-cream-50 border border-cream-200 rounded-xl p-2">
      <span class="text-[10px] font-mono">Table #${String(t.number).padStart(2, '0')}</span>
      <input type="text" data-token="${t.token}" value="${t.label}" class="qr-tbl-label-inp w-full bg-white border border-cream-300 rounded-lg px-2 py-1 text-xs font-bold mt-1" />
    </div>`).join('');
  drawQrCards(tables);
}

async function saveQrCustomization() {
  const qrTagline = document.getElementById('qr-custom-tagline').value.trim() || 'Scan to View Menu & Order';
  const qrColor = document.getElementById('qr-custom-color').value || '#140B06';
  for (const inp of document.querySelectorAll('.qr-tbl-label-inp')) {
    const token = inp.getAttribute('data-token'), newLabel = inp.value.trim();
    if (token && newLabel && appState.tables[token]) {
      appState.tables[token].label = newLabel;
      await fbPatch(`cafe_pos/tables/${token}`, { label: newLabel });
    }
  }
  appState.settings.qrTagline = qrTagline; appState.settings.qrColor = qrColor;
  await fbPatch('cafe_pos/settings', { qrTagline, qrColor });
  drawQrCards(Object.values(appState.tables).sort((a, b) => a.number - b.number));
  showNotification('QR Branding Saved ✓', 'Updated QR settings.', 'success');
}

async function generateEncryptedTableQRs() {
  const count = Math.min(Math.max(parseInt(document.getElementById('qr-num-tables').value, 10) || 8, 1), 50);
  const map = buildEncryptedTablesMap(count);
  await fbPut('cafe_pos/tables', map);
  appState.tables = map;
  renderQrStudio();
}

function drawQrCards(tables) {
  const base = document.getElementById('qr-site-url').value.trim();
  const tagline = appState.settings.qrTagline || 'Scan to View Menu & Order';
  const qrColor = appState.settings.qrColor || '#140B06';
  const sheet = document.getElementById('qr-print-sheet'); sheet.innerHTML = '';
  tables.forEach(t => {
    const card = document.createElement('div');
    card.className = 'bg-white border-2 border-espresso-900 rounded-2xl p-4 text-center flex flex-col items-center justify-between';
    card.innerHTML = `
      <span class="text-[10px] font-extrabold uppercase text-terracotta-600">${appState.settings.cafeName}</span>
      <div class="font-display font-extrabold text-base mt-0.5">${t.label}</div>
      <div id="qr-${t.token}" class="my-2.5 p-2 bg-white rounded-xl border border-cream-200 inline-block"></div>
      <p class="text-[11px] font-bold">${tagline}</p>
      <a href="?t=${t.token}" target="_blank" class="no-print mt-2 text-[11px] font-bold text-terracotta-600">Open Table Link ↗</a>`;
    sheet.appendChild(card);
    new QRCode(document.getElementById(`qr-${t.token}`), { text: `${base}?t=${t.token}`, width: 128, height: 128, colorDark: qrColor, colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
  });
}

async function saveMenuDish() {
  const name = document.getElementById('dish-name').value.trim();
  const category = document.getElementById('dish-category').value.trim() || 'Coffee & Brews';
  const price = Number(document.getElementById('dish-price').value);
  if (!name || !price) return;
  const id = 'item_' + Date.now();
  await fbPut(`cafe_pos/menu/${id}`, { id, name, category, price, veg: true, available: true });
  document.getElementById('dish-name').value = ''; document.getElementById('dish-price').value = '';
  syncAllFromFirebase(false);
}

function renderAdminMenuManager() {
  document.getElementById('admin-menu-items-list').innerHTML = Object.values(appState.menu).map(i => {
    const isAvail = i.available !== false;
    return `
      <div class="p-3.5 flex items-center justify-between gap-3 text-xs">
        <div><div class="font-bold ${!isAvail ? 'line-through opacity-60' : ''}">${i.name}</div><div class="text-[11px] text-espresso-600">${i.category} • ₹${i.price}</div></div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="toggleSingleDishAvailability('${i.id}')" class="px-3 py-1.5 rounded-xl font-extrabold text-[11px] ${isAvail ? 'bg-olive-100 text-olive-600' : 'bg-red-100 text-red-700'}">${isAvail ? '● IN STOCK (ON)' : '○ SOLD OUT (OFF)'}</button>
          <button type="button" onclick="fbDelete('cafe_pos/menu/${i.id}').then(()=>syncAllFromFirebase(false))" class="text-red-600 font-bold px-2 py-1">Delete</button>
        </div>
      </div>`;
  }).join('');
}

async function saveCafeSettings() {
  const newUpi = document.getElementById('set-upi-id').value.trim() || APP_CONFIG.defaultUpiId;
  let presets = Array.isArray(appState.settings.savedUpis) ? [...appState.settings.savedUpis] : [];
  if (!presets.includes(newUpi)) presets.push(newUpi);

  const updated = {
    ...appState.settings,
    cafeName: document.getElementById('set-cafe-name').value.trim() || APP_CONFIG.defaultCafeName,
    upiId: newUpi,
    upiPayeeName: document.getElementById('set-upi-payee').value.trim() || APP_CONFIG.defaultCafeName,
    savedUpis: presets,
    adminPin: document.getElementById('set-admin-pin').value.trim() || APP_CONFIG.defaultAdminPin,
    gstEnabled: document.getElementById('set-gst-enabled').checked,
    gstRate: Number(document.getElementById('set-gst-rate').value ?? 5),
    gstin: document.getElementById('set-gstin').value.trim().toUpperCase(),
    cafeAddress: document.getElementById('set-cafe-address').value.trim(),
    invoiceFooter: document.getElementById('set-invoice-footer').value.trim(),
    deviceSyncKey: document.getElementById('set-device-api-key').value.trim(),
    waAutoEnabled: document.getElementById('set-wa-auto-enabled').checked,
    waTemplate: document.getElementById('set-wa-template').value
  };
  await fbPut('cafe_pos/settings', updated);
  appState.settings = updated;
  renderAdminAll();
  showNotification('Settings Saved ✓', 'All settings updated.', 'success');
}
