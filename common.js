// common.js — module partagé (Firebase, couleurs, photos, archives de line-up, suivis)
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
    getFirestore, collection, getDocs, getDoc, doc, setDoc, updateDoc, deleteDoc, query, where
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBmcCZB3Nrohxl3OWMolTAMSg_P1wNVV0g",
    authDomain: "phuic-7db7b.firebaseapp.com",
    databaseURL: "https://phuic-7db7b-default-rtdb.firebaseio.com",
    projectId: "phuic-7db7b",
    storageBucket: "phuic-7db7b.firebasestorage.app",
    messagingSenderId: "657915171663",
    appId: "1:657915171663:web:07caba395aaec597fa2b3a",
    measurementId: "G-7MFCBQ6TEN"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export const DANCERS_COLLECTION = 'dancers';
export const SUIVIS_COLLECTION = 'suivis';
export const ARCHIVES_COLLECTION = 'lineupArchives';

// ---------------------------------------------------------------
// Couleurs de ceintures
// ---------------------------------------------------------------
export const CUIR_COLORS = ['ORANGE', 'JAUNE', 'BLEU', 'ROSE', 'VIOLET'];
export const BEDOUIN_COLORS = ['VERT', 'ROUGE'];

export const COLOR_LABELS = {
    ORANGE: 'Orange', JAUNE: 'Jaune', BLEU: 'Bleu', ROSE: 'Rose', VIOLET: 'Violet',
    VERT: 'Vert', ROUGE: 'Rouge'
};

export const COLOR_CSS = {
    ORANGE: 'var(--circleColor-orange)', JAUNE: 'var(--circleColor-jaune)',
    BLEU: 'var(--circleColor-bleu)', ROSE: 'var(--circleColor-rose)',
    VIOLET: 'var(--circleColor-violet)', VERT: 'var(--circleColor-vert)',
    ROUGE: 'var(--circleColor-rouge)'
};

export function normColor(c) {
    const u = String(c || '').trim().toUpperCase();
    return u === 'VERTE' ? 'VERT' : u;
}

export function colorCss(c) {
    return COLOR_CSS[normColor(c)] || 'var(--circleColor-gray)';
}

export function colorLabel(c) {
    return COLOR_LABELS[normColor(c)] || (c ? String(c) : 'Inconnu');
}

// ---------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------
export function getFirestoreKey(name) {
    return name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function escapeHTML(s) {
    return String(s ?? '').replace(/[&<>"']/g, ch => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
}

export function initialsOf(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase();
}

/** Avatar HTML : photo si disponible, sinon initiales. */
export function avatarHTML(dancer, cls = '') {
    const photo = dancer && dancer.Photo;
    if (photo) {
        return `<span class="avatar ${cls}"><img src="${photo}" alt=""></span>`;
    }
    return `<span class="avatar avatar-empty ${cls}">${escapeHTML(initialsOf(dancer && dancer.Noms))}</span>`;
}

export function formatDateFR(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    if (!y) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function todayISO() {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

export function formatBytes(n) {
    if (n < 1024) return `${n} o`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} Ko`;
    return `${(n / 1024 / 1024).toFixed(1)} Mo`;
}

/** Petite notification en bas de l'écran. */
export function toast(message, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`;
    el.textContent = message;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.remove(), 400);
    }, 3200);
}

// ---------------------------------------------------------------
// Photos de profil : redimensionnées (carré 320px, JPEG) et stockées
// directement dans le document Firestore du danseur (champ Photo).
// ---------------------------------------------------------------
export function resizeImageToDataURL(file, size = 320, quality = 0.85) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            reject(new Error("Ce fichier n'est pas une image."));
            return;
        }
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const side = Math.min(img.naturalWidth, img.naturalHeight);
            const sx = (img.naturalWidth - side) / 2;
            const sy = (img.naturalHeight - side) / 2;
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = size;
            canvas.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, size, size);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Impossible de lire cette image (format non supporté ?)."));
        };
        img.src = url;
    });
}

// ---------------------------------------------------------------
// Archives des line-ups (PDF) — stockés en morceaux dans Firestore
// car la limite d'un document est de 1 Mo.
//   lineupArchives/{id}                 -> métadonnées
//   lineupArchives/{id}/chunks/{0000..} -> morceaux base64
// ---------------------------------------------------------------
const CHUNK_SIZE = 700000;           // caractères base64 par morceau
export const MAX_ARCHIVE_BYTES = 8 * 1024 * 1024;

function readAsDataURL(blob) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(r.error);
        r.readAsDataURL(blob);
    });
}

export async function archiveLineupFile(file, lineupDate) {
    if (file.size > MAX_ARCHIVE_BYTES) {
        throw new Error(`Fichier trop volumineux pour l'archivage (${formatBytes(file.size)}, max ${formatBytes(MAX_ARCHIVE_BYTES)}).`);
    }
    const dataUrl = await readAsDataURL(file);
    const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const parts = [];
    for (let i = 0; i < b64.length; i += CHUNK_SIZE) parts.push(b64.slice(i, i + CHUNK_SIZE));

    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

    // Morceaux d'abord, métadonnées en dernier : une archive visible est toujours complète.
    await Promise.all(parts.map((data, i) =>
        setDoc(doc(db, ARCHIVES_COLLECTION, id, 'chunks', String(i).padStart(4, '0')), { i, data })
    ));
    await setDoc(doc(db, ARCHIVES_COLLECTION, id), {
        fileName: file.name,
        size: file.size,
        mime: file.type || 'application/pdf',
        lineupDate: lineupDate || '',
        uploadedAt: Date.now(),
        chunkCount: parts.length
    });
    return id;
}

export async function listLineupArchives() {
    const snap = await getDocs(collection(db, ARCHIVES_COLLECTION));
    return snap.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .filter(a => a.chunkCount)
        .sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));
}

export async function fetchArchiveBlob(archive) {
    const snap = await getDocs(collection(db, ARCHIVES_COLLECTION, archive.id, 'chunks'));
    const chunks = snap.docs.map(d => d.data()).sort((a, b) => a.i - b.i);
    if (chunks.length !== archive.chunkCount) throw new Error('Archive incomplète.');
    const bin = atob(chunks.map(c => c.data).join(''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: archive.mime || 'application/pdf' });
}

export async function deleteLineupArchive(archive) {
    const snap = await getDocs(collection(db, ARCHIVES_COLLECTION, archive.id, 'chunks'));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    await deleteDoc(doc(db, ARCHIVES_COLLECTION, archive.id));
}

// ---------------------------------------------------------------
// Suivis (changements de ceinture, notes de suivi)
// ---------------------------------------------------------------
export async function createSuivi(data) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    await setDoc(doc(db, SUIVIS_COLLECTION, id), { ...data, createdAt: Date.now() });
    return id;
}

export async function listSuivis(dancerId = null) {
    const ref = collection(db, SUIVIS_COLLECTION);
    const snap = await getDocs(dancerId ? query(ref, where('dancerId', '==', dancerId)) : ref);
    return snap.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
}

export async function deleteSuivi(id) {
    await deleteDoc(doc(db, SUIVIS_COLLECTION, id));
}

export async function loadAllDancers() {
    const snap = await getDocs(collection(db, DANCERS_COLLECTION));
    return snap.docs
        .map(d => ({ ...d.data(), docId: d.id }))
        .filter(d => d.Noms)
        .sort((a, b) => a.Noms.localeCompare(b.Noms));
}

export { doc, getDoc, updateDoc, setDoc, getDocs, collection, deleteDoc };
