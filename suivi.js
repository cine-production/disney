// suivi.js — page Suivi : changements de ceinture (visuel) + line-ups archivés
import {
    db, doc, updateDoc, CUIR_COLORS, BEDOUIN_COLORS, colorCss, colorLabel, normColor, escapeHTML, avatarHTML,
    formatDateFR, todayISO, formatBytes, toast, loadAllDancers, listSuivis, createSuivi, deleteSuivi,
    listLineupArchives, fetchArchiveBlob, deleteLineupArchive, DANCERS_COLLECTION
} from './common.js';

let dancers = [];
let suivis = [];
let archives = [];
let typeFilter = 'all';
let dancerFilterId = null;

// état du formulaire
let formType = 'cuir';
let pickedId = null;
let toColor = null;

const $ = (id) => document.getElementById(id);
const dancerById = (id) => dancers.find(d => d.docId === id);

// ---------------------------------------------------------------
// Rendu des suivis
// ---------------------------------------------------------------
function typeLabel(t) {
    return t === 'cuir' ? 'Ceinture cuir' : t === 'bedouin' ? 'Ceinture bedouin' : 'Note de suivi';
}

function suiviCardHTML(s, i) {
    const d = dancerById(s.dancerId) || { Noms: s.dancerName, Photo: '' };
    const delay = Math.min(i, 12) * 50;
    let visual;
    if (s.type === 'note') {
        visual = `<div class="note-visual">📝</div>`;
    } else {
        visual = `
        <div class="belt-change" style="--from:${colorCss(s.from)};--to:${colorCss(s.to)}">
            <div class="belt-col"><span class="belt-big"></span><small>${escapeHTML(colorLabel(s.from))}</small></div>
            <svg class="belt-arrow" viewBox="0 0 60 24" aria-hidden="true"><path d="M2 12h50m-10-9 10 9-10 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <div class="belt-col"><span class="belt-big to"><i class="spark">✦</i></span><small><strong>${escapeHTML(colorLabel(s.to))}</strong></small></div>
        </div>`;
    }
    const tint = s.type === 'note' ? 'var(--circleColor-marron)' : colorCss(s.to);
    return `
    <article class="suivi-card" style="--tint:${tint};animation-delay:${delay}ms">
        <div class="suivi-head">
            ${avatarHTML(d, 'avatar-md')}
            <div class="suivi-who">
                <strong>${escapeHTML(s.dancerName || d.Noms)}</strong>
                <span>${typeLabel(s.type)} · ${formatDateFR(s.date)}</span>
            </div>
            <button class="icon-btn suivi-delete" data-id="${s.id}" title="Supprimer ce suivi">&times;</button>
        </div>
        ${visual}
        ${s.comment ? `<p class="suivi-comment">${escapeHTML(s.comment)}</p>` : ''}
    </article>`;
}

function renderSuivis() {
    const q = $('suiviSearch').value.trim().toLowerCase();
    const list = suivis.filter(s =>
        (typeFilter === 'all' || s.type === typeFilter) &&
        (!dancerFilterId || s.dancerId === dancerFilterId) &&
        (!q || (s.dancerName || '').toLowerCase().includes(q))
    );

    // stats (sur l'ensemble)
    const month = todayISO().slice(0, 7);
    $('statTotal').textContent = suivis.length;
    $('statMonth').textContent = suivis.filter(s => (s.date || '').startsWith(month)).length;
    $('statDancers').textContent = new Set(suivis.map(s => s.dancerId)).size;

    const feed = $('suiviFeed');
    if (!list.length) {
        feed.innerHTML = `<div class="empty-state"><div class="empty-ico">🎯</div>
            <p>${suivis.length ? 'Aucun suivi ne correspond à ce filtre.' : 'Aucun suivi pour le moment.<br>Créez le premier avec « Nouveau suivi ».'}</p></div>`;
        return;
    }

    // regroupement par mois
    let html = '', lastMonth = '', i = 0;
    for (const s of list) {
        const m = (s.date || '').slice(0, 7);
        if (m !== lastMonth) {
            lastMonth = m;
            const [y, mo] = m.split('-').map(Number);
            const label = y ? new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : 'Sans date';
            html += `<h4 class="month-sep"><span>${label}</span></h4>`;
        }
        html += suiviCardHTML(s, i++);
    }
    feed.innerHTML = html;
}

