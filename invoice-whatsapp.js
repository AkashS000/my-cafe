function renderPublicInvoiceAndFeedbackPage() {
  const b = appState.bills[appState.invoiceBillId];
  document.getElementById('inv-cafe-name').textContent = appState.settings.cafeName;
  document.getElementById('inv-cafe-address').textContent = appState.settings.cafeAddress || '';
  document.getElementById('inv-cafe-gstin').textContent = appState.settings.gstin ? `GSTIN: ${appState.settings.gstin}` : '';
  document.getElementById('inv-footer-note').textContent = appState.settings.invoiceFooter || '';
  if (!b) return;

  document.getElementById('inv-bill-code').textContent = b.code || b.id;
  document.getElementById('inv-table-guest').textContent = `${b.tableLabel} • ${b.customerName || 'Guest'}`;
  document.getElementById('inv-date-time').textContent = new Date(b.updatedAt || b.createdAt).toLocaleString();
  document.getElementById('inv-pay-mode').textContent = b.paymentMode || 'Paid';
  document.getElementById('inv-status-badge').textContent = b.status === 'Paid/Completed' ? 'PAID / VERIFIED ✓' : b.status;

  document.getElementById('inv-items-list').innerHTML = (b.items || []).map(i => `<div class="flex justify-between"><span><strong>${i.qty}×</strong> ${i.name}</span><span class="font-semibold">₹${i.price * i.qty}</span></div>`).join('');
  document.getElementById('inv-subtotal').textContent = `₹${b.subtotal}`;
  const gstRow = document.getElementById('inv-gst-row');
  if (Number(b.gst || 0) > 0) {
    gstRow.classList.remove('hidden');
    document.getElementById('inv-gst-label').textContent = getGstDisplayLabel();
    document.getElementById('inv-gst').textContent = `₹${b.gst}`;
  } else gstRow.classList.add('hidden');
  document.getElementById('inv-grand-total').textContent = `₹${b.total}`;

  const existingFb = appState.feedbacks && appState.feedbacks[b.id];
  if (existingFb) {
    const starsStr = '★'.repeat(existingFb.rating) + '☆'.repeat(5 - existingFb.rating);
    document.getElementById('inv-feedback-box').innerHTML = `<div class="py-3 space-y-2"><div class="text-3xl text-amber-500 tracking-widest">${starsStr}</div><h3 class="font-display font-extrabold text-base text-olive-600">Thank You for Your Feedback! ✓</h3></div>`;
  }
  lucide.createIcons();
}

function selectFeedbackStar(stars) {
  appState.selectedStarRating = stars;
  const labels = ['', '1 ★ — Poor', '2 ★★ — Fair', '3 ★★★ — Good', '4 ★★★★ — Very Good', '5 ★★★★★ — Excellent!'];
  document.getElementById('selected-star-label').textContent = labels[stars] || '';
  document.querySelectorAll('#star-selector-row button').forEach(btn => {
    const val = Number(btn.getAttribute('data-star'));
    btn.textContent = val <= stars ? '★' : '☆';
    btn.style.color = val <= stars ? '#F59E0B' : '#A8A29E';
  });
}

async function submitCustomerInvoiceFeedback() {
  const b = appState.bills[appState.invoiceBillId];
  if (!b || !appState.selectedStarRating || appState.selectedStarRating < 1) {
    showNotification('Select Stars', 'Please tap 1 to 5 stars first.', 'error'); return;
  }
  const fbPayload = {
    id: b.id, billCode: b.code, tableLabel: b.tableLabel, customerName: b.customerName || 'Guest',
    customerWhatsapp: b.customerWhatsapp || '', amount: b.total, rating: appState.selectedStarRating,
    comment: document.getElementById('inv-feedback-comment').value.trim(), source: 'Invoice Link', createdAt: Date.now()
  };
  await fbPut(`cafe_pos/feedbacks/${b.id}`, fbPayload);
  appState.feedbacks[b.id] = fbPayload;
  renderPublicInvoiceAndFeedbackPage();
  showNotification('Feedback Submitted ★', 'Thank you!', 'success');
}

function buildPublicInvoiceUrl(billId) {
  const u = new URL(window.location.href); u.search = ''; u.searchParams.set('bill', billId); return u.toString();
}

