// The WhatsApp alert Bot 1 sends the BUYSELL admin when someone buys an item
// that Bot 2 collected from a WhatsApp group.

export function cleanPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = '234' + digits.slice(1);
  }
  // A real number has 8 to 15 digits; anything else can't be messaged.
  return digits.length >= 8 && digits.length <= 15 ? digits : '';
}

export function formatMoney(amount) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

export function buildAdminSaleAlert(sale) {
  const sellerNum = cleanPhone(sale.seller_phone);
  const orderShort = String(sale.order_id || '').slice(0, 8);
  // BUYSELL sends no number when WhatsApp hides the seller's behind a private
  // ID; the admin then reaches them in the group the item came from.
  const sellerLines = sellerNum
    ? [`📱 *Original Seller Phone:* +${sellerNum}`, `💬 *Tap to Chat with Seller:*\nhttps://wa.me/${sellerNum}`]
    : ['📱 *Seller Phone:* Not available. WhatsApp hides this seller\'s number.'];

  return [
    '🚨 *NEW ORDER: WHATSAPP ITEM PURCHASED!* 🛍️',
    '',
    `📦 *Product:* ${sale.product_name || 'Marketplace Item'}`,
    `💰 *Amount Paid by Buyer:* ${formatMoney(sale.paid_price)}`,
    `🧾 *Order ID:* #${orderShort}`,
    '',
    '📍 *WHERE BOT 2 COLLECTED THIS:*',
    `👥 *Group Name:* ${sale.group_name || 'Seller Group'}`,
    `🆔 *Group ID:* \`${sale.group_jid || 'unknown'}\``,
    sale.source_price ? `💵 *Original Stated Price:* ${formatMoney(sale.source_price)}` : '',
    ...sellerLines,
    '',
    '🚚 *DELIVERY DETAILS:*',
    `👤 *Buyer Name:* ${sale.delivery_name || 'Customer'}`,
    sale.delivery_phone ? `📞 *Buyer Phone:* ${sale.delivery_phone}` : '',
    sale.delivery_address ? `🏠 *Delivery Address:* ${sale.delivery_address}` : '',
    '',
    sellerNum
      ? '👉 *Next Step:* Tap the seller link above to confirm availability and purchase the item for delivery!'
      : '👉 *Next Step:* Message the seller in the group above to confirm availability and purchase the item for delivery!',
  ].filter(Boolean).join('\n');
}

const LAGOS_TIME = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * The reply to CHECK: what the scan found and where sale alerts go.
 * outcome: { status: 'ok', sent: [sales], alreadySent } | { status: 'error', error }
 *          | { status: 'offline' }
 * Starts with the 🔍 Bot 1 skips when it reads its own messages.
 */
export function buildCheckReply(outcome, { adminPhoneNumber, lastAlert = null, intervalMinutes = 2 } = {}) {
  const target = `+${adminPhoneNumber}`;
  if (outcome?.status === 'offline') {
    return '🔍 *Sales check:* Bot 1 is still connecting to WhatsApp. Send *CHECK* again in a minute.';
  }
  if (outcome?.status === 'error') {
    return [
      `🔍 *Sales check failed:* ${outcome.error || 'the BUYSELL server did not answer'}`,
      `Bot 1 tries again by itself every ${intervalMinutes} minutes.`,
    ].join('\n');
  }
  const sent = Array.isArray(outcome?.sent) ? outcome.sent : [];
  const alreadySent = Number(outcome?.alreadySent) || 0;
  const lines = [sent.length
    ? `🔍 *Sales check:* found ${sent.length} new WhatsApp sale${sent.length === 1 ? '' : 's'} and sent the alert${sent.length === 1 ? '' : 's'} to ${target}.`
    : '🔍 *Sales check:* no new WhatsApp sales right now.'];
  if (alreadySent) lines.push(`📦 ${alreadySent} recent sale${alreadySent === 1 ? ' was' : 's were'} already reported.`);
  if (lastAlert?.orderId) {
    const when = lastAlert.at ? ` at ${LAGOS_TIME.format(new Date(lastAlert.at))}` : '';
    const name = lastAlert.productName ? ` (${lastAlert.productName})` : '';
    lines.push(`🕒 Last alert: order #${String(lastAlert.orderId).slice(0, 8)}${name}${when}.`);
  }
  lines.push(`📱 Sale alerts go to ${target}. To get them on another number, change ADMIN_PHONE_NUMBER on Render.`);
  lines.push('ℹ️ Only paid orders (confirmed, shipped or delivered) for products imported from WhatsApp groups send an alert.');
  return lines.join('\n');
}

/**
 * The WhatsApp addresses to try for the admin, best first: the private ID
 * WhatsApp gave for the number (from sock.onWhatsApp), then the number.
 * WhatsApp refuses ("bad-request") a message from Bot 1 to the plain number
 * of an account it addresses by private ID.
 */
export function adminAlertJids(adminPhoneNumber, lookup) {
  const phoneJid = `${String(adminPhoneNumber || '').replace(/\D/g, '')}@s.whatsapp.net`;
  const lid = String(lookup?.lid || '').trim();
  const lidJid = lid ? (lid.includes('@') ? lid : `${lid}@lid`) : '';
  return [...new Set([lidJid, phoneJid].filter(Boolean))];
}