function renderDancerFilterChip() {
    const el = $('dancerFilterChip');
    const d = dancerFilterId && dancerById(dancerFilterId);
    el.hidden = !d;
    if (d) el.innerHTML = `${avatarHTML(d, 'avatar-sm')}<span>${escapeHTML(d.Noms)}</span><button type="button" id="clearDancerFilter" aria-label="Retirer le filtre">&times;</button>`;
}

// ---------------------------------------------------------------
// Archives de line-ups
// ---------------------------------------------------------------
function renderArchives() {
    const box = $('archiveList');
    if (!archives.length) {
        box.innerHTML = `<div class="empty-state"><div class="empty-ico">📄</div>
            <p>Aucun line-up archivé.<br>Importez un PDF depuis la page « Line-up » : il apparaîtra ici.</p></div>`;
        return;
    }
    box.innerHTML = archives.map(a => `
        <div class="archive-item" data-id="${a.id}">
            <div class="archive-ico">PDF</div>
            <div class="archive-info">
                <strong>${a.lineupDate ? 'Line-up du ' + escapeHTML(a.lineupDate) : 'Line-up (date inconnue)'}</strong>
                <span title="${escapeHTML(a.fileName)}">${escapeHTML(a.fileName)}</span>
                <small>Importé le ${new Date(a.uploadedAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })} · ${formatBytes(a.size)}</small>
            </div>
            <div class="archive-actions">
                <button class="archive-btn" data-act="open">Ouvrir</button>
                <button class="archive-btn" data-act="download">Télécharger</button>
                <button class="archive-btn danger" data-act="delete">Supprimer</button>
            </div>
        </div>`).join('');
}