async function enqueueCustomerWhatsAppBill(bill, paymentModeLabel, forceResend = false) {
  if (!appState.settings.waAutoEnabled && !forceResend) return;
  const rawPhone = String(bill.customerWhatsapp || '').replace(/\D/g, '');
  if (rawPhone.length < 10) return;

  const formattedPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
  const invoiceUrl = buildPublicInvoiceUrl(bill.id);
  const msgBody = (appState.settings.waTemplate || DEFAULT_WA_TEMPLATE)
    .replace(/\{cafe\}/g, appState.settings.cafeName)
    .replace(/\{name\}/g, bill.customerName || 'Guest')
    .replace(/\{table\}/g, bill.tableLabel || 'Table')
    .replace(/\{bill\}/g, bill.code || '')
    .replace(/\{amount\}/g, String(bill.total || 0))
    .replace(/\{mode\}/g, paymentModeLabel || 'Paid')
    .replace(/\{invoiceLink\}/g, invoiceUrl);

  const waJobId = forceResend ? `WA_${bill.id}_${Date.now()}` : `WA_${bill.id}`;
  if (!forceResend && appState.whatsappQueue && appState.whatsappQueue[waJobId]) return;

  const job = { id: waJobId, billId: bill.id, billCode: bill.code, tableLabel: bill.tableLabel, customerName: bill.customerName || 'Guest', phone: formattedPhone, invoiceUrl, message: msgBody, status: 'pending', createdAt: Date.now() };
  await fbPut(`cafe_pos/whatsapp_queue/${waJobId}`, job);
  appState.whatsappQueue[waJobId] = job;
}

async function autoMatchDevicePaymentsToBills() {
  const deviceTxns = Object.values(appState.receivedPayments || {});
  const openBills = Object.values(appState.bills || {}).filter(b => b.status !== 'Paid/Completed');
  if (deviceTxns.length === 0 || openBills.length === 0) return;

  for (const txn of deviceTxns) {
    if (txn.matchedBillId) continue;
    const amt = Number(txn.amount || 0);
    if (amt <= 0) continue;

    const matchingBills = openBills.filter(b => Number(b.total) === amt && Math.abs((txn.timestamp || Date.now()) - (b.updatedAt || b.createdAt)) < 7200000);
    if (matchingBills.length === 1) {
      const targetBill = matchingBills[0];
      const payMode = `Auto-Verified (${txn.app || 'UPI'})`;
      const billPatch = { status: 'Paid/Completed', paymentMode: payMode, upiRef: txn.sender ? `From ${txn.sender}` : 'App API Verified', updatedAt: Date.now(), rounds: (targetBill.rounds || []).map(r => ({ ...r, kitchenStatus: 'Served' })) };
      await fbPatch(`cafe_pos/bills/${targetBill.id}`, billPatch);
      const updatedBill = { ...targetBill, ...billPatch };
      appState.bills[targetBill.id] = updatedBill;

      await fbPatch(`cafe_pos/received_payments/${txn.id}`, { matchedBillId: targetBill.id, matchedTable: targetBill.tableLabel });
      appState.receivedPayments[txn.id].matchedBillId = targetBill.id;

      await enqueueCustomerWhatsAppBill(updatedBill, payMode);
      const matchedTable = Object.values(appState.tables).find(t => t.number === targetBill.tableNumber);
      if (matchedTable) await fbPatch(`cafe_pos/tables/${matchedTable.token}`, { sessionOpen: false, activeSessionId: '' });
      showNotification(`Auto-Settled ${targetBill.tableLabel} ✓`, `₹${amt} matched & WhatsApp sent.`, 'success');
    }
  }
}

