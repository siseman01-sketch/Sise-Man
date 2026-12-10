import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Download,
  FileText,
  Heart,
  LifeBuoy,
  MessageSquare,
  Package,
  ShieldAlert,
} from 'lucide-react';
import { formatDateLocalized, formatEtb, type CalendarMode, type LangCode } from '../lib/ethiopianCalendar';
import type {
  DigitalLicenseRow,
  ListingItem,
  MessageItem,
  NotificationItem,
  OrderItemRecord,
  RentalBookingRow,
  SupportTicketItem,
} from '../lib/types';

interface CustomerWorkspacePanelsProps {
  token: string;
  lang: LangCode;
  calendar: CalendarMode;
  onFeedback: (fb: { type: 'ok' | 'err'; text: string }) => void;
  onSelectListing?: (listing: ListingItem) => void;
}

export const CustomerWorkspacePanels: React.FC<CustomerWorkspacePanelsProps> = ({
  token,
  lang,
  calendar,
  onFeedback,
  onSelectListing,
}) => {
  const [subTab, setSubTab] = useState<'orders' | 'digital' | 'rentals' | 'wishlist' | 'inbox' | 'support' | 'privacy'>('orders');
  const [orders, setOrders] = useState<OrderItemRecord[]>([]);
  const [licenses, setLicenses] = useState<DigitalLicenseRow[]>([]);
  const [bookings, setBookings] = useState<RentalBookingRow[]>([]);
  const [wishlist, setWishlist] = useState<ListingItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);

  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketType, setTicketType] = useState<'general' | 'dispute'>('general');
  const [busy, setBusy] = useState(false);

  const loadCustomerData = useCallback(async () => {
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [ordRes, rentRes, wishRes, msgRes, notifRes, tktRes] = await Promise.all([
        fetch('/api/orders/mine', { headers }),
        fetch('/api/rentals/bookings', { headers }),
        fetch('/api/wishlist', { headers }),
        fetch('/api/messages', { headers }),
        fetch('/api/notifications', { headers }),
        fetch('/api/support/tickets', { headers }),
      ]);
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(d.buyerOrders ?? []);
        setLicenses(d.digitalLicenses ?? []);
      }
      if (rentRes.ok) {
        const d = await rentRes.json();
        setBookings(d.bookings ?? []);
      }
      if (wishRes.ok) {
        const d = await wishRes.json();
        setWishlist(d.items ?? []);
      }
      if (msgRes.ok) {
        const d = await msgRes.json();
        setMessages(d.messages ?? []);
      }
      if (notifRes.ok) {
        const d = await notifRes.json();
        setNotifications(d.notifications ?? []);
      }
      if (tktRes.ok) {
        const d = await tktRes.json();
        setTickets(d.tickets ?? []);
      }
    } catch {
      // silent
    }
  }, [token]);

  useEffect(() => {
    loadCustomerData();
  }, [loadCustomerData]);

  const handleOrderAction = async (orderId: number, status: 'cancelled' | 'return_requested') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      await loadCustomerData();
      onFeedback({ type: 'ok', text: `Order #${orderId} -> ${status}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadLicense = async (dlToken: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/digital-licenses/${dlToken}/download`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Download failed.');
      if (data.signedUrl) {
        const a = document.createElement('a');
        a.href = data.signedUrl;
        a.download = data.fileName || 'digital-asset.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      await loadCustomerData();
      onFeedback({ type: 'ok', text: `${data.fileName}: ${data.verifiedAccessMessage}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadContract = async (bookingId: number) => {
    try {
      const res = await fetch(`/api/rentals/bookings/${bookingId}/contract`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Contract unavailable.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rental-contract-${bookingId}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    }
  };

  const handleMarkNotificationsRead = async () => {
    await fetch('/api/notifications/read-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadCustomerData();
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ticketType, subject: ticketSubject, description: ticketDesc }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed.');
      setTicketSubject('');
      setTicketDesc('');
      await loadCustomerData();
      onFeedback({ type: 'ok', text: `Support Ticket #${data.ticket.id} created.` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportData = async () => {
    try {
      const res = await fetch('/api/me/export-data', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `marakigebeya-data-export.json`;
      a.click();
      URL.revokeObjectURL(url);
      onFeedback({ type: 'ok', text: lang === 'am' ? 'የግል መረጃዎ በJSON ወርዷል።' : 'Personal data JSON exported.' });
    } catch {
      onFeedback({ type: 'err', text: 'Export failed.' });
    }
  };

  const handleDeleteRequest = async () => {
    const res = await fetch('/api/me/delete-request', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    onFeedback({ type: 'ok', text: lang === 'am' ? data.messageAm : data.messageEn });
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
      <div className="flex flex-wrap gap-1.5 pb-3 border-b border-neutral-200 dark:border-neutral-800">
        {[
          { id: 'orders', icon: Package, am: `ትዕዛዞች (${orders.length})`, en: `Orders (${orders.length})` },
          { id: 'digital', icon: Download, am: `ዲጂታል (${licenses.length})`, en: `Digital (${licenses.length})` },
          { id: 'rentals', icon: FileText, am: `ኪራይ (${bookings.length})`, en: `Rentals (${bookings.length})` },
          { id: 'wishlist', icon: Heart, am: `ተወዳጅ (${wishlist.length})`, en: `Wishlist (${wishlist.length})` },
          { id: 'inbox', icon: Bell, am: `መልዕክት / ማሳወቂያ (${unreadCount})`, en: `Inbox (${unreadCount})` },
          { id: 'support', icon: LifeBuoy, am: `ድጋፍ (${tickets.length})`, en: `Support (${tickets.length})` },
          { id: 'privacy', icon: ShieldAlert, am: 'የግል መረጃ', en: 'Privacy' },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap ${
                subTab === tab.id
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'am' ? tab.am : tab.en}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'orders' && (
        <div className="space-y-2.5">
          {orders.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4">
              {lang === 'am' ? 'እስካሁን ምንም ትዕዛዝ የለም።' : 'No orders placed yet.'}
            </p>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-mono font-semibold">
                    {ord.orderNumber} · {ord.status.toUpperCase()}
                  </div>
                  <div className="text-neutral-500 mt-0.5">
                    {ord.deliveryCity} ({ord.deliveryMethod}) · {formatEtb(ord.totalEtb, lang)} (VAT {formatEtb(ord.vatEtb, lang)})
                  </div>
                </div>
                <div className="flex gap-2">
                  {ord.status === 'paid' || ord.status === 'pending_verification' || ord.status === 'pending_cod' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleOrderAction(ord.id, 'cancelled')}
                      className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100"
                    >
                      {lang === 'am' ? 'ሰርዝ' : 'Cancel'}
                    </button>
                  ) : null}
                  {ord.status === 'delivered' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleOrderAction(ord.id, 'return_requested')}
                      className="px-2.5 py-1 rounded border border-amber-400 text-amber-800 dark:text-amber-300"
                    >
                      {lang === 'am' ? 'መመለሻ ጠይቅ' : 'Request Return'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'digital' && (
        <div className="space-y-2.5">
          {licenses.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4">
              {lang === 'am' ? 'ምንም የዲጂታል ግዢ የለም።' : 'No digital licenses purchased yet.'}
            </p>
          ) : (
            licenses.map((row) => (
              <div key={row.license.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-semibold">{lang === 'am' ? row.titleAm : row.titleEn}</div>
                  <div className="font-mono text-neutral-500 mt-0.5">
                    Key: {row.license.licenseKey} · {row.license.downloadsUsed}/{row.license.maxDownloads} downloads
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || row.license.downloadsUsed >= row.license.maxDownloads}
                  onClick={() => handleDownloadLicense(row.license.downloadToken)}
                  className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-primary)] text-white px-3 py-1.5 font-medium whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'am' ? 'አውርድ' : 'Download'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'rentals' && (
        <div className="space-y-2.5">
          {bookings.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4">
              {lang === 'am' ? 'ምንም የኪራይ ጥያቄ የለም።' : 'No rental bookings found.'}
            </p>
          ) : (
            bookings.map((b) => (
              <div key={b.booking.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">
                    {lang === 'am' ? b.listingTitleAm : b.listingTitleEn} ({b.booking.status.toUpperCase()})
                  </div>
                  <div className="text-neutral-500 font-mono mt-0.5">
                    {b.booking.startDate} → {b.booking.endDate} · {formatEtb(b.booking.monthlyRateEtb, lang)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadContract(b.booking.id)}
                  className="px-3 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 font-medium whitespace-nowrap"
                >
                  {lang === 'am' ? 'ውል አውርድ' : 'Download Contract'}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'wishlist' && (
        <div className="space-y-2">
          {wishlist.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4">
              {lang === 'am' ? 'ተወዳጅ ዝርዝርዎ ባዶ ነው።' : 'Your wishlist is empty.'}
            </p>
          ) : (
            wishlist.map((item) => (
              <div key={item.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex items-center justify-between">
                <span>{lang === 'am' ? item.titleAm : item.titleEn}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono">{formatEtb(item.priceEtb, lang)}</span>
                  {onSelectListing && (
                    <button
                      type="button"
                      onClick={() => onSelectListing(item)}
                      className="text-[var(--brand-primary)] font-medium hover:underline"
                    >
                      {lang === 'am' ? 'ክፈት' : 'View'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'inbox' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">{lang === 'am' ? 'ማሳወቂያዎች' : 'Notifications'}</span>
            {unreadCount > 0 && (
              <button type="button" onClick={handleMarkNotificationsRead} className="text-xs text-[var(--brand-primary)] hover:underline">
                {lang === 'am' ? 'ሁሉንም እንደተነበበ ምልክት አድርግ' : 'Mark all read'}
              </button>
            )}
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className={`rounded border p-2 text-xs ${n.isRead ? 'border-neutral-200 dark:border-neutral-800 text-neutral-500' : 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/30'}`}>
                <div>{lang === 'am' ? n.titleAm : n.titleEn}</div>
                <div className="text-[10px] opacity-70">{formatDateLocalized(n.createdAt, calendar, lang)}</div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold mb-2">
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'am' ? 'የገዢ-ሻጭ መልዕክቶች' : 'Direct Messages'}</span>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-xs text-neutral-500">{lang === 'am' ? 'መልዕክት የለም።' : 'No messages yet.'}</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-2 text-xs">
                    <div>{m.body}</div>
                    <div className="text-[10px] text-neutral-400 mt-0.5">{formatDateLocalized(m.createdAt, calendar, lang)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'support' && (
        <div className="space-y-4">
          <form onSubmit={handleSubmitTicket} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={ticketType}
                onChange={(e) => setTicketType(e.target.value as 'general' | 'dispute')}
                aria-label="Ticket type"
                className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
              >
                <option value="general">{lang === 'am' ? 'አጠቃላይ ድጋፍ' : 'General Support'}</option>
                <option value="dispute">{lang === 'am' ? 'የትዕዛዝ ክርክር' : 'Order Dispute'}</option>
              </select>
              <input
                type="text"
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder={lang === 'am' ? 'ርዕስ...' : 'Subject...'}
                className="sm:col-span-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              required
              value={ticketDesc}
              onChange={(e) => setTicketDesc(e.target.value)}
              placeholder={lang === 'am' ? 'ዝርዝር መግለጫ...' : 'Describe your inquiry or dispute...'}
              className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
            />
            <button type="submit" disabled={busy} className="rounded bg-[var(--brand-primary)] text-white px-4 py-1.5 text-xs font-medium">
              {lang === 'am' ? 'ቲኬት ክፈት' : 'Open Support Ticket'}
            </button>
          </form>

          <div className="space-y-2">
            {tickets.map((tkt) => (
              <div key={tkt.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-2.5 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{tkt.subject}</span>
                  <span className="font-mono">{tkt.status.toUpperCase()}</span>
                </div>
                <p className="text-neutral-500 mt-0.5">{tkt.description}</p>
                {tkt.resolutionNote && (
                  <p className="text-emerald-700 dark:text-emerald-400 mt-1">Resolution: {tkt.resolutionNote}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'privacy' && (
        <div className="space-y-3 text-xs">
          <p className="text-neutral-600 dark:text-neutral-400">
            {lang === 'am'
              ? 'በኢትዮጵያ የግል መረጃ ጥበቃ መርህ መሠረት የራስዎን ውሂብ ማውረድ ወይም የመሰረዝ ጥያቄ ማቅረብ ይችላሉ።'
              : 'Download a machine-readable JSON copy of your profile, orders, rentals, and tickets, or submit an account data deletion request.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportData}
              className="rounded bg-[var(--brand-primary)] text-white px-4 py-2 font-medium"
            >
              {lang === 'am' ? 'የግል መረጃ አውርድ (JSON)' : 'Export My Data (JSON)'}
            </button>
            <button
              type="button"
              onClick={handleDeleteRequest}
              className="rounded border border-red-300 text-red-700 dark:border-red-800 dark:text-red-300 px-4 py-2 font-medium"
            >
              {lang === 'am' ? 'የመረጃ ስረዛ ጥያቄ ላክ' : 'Request Data Deletion'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