async function handleArchiveClick(e) {
    const btn = e.target.closest('.archive-btn');
    if (!btn) return;
    const a = archives.find(x => x.id === btn.closest('.archive-item').dataset.id);
    if (!a) return;
    try {
        if (btn.dataset.act === 'delete') {
            if (!confirm(`Supprimer définitivement « ${a.fileName} » ?`)) return;
            await deleteLineupArchive(a);
            archives = archives.filter(x => x.id !== a.id);
            renderArchives();
            return;
        }
        btn.disabled = true;
        const blob = await fetchArchiveBlob(a);
        const url = URL.createObjectURL(blob);
        if (btn.dataset.act === 'open') {
            window.open(url, '_blank');
        } else {
            const link = document.createElement('a');
            link.href = url; link.download = a.fileName;
            document.body.appendChild(link); link.click(); link.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        btn.disabled = false;
    } catch (err) {
        console.error(err);
        btn.disabled = false;
        alert(`Erreur : ${err.message}`);
    }
}

// ---------------------------------------------------------------
// Formulaire nouveau suivi
// ---------------------------------------------------------------
function renderPicker() {
    const q = $('pickerSearch').value.trim().toLowerCase();
    const list = dancers.filter(d => !q || d.Noms.toLowerCase().includes(q)).slice(0, 60);
    $('pickerList').innerHTML = list.length
        ? list.map(d => `<li data-id="${d.docId}">${avatarHTML(d, 'avatar-sm')}<span>${escapeHTML(d.Noms)}</span>
            <i class="dot" style="background:${colorCss(d.CeintureCuir)}"></i><i class="dot" style="background:${colorCss(d.CeintureBedouin)}"></i></li>`).join('')
        : '<li class="empty-hint">Aucun résultat</li>';
}

function currentBelt(d) {
    return normColor(formType === 'cuir' ? d.CeintureCuir : d.CeintureBedouin);
}

function renderPicked() {
    const d = pickedId && dancerById(pickedId);
    $('pickedDancer').hidden = !d;
    $('pickerBox').hidden = !!d;
    if (d) {
        $('pickedDancer').innerHTML = `${avatarHTML(d, 'avatar-md')}<div><strong>${escapeHTML(d.Noms)}</strong>
            <small>Cuir : ${colorLabel(d.CeintureCuir)} · Bedouin : ${colorLabel(d.CeintureBedouin)}</small></div>
            <button type="button" class="link-btn" id="changePicked">Changer</button>`;
    }
    renderBelt();
}

function renderBelt() {
    const isBelt = formType !== 'note';
    const d = pickedId && dancerById(pickedId);
    $('beltSection').hidden = !isBelt || !d;
    $('commentLabel').textContent = isBelt ? 'Commentaire (facultatif)' : 'Note de suivi';
    $('suiviComment').required = !isBelt;
    if (!isBelt || !d) return;

    const options = formType === 'cuir' ? CUIR_COLORS : BEDOUIN_COLORS;
    const from = currentBelt(d);
    if (toColor === from) toColor = null;

    $('fromDot').style.background = colorCss(from);
    $('fromLabel').textContent = colorLabel(from);
    $('toDot').style.background = toColor ? colorCss(toColor) : 'transparent';
    $('toDot').classList.toggle('placeholder', !toColor);
    $('toLabel').textContent = toColor ? colorLabel(toColor) : 'À choisir';
    $('swatches').innerHTML = options.filter(c => c !== from).map(c => `
        <button type="button" class="swatch ${c === toColor ? 'selected' : ''}" data-color="${c}" style="--c:${colorCss(c)}">
            <span></span><em>${colorLabel(c)}</em></button>`).join('');
}

function openForm(preId = null) {
    formType = 'cuir';
    pickedId = preId;
    toColor = null;
    $('suiviForm').reset();
    $('suiviDate').value = todayISO();
    $('pickerSearch').value = '';
    $('applyToDancer').checked = true;
    document.querySelectorAll('#typeSeg .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.type === 'cuir'));
    renderPicker();
    renderPicked();
    $('suiviDialog').showModal();
}

async function submitForm(e) {
    e.preventDefault();
    const d = pickedId && dancerById(pickedId);
    if (!d) { alert('Choisissez une personne.'); return; }
    const isBelt = formType !== 'note';
    if (isBelt && !toColor) { alert('Choisissez la nouvelle couleur de ceinture.'); return; }

    const data = {
        dancerId: d.docId, dancerName: d.Noms, type: formType,
        date: $('suiviDate').value, comment: $('suiviComment').value.trim()
    };
    if (isBelt) { data.from = currentBelt(d); data.to = toColor; }

    const saveBtn = $('suiviSave');
    saveBtn.disabled = true;
    try {
        await createSuivi(data);
        if (isBelt && $('applyToDancer').checked) {
            const field = formType === 'cuir' ? 'CeintureCuir' : 'CeintureBedouin';
            await updateDoc(doc(db, DANCERS_COLLECTION, d.docId), { [field]: toColor });
            d[field] = toColor;
        }
        $('suiviDialog').close();
        suivis = await listSuivis();
        renderSuivis();
        if (isBelt) celebrate(d, data); else toast('Suivi enregistré');
    } catch (err) {
        console.error(err);
        alert(`Erreur lors de l'enregistrement : ${err.message}`);
    } finally {
        saveBtn.disabled = false;
    }
}

// ---------------------------------------------------------------
// Animation de célébration
// ---------------------------------------------------------------
function celebrate(d, s) {
    const box = $('celebrate');
    box.hidden = false;
    box.innerHTML = `
        <div class="celebrate-card" style="--from:${colorCss(s.from)};--to:${colorCss(s.to)}">
            ${avatarHTML(d, 'avatar-lg')}
            <h3>${escapeHTML(d.Noms)}</h3>
            <div class="belt-change">
                <div class="belt-col"><span class="belt-big"></span><small>${colorLabel(s.from)}</small></div>
                <svg class="belt-arrow" viewBox="0 0 60 24"><path d="M2 12h50m-10-9 10 9-10 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
                <div class="belt-col"><span class="belt-big to"><i class="spark">✦</i></span><small><strong>${colorLabel(s.to)}</strong></small></div>
            </div>
            <p>Ceinture ${s.type === 'cuir' ? 'cuir' : 'bedouin'} mise à jour !</p>
        </div>`;
    const colors = [colorCss(s.to), colorCss(s.from), '#ffde58', '#ffa0e1', '#70a0ef'];
    for (let i = 0; i < 60; i++) {
        const c = document.createElement('i');
        c.className = 'confetti';
        c.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};` +
            `animation-delay:${Math.random() * 0.6}s;animation-duration:${1.8 + Math.random() * 1.4}s;` +
            `transform:rotate(${Math.random() * 360}deg)`;
        box.appendChild(c);
    }
    const close = () => { box.hidden = true; box.innerHTML = ''; };
    box.onclick = close;
    clearTimeout(celebrate.t);
    celebrate.t = setTimeout(close, 3600);
}

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
function switchTab(name) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    $('panel-suivis').hidden = name !== 'suivis';
    $('panel-archives').hidden = name !== 'archives';
    $('newSuiviButton').parentElement.style.display = name === 'suivis' ? '' : 'none';
}

document.addEventListener('DOMContentLoaded', async () => {
    document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));

    $('typeChips').addEventListener('click', (e) => {
        const b = e.target.closest('.chip'); if (!b) return;
        typeFilter = b.dataset.type;
        document.querySelectorAll('#typeChips .chip').forEach(c => c.classList.toggle('active', c === b));
        renderSuivis();
    });
    $('suiviSearch').addEventListener('input', renderSuivis);
    $('dancerFilterChip').addEventListener('click', (e) => {
        if (e.target.closest('#clearDancerFilter')) { dancerFilterId = null; renderDancerFilterChip(); renderSuivis(); }
    });

    $('suiviFeed').addEventListener('click', async (e) => {
        const b = e.target.closest('.suivi-delete'); if (!b) return;
        if (!confirm('Supprimer ce suivi ? (la ceinture de la personne ne sera pas modifiée)')) return;
        try {
            await deleteSuivi(b.dataset.id);
            suivis = suivis.filter(s => s.id !== b.dataset.id);
            renderSuivis();
        } catch (err) { alert(`Erreur : ${err.message}`); }
    });

    $('archiveList').addEventListener('click', handleArchiveClick);

    // formulaire
    $('newSuiviButton').addEventListener('click', () => openForm(dancerFilterId));
    $('suiviCancel').addEventListener('click', () => $('suiviDialog').close());
    $('suiviForm').addEventListener('submit', submitForm);
    $('typeSeg').addEventListener('click', (e) => {
        const b = e.target.closest('.seg-btn'); if (!b) return;
        formType = b.dataset.type; toColor = null;
        document.querySelectorAll('#typeSeg .seg-btn').forEach(x => x.classList.toggle('active', x === b));
        renderBelt();
    });
    $('pickerSearch').addEventListener('input', renderPicker);
    $('pickerList').addEventListener('click', (e) => {
        const li = e.target.closest('li[data-id]'); if (!li) return;
        pickedId = li.dataset.id; toColor = null; renderPicked();
    });
    $('pickedDancer').addEventListener('click', (e) => {
        if (e.target.closest('#changePicked')) { pickedId = null; toColor = null; renderPicked(); $('pickerSearch').focus(); }
    });
    $('swatches').addEventListener('click', (e) => {
        const b = e.target.closest('.swatch'); if (!b) return;
        toColor = b.dataset.color; renderBelt();
    });

    $('suiviFeed').innerHTML = '<div class="empty-state"><p>Chargement…</p></div>';
    $('archiveList').innerHTML = '<div class="empty-state"><p>Chargement…</p></div>';

    const [dRes, sRes, aRes] = await Promise.allSettled([loadAllDancers(), listSuivis(), listLineupArchives()]);
    dancers = dRes.status === 'fulfilled' ? dRes.value : [];
    suivis = sRes.status === 'fulfilled' ? sRes.value : [];
    archives = aRes.status === 'fulfilled' ? aRes.value : [];
    [dRes, sRes, aRes].forEach(r => r.status === 'rejected' && console.error(r.reason));
    if (sRes.status === 'rejected' || aRes.status === 'rejected') {
        toast("Lecture Firebase impossible : vérifiez les règles Firestore (collections 'suivis' et 'lineupArchives').", 'err');
    }

    const pre = new URLSearchParams(location.search).get('dancer');
    if (pre && dancerById(pre)) dancerFilterId = pre;

    renderDancerFilterChip();
    renderSuivis();
    renderArchives();
});