function renderAdminFeedbackBoard() {
  const fbArr = Object.values(appState.feedbacks || {}).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const avgRating = fbArr.length > 0 ? (fbArr.reduce((s, f) => s + Number(f.rating || 0), 0) / fbArr.length).toFixed(1) : '0.0';
  document.getElementById('fb-board-avg').textContent = `${avgRating} ★`;
  document.getElementById('fb-board-count').textContent = `${fbArr.length} total reviews`;

  document.getElementById('admin-feedback-mini').innerHTML = fbArr.length === 0
    ? `<p class="text-[11px] text-center py-3">No ratings yet.</p>`
    : fbArr.slice(0, 4).map(f => `<div class="bg-amber-50/80 border border-amber-200 rounded-xl p-2.5 text-xs"><div class="flex justify-between"><span class="font-bold">${f.customerName} (${f.billCode})</span><span class="text-amber-600 font-bold">${'★'.repeat(f.rating)}</span></div></div>`).join('');

  document.getElementById('admin-feedback-full-grid').innerHTML = fbArr.length === 0
    ? `<div class="col-span-full admin-card rounded-2xl p-8 text-center text-xs">Ratings will appear here.</div>`
    : fbArr.map(f => `<div class="admin-card rounded-2xl p-4 space-y-2 border-2 border-amber-400/40"><div class="flex justify-between"><span class="font-bold text-xs px-2.5 py-1 rounded-lg espresso-hero text-amber-300">${f.billCode} • ${f.tableLabel}</span><span class="text-amber-500 font-bold">${'★'.repeat(f.rating)}</span></div><div class="font-bold text-sm">${f.customerName}</div><p class="text-xs bg-cream-50 p-2.5 rounded-xl">${f.comment || 'No comment'}</p></div>`).join('');
}

function renderWebsiteWhatsAppLinker() {
  const bridge = appState.whatsappBridgeStatus;
  const qrBox = document.getElementById('website-whatsapp-qr-box');
  const pill = document.getElementById('wa-tab-status-pill');
  if (!qrBox || !pill) return;
  const isOnline = bridge && bridge.online && (Date.now() - bridge.lastSeen < 25000);

  if (isOnline) {
    lastRenderedWaQr = '';
    pill.textContent = `● Connected (+${bridge.phoneNumber || 'WhatsApp Linked'})`;
    qrBox.innerHTML = `<div class="text-center p-4"><div class="font-extrabold text-2xl text-olive-600">✓</div><div class="font-bold text-sm">WhatsApp Linked!</div></div>`;
  } else if (bridge && bridge.qrCode) {
    pill.textContent = '📷 Ready to Scan QR';
    if (lastRenderedWaQr !== bridge.qrCode) {
      lastRenderedWaQr = bridge.qrCode; qrBox.innerHTML = '';
      new QRCode(qrBox, { text: bridge.qrCode, width: 190, height: 190, colorDark: '#140B06', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
    }
  } else {
    lastRenderedWaQr = '';
    pill.textContent = '○ Waiting for Render Server';
    qrBox.innerHTML = `<span class="text-xs text-espresso-600 px-3">Waiting for Render WhatsApp Bridge QR...</span>`;
  }
}

function renderWhatsAppQueueViews(waArr) {
  const sorted = [...waArr].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  document.getElementById('wa-queue-badge').textContent = `${sorted.filter(w => w.status === 'sent').length}/${sorted.length} Sent`;
  const renderList = (arr) => arr.length === 0 ? `<p class="text-[11px] text-center py-3">No WhatsApp receipts queued.</p>` : arr.map(w => `
    <div class="bg-cream-50 border border-cream-200 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs">
      <div class="min-w-0"><div class="font-bold truncate">${w.customerName} (+${w.phone})</div><div class="text-[10px]">${w.tableLabel} • Bill ${w.billCode}</div></div>
      <div class="flex items-center gap-1.5">
        <span class="text-[10px] font-bold px-2 py-0.5 rounded ${w.status === 'sent' ? 'bg-olive-100 text-olive-600' : 'bg-amber-100'}">${w.status === 'sent' ? 'Sent ✓' : 'Queued'}</span>
        <a href="https://wa.me/${w.phone}?text=${encodeURIComponent(w.message)}" target="_blank" class="text-[10px] font-bold bg-espresso-900 text-white px-2 py-1 rounded-lg">Direct ↗</a>
      </div>
    </div>`).join('');
  document.getElementById('admin-wa-queue-mini').innerHTML = renderList(sorted.slice(0, 4));
  document.getElementById('ana-wa-outbox-list').innerHTML = renderList(sorted);
}

function renderDevicePaymentsViews(txnsArr) {
  const sorted = [...txnsArr].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  document.getElementById('admin-live-device-payments-mini').innerHTML = sorted.length === 0
    ? `<p class="text-[11px] text-center py-3">No UPI notifications yet.</p>`
    : sorted.slice(0, 5).map(t => `<div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 flex justify-between text-xs"><span class="font-bold">${t.sender || 'Customer'}</span><span class="font-extrabold text-emerald-700">+₹${t.amount}</span></div>`).join('');
}
