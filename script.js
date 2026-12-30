
const KEY = 'rioraWaybillsV1';
const firebaseConfig = {
    apiKey: "AIzaSyBQlDepPA0j_qPOv-I6QyD1uur4jdPyD8s",
    authDomain: "riora-business-manager.firebaseapp.com",
    projectId: "riora-business-manager",
    storageBucket: "riora-business-manager.firebasestorage.app",
    messagingSenderId: "832938321572",
    appId: "1:832938321572:web:fadaec7193006ca4166831",
    measurementId: "G-CYMPXNEFSY"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
db.enablePersistence().catch(() => {});

let waybills = [], used = [], ref = null, stop = null, editing = null;

const fields = [
    'number',
    'date',
    'name',
    'phone',
    'address',
    'phone2',
    'courier',
    'payment',
    'cod',
    'fee',
    'contents',
    'qty',
    'notes'
];

const $ = id => document.getElementById(id);

/* =====================================
   TODAY'S DATE
===================================== */

const today = () => {
    const d = new Date();

    return `${d.getFullYear()}-${String(
        d.getMonth() + 1
    ).padStart(2, '0')}-${String(
        d.getDate()
    ).padStart(2, '0')}`;
};

/* CLOUD DATA */
const read = () => waybills.slice();

function persist() {
    if (!ref) return;
    ref.set({ waybills, used })
        .catch(() => alert('Cloud save failed. Check internet and Firebase rules.'));
}

/* =====================================
   FORMAT MONEY
===================================== */

const money = v => 'Rs. ' +
    (Number(v) || 0).toLocaleString('en-LK', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

/* =====================================
   RANDOM WAYBILL NUMBER
   RANGE: 0500 - 3000
===================================== */

function nextNumber() {
    const taken = new Set([...used, ...waybills.map(w => w.number)]);
    const free = Array.from({ length: 2501 }, (_, i) => 'RIORA-WB-' + String(500 + i).padStart(4, '0'))
        .filter(n => !taken.has(n));
    if (!free.length) { alert('All 4-digit waybill numbers are used.'); return ''; }
    return free[crypto.getRandomValues(new Uint32Array(1))[0] % free.length];
}

/* =====================================
   COLLECT FORM DATA
===================================== */

function collect() {

    return Object.fromEntries(
        fields.map(id => [
            id,
            $(id).value.trim()
        ])
    );

}

/* =====================================
   LIVE WAYBILL PREVIEW
===================================== */

function update() {

    const d = collect();

    const values = {

        pnumber: d.number,

        pdate: d.date,

        pname: d.name || 'Customer Name',

        paddress: d.address || 'Delivery Address',

        pphone: d.phone || '—',

        psecondary: d.phone2
            ? '' + d.phone2
            : '',

        pcourier: d.courier || '—',

        pfee: money(d.fee),

        pcontents: d.contents || '—',

        pqty: d.qty || '1',

        pnotes: d.notes || ''

    };

    for (const [id, val] of Object.entries(values)) {
        $(id).textContent = val;
    }

    $('ppayment').textContent =
        d.payment === 'Prepaid'
            ? 'PREPAID'
            : 'CASH ON DELIVERY';

    $('pcod').textContent =
        d.payment === 'Prepaid'
            ? 'PAID'
            : money(d.cod);

    // Barcode generation removed.
    // Postal barcode sticker area is now
    // handled by HTML and CSS only.

}

/* =====================================
   VALIDATE WAYBILL
===================================== */

function validate() {

    const d = collect();

    if (!d.name || !d.phone || !d.address) {

        alert(
            'Please enter customer name, phone and delivery address.'
        );

        return false;
    }

    if (!/^\d{9,12}$/.test(
        d.phone.replace(/[\s+-]/g, '')
    )) {

        alert(
            'Please enter a valid customer phone number.'
        );

        return false;
    }

    if (
        !Number.isInteger(Number(d.qty)) ||
        Number(d.qty) < 1 ||
        Number(d.cod) < 0 ||
        Number(d.fee) < 0 ||
        !Number.isFinite(Number(d.cod)) ||
        !Number.isFinite(Number(d.fee))
    ) {

        alert(
            'Please enter valid quantity and amounts.'
        );

        return false;
    }

    return true;
}

/* =====================================
   SAVE WAYBILL
===================================== */

function saveWaybill() {

    if (!validate()) {
        return false;
    }

    const d = collect();

    // Another device may have taken this number already
    if (d.number !== editing && waybills.some(x => x.number === d.number)) {
        d.number = $('number').value = nextNumber();
        update();
    }

    const idx = waybills.findIndex(x => x.number === d.number);
    if (idx >= 0) waybills[idx] = d;
    else waybills.unshift(d);

    if (!used.includes(d.number)) used.push(d.number);
    editing = d.number;
    persist();
    renderHistory();
    alert('Waybill saved: ' + d.number);
    return true;
}

/* =====================================
   CREATE NEW WAYBILL
===================================== */

function newWaybill() {

    editing = null;

    fields.forEach(id => {
        $(id).value = '';
    });

    $('number').value = nextNumber();

    $('date').value = today();

    $('payment').value = 'Cash on Delivery';

    $('cod').value = '0';

    $('fee').value = '0';

    $('qty').value = '1';

    update();

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

/* =====================================
   PRINT WAYBILL
===================================== */

function printWaybill() {

    if (!validate()) {
        return;
    }

    update();

    window.print();
}

/* =====================================
   LOAD SAVED WAYBILL
===================================== */

function loadWaybill(number) {

    const d = read().find(
        x => x.number === number
    );

    if (!d) {
        return;
    }

    editing = number;

    fields.forEach(id => {
        $(id).value = d[id] ?? '';
    });

    update();

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

/* =====================================
   DELETE WAYBILL
===================================== */

function deleteWaybill(number) {

    if (!confirm(
        'Delete waybill ' + number + '?'
    )) {
        return;
    }

    waybills = waybills.filter(x => x.number !== number);
    persist();
    renderHistory();
}

/* =====================================
   DISPLAY SAVED WAYBILLS
===================================== */

function renderHistory() {

    const q = $('search').value.toLowerCase();

    const list = $('history');

    list.replaceChildren();

    const filtered = read().filter(
        x => [
            x.number,
            x.name,
            x.phone
        ].some(
            v => String(v || '')
                .toLowerCase()
                .includes(q)
        )
    );

    for (const d of filtered) {

        const row = document.createElement('div');

        row.className = 'historyitem';

        const detail = document.createElement('div');

        const strong = document.createElement('strong');

        const small = document.createElement('small');

        strong.textContent = d.name || 'Unnamed';

        small.textContent =
            `${d.number} · ${d.phone || ''}`;

        detail.append(strong, small);

        const buttons = document.createElement('div');

        const actions = [
            [
                'Open',
                () => loadWaybill(d.number),
                ''
            ],
            [
                'Delete',
                () => deleteWaybill(d.number),
                'danger'
            ]
        ];

        for (const [label, fn, cls] of actions) {

            const b = document.createElement('button');

            b.textContent = label;

            b.className = cls;

            b.onclick = fn;

            buttons.append(b);
        }

        row.append(detail, buttons);

        list.append(row);
    }
}

/* =====================================
   EXPORT BACKUP
===================================== */

const backupText = () => JSON.stringify(
    { version: 1, exportedAt: new Date().toISOString(), waybills, used }, null, 2);

function exportData() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([backupText()], { type: 'application/json' }));
    a.download = `riora-waybills-backup-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* AUTO BACKUP TO LAPTOP FOLDER (Chrome / Edge) */
const idb = (mode, run) => new Promise((res, rej) => {
    const open = indexedDB.open('rioraWaybillBackup', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('s');
    open.onerror = () => rej(open.error);
    open.onsuccess = () => {
        const r = run(open.result.transaction('s', mode).objectStore('s'));
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    };
});

async function backup(ask) {
    try {
        const dir = await idb('readonly', s => s.get('dir'));
        if (!dir) return;
        const opt = { mode: 'readwrite' };
        let state = await dir.queryPermission(opt);
        if (state !== 'granted' && ask) state = await dir.requestPermission(opt);
        if (state !== 'granted') { $('folder').textContent = 'Allow backup folder'; return; }
        for (const name of ['riora-waybills-latest.json', `riora-waybills-backup-${today()}.json`]) {
            const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
            await w.write(backupText());
            await w.close();
        }
        $('folder').textContent = 'Backup on ✓';
    } catch (e) {
        $('folder').textContent = 'Backup failed';
    }
}

async function chooseFolder() {
    if (!window.showDirectoryPicker) return alert('Use Chrome or Edge on a laptop for folder backup.');
    if ($('folder').textContent === 'Allow backup folder') return backup(true);
    try {
        const dir = await showDirectoryPicker({ mode: 'readwrite' });
        await idb('readwrite', s => s.put(dir, 'dir'));
        backup(true);
    } catch (e) { /* cancelled */ }
}

/* =====================================
   IMPORT BACKUP
===================================== */

async function importData(file) {

    if (!file) {
        return;
    }

    try {

        const data = JSON.parse(
            await file.text()
        );

        if (
            !Array.isArray(data.waybills) ||
            data.waybills.some(
                x => !x ||
                typeof x.number !== 'string'
            )
        ) {
            throw Error('Invalid backup');
        }

        if (!confirm(
            'Import will replace existing saved waybills. Continue?'
        )) {
            return;
        }

        waybills = data.waybills;
        used = [...new Set([...used, ...(data.used || []), ...waybills.map(w => w.number)])];
        persist();

        renderHistory();

        newWaybill();

        alert('Backup imported.');

    } catch (e) {

        alert(
            'Invalid backup file or storage unavailable.'
        );

    } finally {

        $('import').value = '';
    }
}

/* =====================================
   INITIALIZE SYSTEM
===================================== */

document.addEventListener(
    'DOMContentLoaded',
    () => {

        fields.forEach(id => {

            $(id).addEventListener(
                'input',
                update
            );

        });

        $('search').addEventListener(
            'input',
            renderHistory
        );

        $('import').addEventListener(
            'change',
            e => importData(e.target.files[0])
        );

        $('folder').onclick = chooseFolder;
        $('logout').onclick = () => auth.signOut();
        $('authform').onsubmit = e => {
            e.preventDefault();
            $('authmsg').textContent = 'Signing in…';
            auth.signInWithEmailAndPassword($('email').value.trim(), $('pass').value)
                .catch(() => { $('authmsg').textContent = 'Sign in failed. Check email, password and internet.'; });
        };

        auth.onAuthStateChanged(user => {
            if (stop) stop();
            stop = ref = null;
            waybills = []; used = [];
            $('auth').hidden = !!user;
            $('authmsg').textContent = '';
            renderHistory();
            if (!user) return;

            ref = db.doc(`users/${user.uid}/privateData/waybills`);
            let first = true;
            stop = ref.onSnapshot(snap => {
                // Never create empty data from an offline cache
                if (!snap.exists && snap.metadata.fromCache) return;
                const data = snap.data() || {};
                waybills = data.waybills || read();
                used = data.used || [];
                if (!snap.exists) {
                    try { waybills = JSON.parse(localStorage.getItem(KEY)) || []; } catch { waybills = []; }
                    used = waybills.map(w => w.number);
                    persist();
                }
                $('status').textContent = 'Live sync on';
                renderHistory();
                if (first) { first = false; newWaybill(); }
                backup(false);
            }, () => { $('status').textContent = 'Sync error'; });
        });

    }
);

/* =====================================
   PHONE: SHARE PDF + FIT LABEL
===================================== */
let pdfFile = null, pdfKey = '';

async function makePdf() {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:-10000px;top:0;width:397px';
    const copy = $('label').cloneNode(true);
    copy.style.cssText = 'width:397px;max-width:none;zoom:1;margin:0';
    box.append(copy);
    document.body.append(box);
    try {
        const canvas = await html2canvas(copy, { scale: 3, backgroundColor: '#ffffff', windowWidth: 800 });
        const pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a6' });
        const k = Math.min(101 / canvas.width, 144 / canvas.height);
        const w = canvas.width * k, h = canvas.height * k;
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (105 - w) / 2, (148 - h) / 2, w, h);
        return new File([pdf.output('blob')], `${$('number').value}.pdf`, { type: 'application/pdf' });
    } finally {
        box.remove();
    }
}

async function shareWaybill() {
    // Laptop: normal print window
    if (!matchMedia('(pointer: coarse)').matches || !navigator.share) return printWaybill();
    if (!validate()) return;
    update();
    const button = $('share');
    try {
        const key = JSON.stringify(collect());
        if (key !== pdfKey) {
            button.textContent = 'Making PDF…';
            pdfFile = await makePdf();
            pdfKey = key;
        }
        if (!navigator.canShare || !navigator.canShare({ files: [pdfFile] })) return printWaybill();
        await navigator.share({ files: [pdfFile], title: pdfFile.name });
        button.textContent = 'Share / Save PDF';
    } catch (e) {
        if (e.name === 'NotAllowedError') { button.textContent = 'PDF ready: tap to share'; return; }
        button.textContent = 'Share / Save PDF';
        if (e.name !== 'AbortError') alert('Could not make the PDF. Check internet and try again.');
    }
}

function fitLabel() {
    const label = $('label');
    label.style.zoom = 1;
    if (innerWidth > 550) return;
    const box = label.parentElement, s = getComputedStyle(box);
    const room = box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    label.style.maxWidth = 'none';
    label.style.zoom = Math.min(1, room / label.offsetWidth);
}

addEventListener('resize', fitLabel);
document.addEventListener('DOMContentLoaded', () => {
    if (matchMedia('(pointer: coarse)').matches) $('share').textContent = 'Share / Save PDF';
    fitLabel();
});
