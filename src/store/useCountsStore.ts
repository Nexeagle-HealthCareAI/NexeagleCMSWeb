import { create } from 'zustand';
import { api } from '../services/api';
import { API_ENDPOINTS } from '../services/endpoints';

/**
 * Small "waiting" counts for the menu badges. Payment approvals are fetched
 * here (both products) and refreshed every minute while the app is open; the
 * Today page reports its own total so the Today badge matches its list.
 */
interface CountsState {
    hmsPending: number;
    radPending: number;
    today: number;
    /** Doctor Dekho work waiting (Work today's list), and whether any of it is late. */
    ddWork: number;
    ddLate: boolean;
    /** WhatsApp chats waiting for a person, and whether any is urgent (an emergency). */
    waPerson: number;
    waUrgent: boolean;
    /** Facebook & Instagram: messages and comments waiting for a person, and form leads to call. */
    socialPerson: number;
    socialUrgent: boolean;
    /** Google reviews waiting for a reply, and whether any is urgent. */
    googleReviews: number;
    googleUrgent: boolean;
    loadedAt: number | null;
    refreshApprovals: () => Promise<void>;
    refreshDoctorDekho: () => Promise<void>;
    refreshWhatsApp: () => Promise<void>;
    /** The WhatsApp page reports the counts it just loaded, so the menu matches at once. */
    setWhatsApp: (waiting: number, urgent: boolean) => void;
    refreshSocial: () => Promise<void>;
    setSocialPerson: (waiting: number, urgent: boolean) => void;
    refreshGoogle: () => Promise<void>;
    setGoogleReviews: (waiting: number, urgent: boolean) => void;
    setToday: (n: number) => void;
}

export const useCountsStore = create<CountsState>((set) => ({
    hmsPending: 0,
    radPending: 0,
    today: 0,
    ddWork: 0,
    ddLate: false,
    waPerson: 0,
    waUrgent: false,
    socialPerson: 0,
    socialUrgent: false,
    googleReviews: 0,
    googleUrgent: false,
    loadedAt: null,
    refreshApprovals: async () => {
        const [hms, rad] = await Promise.allSettled([
            api.get('/SubscriptionApproval/pending'),
            api.get(API_ENDPOINTS.RAD_SUBSCRIPTIONS.PAYMENT_REQUESTS),
        ]);
        const hmsList = hms.status === 'fulfilled' && Array.isArray(hms.value.data) ? hms.value.data : null;
        const radList = rad.status === 'fulfilled' && Array.isArray(rad.value.data) ? rad.value.data : null;
        set((s) => ({
            hmsPending: hmsList ? hmsList.length : s.hmsPending,
            radPending: radList
                ? radList.filter((r: { status?: string }) => String(r.status || '').toLowerCase() === 'pending').length
                : s.radPending,
            loadedAt: Date.now(),
        }));
    },
    refreshDoctorDekho: async () => {
        // The same sum Work today shows: open requests and help calls, follow-ups due, claims to check and flagged profiles.
        try {
            const r = await api.get('/unclaimed/summary');
            const s = r.data?.data ?? r.data;
            if (!s || typeof s.openRequests !== 'number') return;
            const f = s.followUps ?? {};
            set({
                ddWork: s.openRequests + s.openHelpCalls + (f.waiting ?? 0) + (f.noShow ?? 0) + (f.feedback ?? 0) + (s.claimsToCheck ?? 0) + (s.flagged ?? 0),
                ddLate: (s.overdueRequests ?? 0) > 0 || (s.openHelpCalls ?? 0) > 0,
            });
        } catch { /* keep the last count */ }
    },
    refreshWhatsApp: async () => {
        try {
            const r = await api.get('/whatsapp/enquiries/counts');
            const c = r.data?.data ?? r.data;
            if (!c || typeof c.needsPerson !== 'number') return;
            set({ waPerson: c.needsPerson, waUrgent: (c.urgent ?? 0) > 0 });
        } catch { /* keep the last count */ }
    },
    setWhatsApp: (waiting, urgent) => set({ waPerson: waiting, waUrgent: urgent }),
    refreshSocial: async () => {
        try {
            const r = await api.get('/social/enquiries/counts');
            const c = r.data?.data ?? r.data;
            if (!c || typeof c.needsPerson !== 'number') return;
            set({ socialPerson: c.needsPerson + (c.toCall ?? 0), socialUrgent: (c.urgent ?? 0) > 0 });
        } catch { /* keep the last count */ }
    },
    setSocialPerson: (waiting, urgent) => set({ socialPerson: waiting, socialUrgent: urgent }),
    refreshGoogle: async () => {
        try {
            const r = await api.get('/google/reviews/counts');
            const c = r.data?.data ?? r.data;
            if (!c || typeof c.waiting !== 'number') return;
            set({ googleReviews: c.waiting, googleUrgent: (c.urgent ?? 0) > 0 });
        } catch { /* keep the last count */ }
    },
    setGoogleReviews: (waiting, urgent) => set({ googleReviews: waiting, googleUrgent: urgent }),
    setToday: (n) => set({ today: n }),
}));
