/* ============================================================
   Management Inventory Dashboard — Application Logic v2
   Redesigned to match reference dashboard layout
   ============================================================ */

(function () {
  'use strict';

  // ── Constants ──
  const DB_NAME = 'InventoryDashboardDB';
  const DB_VERSION = 6;
  const STORES = { 
    sales: 'salesDetail', 
    stock: 'stockSiteDetail', 
    performance: 'prodPerformance', 
    warehouse: 'stockWarehouse', 
    images: 'productImages',
    targets: 'salesTargets',
    intransit: 'intransitDetail',
    history: 'importHistory',
    users: 'userAccounts',
    abcxyz: 'abcXyzData',
    master: 'master_article'
  };

  const SALES_COLUMNS = [
    'Site', 'Site Name', 'Calendar Year-Month', 'CompanyCode', 'Dist Channel', 
    'Brand', 'Sub Brand ID', 'MGH Lvl 3', 'MGH Lvl 4', 'Prod_Classification', 
    'Product Type', 'Product Story', 'Color', 'Size', 'SKU', 'Article', 
    'Article Name', 'Create Status', 'Sales Qty', 'Sales Value', 'Discount Value',
    'Sales Value Kurs', 'Discount Value Kurs'
  ];

  const STOCK_COLUMNS = [
    'Site', 'Site Name', 'Calendar Year-Month', 'CompanyCode', 'Dist Channel', 
    'Brand', 'Sub Brand ID', 'MGH Lvl 3', 'MGH Lvl 4', 'Prod_Classification', 
    'Product Type', 'Product Story', 'Color', 'Size', 'SKU', 'Article', 
    'Article Name', 'Create Status', 'Stock Qty', 'Stock Value', 'Stock Value Kurs'
  ];

  const PERFORMANCE_COLUMNS = [
    'Calendar Year-Month', 'CompanyCode', 'Site', 'Site Name', 'Distribution Channel', 
    'Brand', 'Sub Brand ID', 'MGH Lvl 3', 'MGH Lvl 4', 'Product_Classification', 
    'Product Type', 'SKU', 'SKU Name', 'LAKU SEKALI', 'LAKU', 'CUKUP LAKU', 
    'SLOW MOVING', 'DEAD STOCK', 'DISCOUNTINUE', 'STATEMENT', 'NATIONAL PROMO', 'TOTAL'
  ];

  const WAREHOUSE_COLUMNS = [
    'Brand', 'SKU', 'Prod_Classification', 'Merchandise Category', 'Old Article Number', 
    'Article', 'Article Name', 'Code', 'Description', 'Product Type', 'Gender', 
    'Article Price', 'Stock Qty', 'Minimum Qty per Pack', 'Unit', 'Group', 
    'MGH Lvl 2', 'MGH Lvl 3', 'Product Story', 'Activity', 'Creation Status'
  ];

  const IMAGE_COLUMNS = ['Article', 'SKU', 'SKU Name', 'Link Product'];

  const TARGET_COLUMNS = [
    'Calendar Year-Month', 'CompanyCode', 'Dist Channel', 'Site', 'Site Name', 'Target Sales', 'Target Sales Kurs'
  ];

  const INTRANSIT_COLUMNS = [
    'Released Date', 'Article No', 'Article Description', 'Lv 03 - Description', 'Lv 04 - Description', 
    'Brand Name', 'Ship To', 'Ship To Party Name', 'Order Quantity', 'GI Quantity', 
    'GI Posting date', 'GR Quantity', 'GR Posting date', 'Prod Classification', 'Price', 
    'Total Value Order', 'Total Value GI', 'Total Value GR', 'Intransit Qty', 'Intransit Value', 
    'Year Month Order', 'Year Month GI', 'Year Month GR', 'Weeknumb'
  ];

  const ABCXYZ_COLUMNS = [
    'CompanyCode', 'Site', 'Prod Classification', 'Brand', 'MGH Lvl 3', 'MGH Lvl 4', 
    'SKU', 'SKU Name', 'Jan-25', 'Feb-25', 'Mar-25', 'Apr-25', 'May-25', 'Jun-25', 
    'Jul-25', 'Aug-25', 'Sep-25', 'Oct-25', 'Nov-25', 'Dec-25', 'Total Sales Qty', 
    'Total Sales Value', 'Avg Sales Qty', 'Contribution', 'Acummulation Contribution', 
    'ABC', 'STDEV', 'CV', 'XYZ', 'ABC XYZ', 'Flagging'
  ];

  const COLORS = [
    '#3b82f6','#06b6d4','#10b981','#f59e0b','#f43f5e','#8b5cf6',
    '#38bdf8','#f97316','#ec4899','#14b8a6','#eab308','#6366f1',
    '#22d3ee','#34d399','#fb923c','#ef4444','#a78bfa','#64748b'
  ];

  // ── State ──
  let db = null;
  let salesData = [];
  let stockData = [];
  let performanceData = [];
  let warehouseData = [];
  let productImagesData = [];
  let targetSalesData = [];
  let intransitData = [];
  let abcxyzData = [];
  let masterData = [];
  let importHistoryData = [];
  let charts = {};
  let topArtMode = 'value'; // 'value' or 'qty'
  let topArtLimit = 10;
  let stockTableSort = { key: 'Stock Value', dir: 'desc' };
  let abcxyzTableSort = { key: 'Total Sales Value', dir: 'desc' };

  // ── Helpers ──
  function formatCurrency(val) {
    if (!val && val !== 0) return 'Rp 0';
    const v = Number(val);
    if (isNaN(v)) return 'Rp 0';
    const abs = Math.abs(v);
    if (abs >= 1e12) return 'Rp ' + (v / 1e12).toFixed(2) + ' T';
    if (abs >= 1e9) return 'Rp ' + (v / 1e9).toFixed(2) + ' B';
    if (abs >= 1e6) return 'Rp ' + (v / 1e6).toFixed(2) + ' M';
    if (abs >= 1e3) return 'Rp ' + (v / 1e3).toFixed(1) + ' K';
    return 'Rp ' + v.toLocaleString('id-ID');
  }

  function formatCompact(val) {
    if (!val && val !== 0) return '0';
    const v = Number(val);
    if (isNaN(v)) return '0';
    const abs = Math.abs(v);
    if (abs >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return v.toLocaleString('id-ID');
  }

  function formatNumber(val) {
    if (!val && val !== 0) return '0';
    return Number(val).toLocaleString('id-ID');
  }

  function setKPITooltip(id, rawValue, isCurrency = false) {
    const el = document.getElementById(id);
    if (!el) return;
    const formatted = isCurrency ? 
      'Rp ' + Number(rawValue).toLocaleString('id-ID') : 
      Number(rawValue).toLocaleString('id-ID');
    el.setAttribute('data-tooltip', formatted);
  }

  function parseNum(val) {
    if (val === null || val === undefined || val === '') return 0;
    const n = typeof val === 'string' ? parseFloat(val.replace(/[^0-9.\-]/g, '')) : Number(val);
    return isNaN(n) ? 0 : n;
  }

  function normalizePeriod(raw) {
    if (!raw) return '';
    let d;
    if (raw instanceof Date && !isNaN(raw)) {
      d = raw;
    } else {
      let s = String(raw).trim();
      if (/^\d{5}$/.test(s)) {
        d = new Date((parseInt(s) - 25569) * 86400 * 1000);
      } else if (/^\d{4}[-\/]\d{1,2}$/.test(s)) {
        const parts = s.replace('-', '/').split('/');
        return parts[0] + '/' + parts[1].padStart(2, '0');
      } else if (/^\d{1,2}[-\/]\d{4}$/.test(s)) {
        const parts = s.replace('-', '/').split('/');
        return parts[1] + '/' + parts[0].padStart(2, '0');
      } else if (/^\d{6}$/.test(s)) {
        return s.slice(0, 4) + '/' + s.slice(4);
      } else if (s.length > 8 && !isNaN(Date.parse(s))) {
        d = new Date(Date.parse(s));
      } else {
        return s;
      }
    }
    if (d && !isNaN(d)) {
      return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0');
    }
    return String(raw);
  }

  function groupBy(arr, keyFn) {
    const map = {};
    arr.forEach(item => {
      const key = keyFn(item) || 'Unknown';
      if (!map[key]) map[key] = [];
      map[key].push(item);
    });
    return map;
  }

  function sumBy(arr, field) {
    return arr.reduce((acc, item) => acc + parseNum(item[field]), 0);
  }

  function uniqueValues(arr, field) {
    const set = new Set();
    arr.forEach(item => { if (item[field]) set.add(String(item[field]).trim()); });
    return [...set].sort();
  }

  function getProductImage(sku) {
    if (!sku || !productImagesData.length) return null;
    const match = productImagesData.find(d => String(d.SKU).trim() === String(sku).trim());
    return match ? match['Link Product'] : null;
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const icons = {
      success: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      error: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type]||''}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(24px)';
      toast.style.transition = '0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  function openModal(id) {
    document.getElementById(id)?.classList.add('active');
  }
  function closeModal(id) {
    document.getElementById(id)?.classList.remove('active');
  }

  function showProductDetail(sku, name) {
    if (!sku) return;
    
    // respect global filters
    const allFilteredSales = getGlobalFilteredData('sales');
    const allFilteredStock = getGlobalFilteredData('stock');
    const allFilteredPerf  = getGlobalFilteredData('performance');

    const sData = allFilteredSales.filter(d => String(d.SKU) === String(sku));
    const kData = allFilteredStock.filter(d => String(d.SKU) === String(sku));
    const pData = allFilteredPerf.filter(d => String(d.SKU) === String(sku));
    
    if (sData.length === 0 && kData.length === 0 && pData.length === 0) {
      showToast('No data matching active filters for this item.', 'info');
      return;
    }

    const item = sData[0] || kData[0];
    document.getElementById('modal-product-name').textContent = name || item['Article Name'] || 'Unknown Product';
    document.getElementById('modal-product-sku').textContent = `SKU: ${sku}`;
    
    // Image
    const img = getProductImage(sku);
    document.getElementById('modal-product-img').innerHTML = img ? 
      `<img src="${img}" style="width:100%;height:100%;object-fit:cover;">` : 
      `<div class="rank-img-placeholder" style="width:100%;height:100%;"></div>`;
    
    // Meta
    const metaEl = document.getElementById('modal-product-meta');
    const metas = [
      { l: 'Brand', v: item['Brand'] },
      { l: 'Category', v: item['MGH Lvl 3'] },
      { l: 'Product Type', v: item['Product Type'] },
      { l: 'Story', v: item['Product Story'] },
      { l: 'Color', v: item['Color'] },
      { l: 'Status', v: item['Create Status'] || item['Creation Status'] }
    ];
    metaEl.innerHTML = metas.map(m => `
      <div class="meta-item">
        <span class="meta-label">${m.l}</span>
        <span class="meta-value">${m.v || '-'}</span>
      </div>
    `).join('');

    // Chart
    const allP = [...new Set([...sData.map(d=>d['Calendar Year-Month']), ...kData.map(d=>d['Calendar Year-Month'])])].sort();
    const sByP = groupBy(sData, d => d['Calendar Year-Month']);
    const kByP = groupBy(kData, d => d['Calendar Year-Month']);

    createChart('chart-product-detail', {
      type: 'line',
      data: {
        labels: allP,
        datasets: [
          {
            label: 'Sales Qty',
            data: allP.map(p => sumBy(sByP[p] || [], 'Sales Qty')),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.1)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y'
          },
          {
            label: 'Stock Qty',
            data: allP.map(p => sumBy(kByP[p] || [], 'Stock Qty')),
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245,158,11,0.05)',
            tension: 0.4,
            fill: true,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        scales: {
          y: { type: 'linear', display: true, position: 'left', grid: { color: 'rgba(255,255,255,0.03)' }, title: { display: true, text: 'Sales Qty', font: { size: 10 } } },
          y1: { type: 'linear', display: true, position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'Stock Qty', font: { size: 10 } } }
        }
      }
    });

    // Channel Performance & Status Detail
    const chanC = document.getElementById('modal-product-channels');
    const pByChan = groupBy(pData, d => d['Distribution Channel'] || d['Dist Channel'] || 'Other');
    
    const chanGrp = groupBy(sData, d => d['Dist Channel'] || d['Distribution Channel'] || 'Other');
    const chanList = Object.entries(chanGrp).map(([n, rows]) => {
      const salesVal = sumBy(rows, 'Sales Value');
      const pRows = pByChan[n] || [];
      const statusKeys = ['LAKU SEKALI', 'LAKU', 'CUKUP LAKU', 'SLOW MOVING', 'DEAD STOCK', 'DISCOUNTINUE', 'STATEMENT', 'NATIONAL PROMO'];
      
      // Map statuses per period for this channel
      const stats = [];
      pRows.forEach(pr => {
        const period = pr['Calendar Year-Month'] || 'Unknown';
        statusKeys.forEach(k => {
          const val = Number(pr[k]);
          if (val > 0) {
            stats.push({ name: k, period, val });
          }
        });
      });
      // Sort stats by period descending
      stats.sort((a,b) => b.period.localeCompare(a.period));
      
      return { name: n, val: salesVal, stats };
    });

    chanC.innerHTML = chanList.length > 0 ? 
      chanList.map(c => `
        <div class="channel-group-card">
          <div class="channel-main-info">
            <span class="channel-name">${c.name}</span>
            <span class="channel-value">${formatCurrency(c.val)}</span>
          </div>
          <div class="channel-status-pills">
            ${c.stats.map(s => {
              let cls = '';
              if (['LAKU SEKALI', 'LAKU', 'CUKUP LAKU', 'STATEMENT'].includes(s.name)) cls = 'status-positive';
              else if (['SLOW MOVING', 'NATIONAL PROMO'].includes(s.name)) cls = 'status-warning';
              else cls = 'status-negative';
              return `<span class="mini-status-pill ${cls}">${s.name} (${s.period}): ${formatNumber(s.val)}</span>`;
            }).join('') || '<span style="font-size:0.65rem; color:var(--text-muted); padding-left:4px;">No specific performance data</span>'}
          </div>
        </div>
      `).join('') :
      '<div style="font-size:0.75rem; color:var(--text-muted); opacity:0.6; padding:10px;">No performance/sales data by channel.</div>';

    // Hide separate status mix section as it's now integrated
    const statMixSection = document.getElementById('modal-product-status-mix')?.closest('.detail-section');
    if (statMixSection) statMixSection.style.display = 'none';

    openModal('modal-product');
  }

  // ── Firebase Realtime Database ──
  const firebaseConfig = {
    apiKey: "AIzaSyBHDB8n2udU3_Exy8lvVSH8AhbRdNEvrpI",
    authDomain: "empi-monitoring-dashboard.firebaseapp.com",
    projectId: "empi-monitoring-dashboard",
    storageBucket: "empi-monitoring-dashboard.firebasestorage.app",
    messagingSenderId: "722773899081",
    appId: "1:722773899081:web:df565493f5a3159d968c98",
    measurementId: "G-04B3C9L8V0"
  };

  if(!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  let fbDb;
  try {
    fbDb = firebase.database();
  } catch (e) {
    console.error("Firebase DB init error", e);
  }

  // ── Smart Caching Layer ──
  const LocalCache = {
    db: null,
    init() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open('EigerSmartCache', 1);
        req.onupgradeneeded = (e) => {
          const idb = e.target.result;
          Object.values(STORES).forEach(store => {
            if(!idb.objectStoreNames.contains(store)) idb.createObjectStore(store, { keyPath: 'id' });
          });
        };
        req.onsuccess = (e) => { this.db = e.target.result; resolve(); };
        req.onerror = reject;
      });
    },
    async setAll(store, items) {
      if(!this.db) await this.init();
      return new Promise((resolve, reject) => {
        const trx = this.db.transaction(store, 'readwrite');
        const os = trx.objectStore(store);
        os.clear();
        items.forEach(i => os.add(i));
        trx.oncomplete = resolve;
        trx.onerror = reject;
      });
    },
    async getAll(store) {
      if(!this.db) await this.init();
      return new Promise((resolve, reject) => {
        const req = this.db.transaction(store, 'readonly').objectStore(store).getAll();
        req.onsuccess = (e) => resolve(e.target.result || []);
        req.onerror = reject;
      });
    }
  };

  async function setCloudTimestamp() {
    try {
      const ts = Date.now();
      await fbDb.ref('_metadata/lastUpdated').set(ts);
    } catch(e) { console.error('Cache sync error', e); }
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      fbDb.ref(STORES.users).once('value', snapshot => {
        if (!snapshot.exists() || Object.keys(snapshot.val() || {}).length === 0) {
          const newRef = fbDb.ref(STORES.users).push();
          newRef.set({ id: newRef.key, username: 'admin', password: 'admin123', companyCode: 'ALL', isDefault: true, role: 'admin' })
            .then(resolve).catch(reject);
        } else {
          resolve();
        }
      }, reject);
    });
  }

  function dbGetAll(store) {
    return new Promise((res, rej) => {
      fbDb.ref(store).once('value', snap => {
        const val = snap.val();
        if(!val) return res([]);
        res(Object.keys(val).map(k => ({...val[k], id: k})));
      }, rej);
    });
  }

  async function dbClear(store) {
    await fbDb.ref(store).remove();
    await setCloudTimestamp();
  }

  async function dbAdd(store, data) {
    const newRef = fbDb.ref(store).push();
    const payload = {...data, id: newRef.key};
    await newRef.set(payload);
    await setCloudTimestamp();
    return payload;
  }

  async function dbPut(store, data) {
    if(!data.id) return await dbAdd(store, data);
    await fbDb.ref(`${store}/${data.id}`).update(data);
    await setCloudTimestamp();
    return data;
  }

  async function dbDelete(store, id) {
    await fbDb.ref(`${store}/${id}`).remove();
    await setCloudTimestamp();
  }

  async function dbPutBatch(store, items, progressCallback) {
    const chunkSize = 1500;
    for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const updates = {};
        chunk.forEach(item => {
           let key = item.id;
           if(!key) {
               key = fbDb.ref(store).push().key;
               item.id = key;
           }
           updates[key] = item;
        });
        await fbDb.ref(store).update(updates);
        if(progressCallback) progressCallback(Math.min(i + chunkSize, items.length), items.length);
    }
    await setCloudTimestamp();
  }

  async function dbDeleteByPeriod(store, periods) {
    const all = await dbGetAll(store);
    const updates = {};
    all.forEach(item => {
      if (periods.includes(item['Calendar Year-Month'])) updates[item.id] = null;
    });
    if (Object.keys(updates).length > 0) {
      await fbDb.ref(store).update(updates);
      await setCloudTimestamp();
    }
  }

  async function dbDeleteByImportId(store, importId) {
    const all = await dbGetAll(store);
    const updates = {};
    all.forEach(item => {
      if (item.importId === importId) updates[item.id] = null;
    });
    if (Object.keys(updates).length > 0) {
      await fbDb.ref(store).update(updates);
      await setCloudTimestamp();
    }
  }

  // ── File Parsing ──
  function parseFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const wb = XLSX.read(data, { type: 'array', cellDates: true });
          const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
          // Sanitize keys for Firebase RTDB
          const sanitized = json.map(row => {
            const newRow = {};
            for (let key in row) {
              const safeKey = key.replace(/[\.\#\$\/\[\]]/g, '-');
              newRow[safeKey] = row[key];
            }
            return newRow;
          });
          resolve(sanitized);
        } catch (err) { reject(err); }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(file);
    });
  }

  function mapRowToSchema(row, schema) {
    const out = {};
    const keys = Object.keys(row);
    schema.forEach(col => {
      const lc = col.trim().toLowerCase().replace(/\s+/g, ' ');
      let matched = false;
      for (const k of keys) {
        if (k.trim().toLowerCase().replace(/\s+/g, ' ') === lc) {
          out[col] = row[k]; matched = true; break;
        }
      }
      if (!matched) out[col] = '';
    });
    out['Calendar Year-Month'] = normalizePeriod(out['Calendar Year-Month']);
    return out;
  }

  async function importData(type, file) {
    const statusEl = document.getElementById(`status-${type}`);
    statusEl.innerHTML = `
      <div class="status-bar-bg"><div class="status-bar-fill animated" id="pg-${type}" style="width: 10%"></div></div>
      <span class="status-text loading">Reading file...</span>
    `;
    
    // Allow paint
    await new Promise(r => setTimeout(r, 50));

    try {
      if (document.getElementById(`pg-${type}`)) document.getElementById(`pg-${type}`).style.width = '30%';
      const rawData = await parseFile(file);
      if (!rawData || rawData.length === 0) throw new Error('File is empty or poor format.');

      if (document.getElementById(`pg-${type}`)) document.getElementById(`pg-${type}`).style.width = '55%';
      await new Promise(r => setTimeout(r, 20));

      let schema, storeName;
      if (type === 'sales') { schema = SALES_COLUMNS; storeName = STORES.sales; }
      else if (type === 'stock') { schema = STOCK_COLUMNS; storeName = STORES.stock; }
      else if (type === 'performance') { schema = PERFORMANCE_COLUMNS; storeName = STORES.performance; }
      else if (type === 'warehouse') { schema = WAREHOUSE_COLUMNS; storeName = STORES.warehouse; }
      else if (type === 'images') { schema = IMAGE_COLUMNS; storeName = STORES.images; }
      else if (type === 'targets') { schema = TARGET_COLUMNS; storeName = STORES.targets; }
      else if (type === 'intransit') { schema = INTRANSIT_COLUMNS; storeName = STORES.intransit; }
      else if (type === 'abcxyz') { schema = ABCXYZ_COLUMNS; storeName = STORES.abcxyz; }
      else if (type === 'master') { schema = ['Article', 'SKU', 'Article Description', 'Creation Status']; storeName = STORES.master; }

      const importId = Date.now() + Math.random();
      const mapped = rawData.map(row => {
        const item = mapRowToSchema(row, schema);
        item.importId = importId;
        return item;
      });

      // Check import mode (replace vs append vs replace_period)
      const modeEl = document.getElementById(`mode-${type}`);
      const importMode = modeEl?.dataset?.mode || 'append';
      if (importMode === 'replace' || type === 'images' || type === 'abcxyz' || type === 'master') {
        await dbClear(storeName);
      } else if (importMode === 'replace_period') {
        const uniquePeriods = [...new Set(mapped.map(d => d['Calendar Year-Month']))].filter(Boolean);
        if (uniquePeriods.length > 0) {
          await dbDeleteByPeriod(storeName, uniquePeriods);
        }
      }

      await dbPutBatch(storeName, mapped, (completed, total) => {
        const pct = 55 + Math.floor((completed / total) * 40); // 55% -> 95%
        const pgEl = document.getElementById(`pg-${type}`);
        if(pgEl) pgEl.style.width = `${pct}%`;
        const txtEl = statusEl.querySelector('.status-text');
        if(txtEl) txtEl.textContent = `Uploading to Cloud... ${formatNumber(completed)} / ${formatNumber(total)}`;
      });

      const historyEntry = { importId, type, filename: file.name, rows: mapped.length, timestamp: new Date().toISOString() };
      await dbAdd(STORES.history, historyEntry);

      // Refresh both DB and In-memory state
      await loadFromDB();
      importHistoryData = await dbGetAll(STORES.history);

      if (document.getElementById(`pg-${type}`)) document.getElementById(`pg-${type}`).style.width = '100%';
      await new Promise(r => setTimeout(r, 150)); // small delay to show 100%

      const nameMap = { 
        sales: 'Sales', stock: 'Stock', performance: 'Product Performance', 
        warehouse: 'Stock Warehouse', images: 'Product Images', targets: 'Target Sales',
        intransit: 'Intransit Data', abcxyz: 'ABC XYZ Data', master: 'Master Article'
      };
      statusEl.innerHTML = `
        <div style="display: flex; flex-direction: column; width: 100%; gap: 6px;">
          <div class="status-bar-bg" style="width: 100%; height: 6px; background: rgba(255,255,255,0.08); border-radius: 4px; overflow: hidden;"><div class="status-bar-fill" style="width: 100%; height: 100%; background: var(--accent-emerald);"></div></div>
          <div class="status-text success" style="color: var(--accent-emerald); font-size: 0.78rem; font-weight: 500; display: flex; align-items: center; gap: 4px; white-space: normal; line-height: 1.2;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> 
            Imported ${formatNumber(mapped.length)} rows
          </div>
        </div>
      `;
      
      showToast(`${nameMap[type]} imported cumulatively`, 'success');

      renderImportHistory();
      populateAllFilters();
      renderAll();
      updateLiveDate();
      updateConnectedBadge();
    } catch (err) {
      statusEl.innerHTML = `<span class="status-text error"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg> ${err.message}</span>`;
      showToast(`Import failed: ${err.message}`, 'error');
    }
  }

  // ── Navigation ──
  const pageTitles = {
    overview: ['Overview', 'Sales & Inventory Dashboard'],
    sales: ['Sales Analysis', 'Detailed Sales Performance'],
    stock: ['Stock Analysis', 'Inventory & Distribution'],
    channels: ['Channels', 'Distribution Performance'],
    products: ['Products', 'SKU & Category Metrics'],
    performance: ['Product Performance', 'Category Health & Movement'],
    warehouse: ['Stock Warehouse', 'Central DC Configuration'],
    intransit: ['Intransit Analysis', 'Logistic & Shipment Tracking'],
    import: ['Database', 'Data Import & Management'],
    settings: ['Global Settings', 'User Accounts & Security Configuration'],
    abcxyz: ['ABC XYZ Analysis', 'Advanced Inventory Classification Matrix']
  };

  function navigateTo(page) {
    document.getElementById('global-filters').style.display = (page === 'import' || page === 'intransit' || page === 'settings' || page === 'abcxyz') ? 'none' : 'flex';
    
    const abcFilters = document.getElementById('abcxyz-filters');
    if (abcFilters) abcFilters.style.display = (page === 'abcxyz') ? 'flex' : 'none';

    const headerSearch = document.querySelector('.header-right .header-search-wrap');
    if (headerSearch) headerSearch.style.display = (page === 'import' || page === 'intransit' || page === 'settings' || page === 'abcxyz') ? 'none' : 'flex';

    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    const nav = document.querySelector(`.nav-item[data-page="${page}"]`);
    if (nav) nav.classList.add('active');

    document.querySelectorAll('.page-container').forEach(p => p.classList.remove('active'));
    const el = document.getElementById(`page-${page}`);
    if (el) el.classList.add('active');

    const [title, sub] = pageTitles[page] || ['Dashboard', ''];
    document.getElementById('page-title').textContent = title;
    document.getElementById('page-subtitle').textContent = sub;

    if (page === 'sales') renderSalesAnalysis();
    if (page === 'stock') renderStockAnalysis();
    if (page === 'performance') renderPerformanceAnalysis();
    if (page === 'warehouse') renderWarehouseAnalysis();
    if (page === 'intransit') renderIntransit();
    if (page === 'import') renderImportHistory();
    if (page === 'settings') renderSettings();
    if (page === 'abcxyz') renderAbcxyzAnalysis();
  }

  // ── Live Date & Connected ──
  function updateLiveDate() {
    const periods = [
      ...uniqueValues(salesData, 'Calendar Year-Month'),
      ...uniqueValues(stockData, 'Calendar Year-Month')
    ].sort();
    const latest = periods[periods.length - 1];
    const el = document.getElementById('live-date');
    if (latest) {
      const [y, m] = latest.split('/');
      const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
      el.textContent = `${months[parseInt(m)-1] || m} ${y}`;
    } else {
      el.textContent = '—';
    }
  }

  function updateConnectedBadge() {
    const badge = document.getElementById('connected-badge');
    const hasData = salesData.length > 0 || stockData.length > 0;
    badge.textContent = hasData ? 'CONNECTED' : 'NO DATA';
    badge.style.background = hasData ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.1)';
    badge.style.color = hasData ? '#10b981' : '#f43f5e';
    badge.style.borderColor = hasData ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)';
  }

  // Database Pagination State
  let historyPage = 1;
  const historyPerPage = 10;

  // ── Import History ──
  function renderImportHistory() {
    const c = document.getElementById('import-history-list');
    const pg = document.getElementById('import-history-pagination');
    
    if (importHistoryData.length === 0) {
      c.innerHTML = '<div class="empty-state" style="padding:18px;"><div class="empty-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div><div class="empty-title">No Imports Yet</div><div class="empty-desc">Upload a CSV or Excel file to get started.</div></div>';
      if (pg) pg.style.display = 'none';
      return;
    }

    const reversedData = importHistoryData.slice().reverse();
    const totalPages = Math.ceil(reversedData.length / historyPerPage);
    if (historyPage > totalPages) historyPage = totalPages;
    if (historyPage < 1) historyPage = 1;

    const startIdx = (historyPage - 1) * historyPerPage;
    const paginatedData = reversedData.slice(startIdx, startIdx + historyPerPage);

    c.innerHTML = paginatedData.map(h => {
      const d = new Date(h.timestamp);
      return `<div class="history-item">
        <span class="history-type-badge ${h.type}">${h.type === 'sales' ? 'Sales' : h.type === 'stock' ? 'Stock' : h.type === 'performance' ? 'Performance' : h.type === 'warehouse' ? 'Warehouse' : h.type === 'images' ? 'Images' : h.type === 'abcxyz' ? 'ABC XYZ' : 'Target'}</span>
        <div class="history-info">
          <div class="filename">${h.filename}</div>
          <div class="meta">${formatNumber(h.rows)} rows • ${d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})} ${d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}</div>
        </div>
        <button class="history-delete" onclick="app.deleteHistory('${h.id}')" title="Delete"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>`;
    }).join('');

    if (pg) {
      pg.style.display = totalPages > 1 ? 'flex' : 'none';
      document.getElementById('import-history-page-info').textContent = `Page ${historyPage} of ${totalPages}`;
      document.getElementById('btn-history-prev').disabled = historyPage === 1;
      document.getElementById('btn-history-next').disabled = historyPage === totalPages;
    }
  }

  function prevHistoryPage() {
    historyPage--;
    renderImportHistory();
  }

  function nextHistoryPage() {
    historyPage++;
    renderImportHistory();
  }

  function showDataPreview(type, data) {
    const c = document.getElementById('data-preview-container');
    c.style.display = 'block';
    const titles = { sales: 'Sales Detail', stock: 'Stock Site Detail', performance: 'Product Performance', warehouse: 'Stock Warehouse' };
    document.getElementById('preview-title').textContent = `Data Preview — ${titles[type]}`;
    const cols = Object.keys(data[0] || {}).filter(k => k !== 'id');
    const rows = data.slice(0, 50);
    document.getElementById('preview-thead').innerHTML = `<tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr>`;
    document.getElementById('preview-tbody').innerHTML = rows.map(r => `<tr>${cols.map(c => `<td>${r[c]!=null?r[c]:''}</td>`).join('')}</tr>`).join('');
    document.getElementById('preview-info').textContent = `Showing ${rows.length} of ${formatNumber(data.length)} rows`;
  }

  function fillMultiSelect(id, opts, defaultLabel) {
    const el = document.getElementById(id);
    if (!el) return;

    // Preserve existing selection
    let selected = [];
    try { selected = JSON.parse(el.dataset.selected || '[]'); } catch(e) {}

    // Initial structure if empty
    if (!el.innerHTML) {
      el.innerHTML = `
        <div class="ms-display">
          <span class="ms-text placeholder">${defaultLabel}</span>
          <span class="ms-chevron"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg></span>
        </div>
        <div class="ms-dropdown">
          <div class="ms-search-wrap"><input type="text" class="ms-search" placeholder="Search..."></div>
          <div class="ms-options"></div>
          <div class="ms-actions">
            <div class="ms-action-btn select-all">Select All</div>
            <div class="ms-action-btn clear-all">Clear</div>
          </div>
        </div>
      `;
      setupMultiSelectListeners(el);
    }

    const optionsContainer = el.querySelector('.ms-options');
    optionsContainer.innerHTML = opts.map(o => `
      <div class="ms-option ${selected.includes(String(o))?'selected':''}" data-val="${o}">
        <div class="ms-checkbox"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="4"><polyline points="20 6 9 17 4 12"/></svg></div>
        <span class="ms-opt-label">${o}</span>
      </div>
    `).join('');

    updateMultiSelectDisplay(el);
  }

  function setupMultiSelectListeners(el) {
    const display = el.querySelector('.ms-display');
    const dropdown = el.querySelector('.ms-dropdown');
    const search = el.querySelector('.ms-search');

    display.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = el.classList.contains('open');
      document.querySelectorAll('.multi-select.open').forEach(m => m.classList.remove('open'));
      if (!isOpen) el.classList.add('open');
    });

    search.addEventListener('click', e => e.stopPropagation());
    search.addEventListener('input', () => {
      const q = search.value.toLowerCase();
      el.querySelectorAll('.ms-option').forEach(opt => {
        const txt = opt.textContent.toLowerCase();
        opt.style.display = txt.includes(q) ? 'flex' : 'none';
      });
    });

    el.querySelector('.ms-options').addEventListener('click', (e) => {
      e.stopPropagation();
      const opt = e.target.closest('.ms-option');
      if (!opt) return;

      opt.classList.toggle('selected');
      updateMultiSelectValue(el);
    });

    el.querySelector('.select-all').addEventListener('click', (e) => {
      e.stopPropagation();
      el.querySelectorAll('.ms-option').forEach(opt => opt.classList.add('selected'));
      updateMultiSelectValue(el);
    });

    el.querySelector('.clear-all').addEventListener('click', (e) => {
      e.stopPropagation();
      el.querySelectorAll('.ms-option').forEach(opt => opt.classList.remove('selected'));
      updateMultiSelectValue(el);
    });
  }

  function updateMultiSelectValue(el) {
    const selected = Array.from(el.querySelectorAll('.ms-option.selected')).map(o => o.dataset.val);
    el.dataset.selected = JSON.stringify(selected);
    updateMultiSelectDisplay(el);
    
    // Trigger change
    const event = new CustomEvent('change', { detail: selected });
    el.dispatchEvent(event);
  }

  function updateMultiSelectDisplay(el) {
    const selected = JSON.parse(el.dataset.selected || '[]');
    const textEl = el.querySelector('.ms-text');
    const defaultLabel = el.dataset.label;

    if (selected.length === 0) {
      textEl.textContent = defaultLabel;
      textEl.classList.add('placeholder');
    } else if (selected.length === 1) {
      textEl.textContent = selected[0];
      textEl.classList.remove('placeholder');
    } else {
      textEl.textContent = `${selected.length} Selected`;
      textEl.classList.remove('placeholder');
    }
  }

  function populateAllFilters() {
    const filterConfigs = [
      { id: 'gf-period', key: 'Calendar Year-Month', label: 'All Months' },
      { id: 'gf-brand', key: 'Brand', label: 'All Brands' },
      { id: 'gf-subbrand', key: 'Sub Brand ID', label: 'All Sub Brands' },
      { id: 'gf-channel', keys: ['Dist Channel', 'Distribution Channel'], label: 'All Channels' },
      { id: 'gf-create-status', keys: ['Create Status', 'Creation Status'], label: 'All Status' },
      { id: 'gf-company', key: 'CompanyCode', label: 'All Companies' },
      { id: 'gf-site', key: 'Site', label: 'All Sites' },
      { id: 'gf-mgh3', key: 'MGH Lvl 3', label: 'All MGH3' },
      { id: 'gf-mgh4', key: 'MGH Lvl 4', label: 'All MGH4' },
      { id: 'gf-classification', keys: ['Prod_Classification', 'Product_Classification'], label: 'All Class' },
      { id: 'gf-type', key: 'Product Type', label: 'All Types' },
      { id: 'gf-story', key: 'Product Story', label: 'All Stories' }
    ];

    const currentFilters = {};
    filterConfigs.forEach(c => {
      const el = document.getElementById(c.id);
      currentFilters[c.id] = el ? JSON.parse(el.dataset.selected || '[]') : [];
    });

    const allData = [...salesData, ...stockData, ...performanceData, ...targetSalesData];

    filterConfigs.forEach(cfg => {
      const otherFilters = filterConfigs.filter(f => f.id !== cfg.id);
      let filtered = allData;
      
      otherFilters.forEach(f => {
        const vals = currentFilters[f.id];
        if (vals && vals.length > 0) {
          filtered = filtered.filter(d => {
            const keys = f.keys || [f.key];
            return keys.some(k => vals.includes(String(d[k])));
          });
        }
      });

      const unique = [...new Set(filtered.flatMap(d => {
        const keys = cfg.keys || [cfg.key];
        return keys.map(k => {
          const val = d[k];
          return (val !== null && val !== undefined) ? String(val).trim() : null;
        });
      }))].filter(v => v !== null && v !== '').sort();

      fillMultiSelect(cfg.id, unique, cfg.label);
    });
  }

  function populateIntransitFilters() {
    const configs = [
      { id: 'it-filter-article', key: 'Article Description', label: 'All Articles' },
      { id: 'it-filter-shipto', key: 'Ship To', label: 'All Recipients' },
      { id: 'it-filter-class', key: 'Prod Classification', label: 'All Classes' },
      { id: 'it-filter-month', key: 'Year Month Order', label: 'All Months' },
      { id: 'it-filter-week', key: 'Weeknumb', label: 'All Weeks' }
    ];

    const current = {};
    configs.forEach(c => {
      const el = document.getElementById(c.id);
      current[c.id] = el ? JSON.parse(el.dataset.selected || '[]') : [];
    });

    configs.forEach(cfg => {
      const others = configs.filter(f => f.id !== cfg.id);
      let filtered = intransitData;
      others.forEach(f => {
        const vals = current[f.id];
        if (vals && vals.length > 0) {
          filtered = filtered.filter(d => vals.includes(String(d[f.key])));
        }
      });
      const unique = [...new Set(filtered.map(d => {
        const val = d[cfg.key];
        return (val !== null && val !== undefined) ? String(val).trim() : null;
      }))].filter(v => v !== null && v !== '').sort();
      fillMultiSelect(cfg.id, unique, cfg.label);
    });
  }

  function populateAbcxyzFilters() {
    const configs = [
      { id: 'af-site', key: 'Site', label: 'All Sites' },
      { id: 'af-brand', key: 'Brand', label: 'All Brands' },
      { id: 'af-class', key: 'Prod Classification', label: 'All Classes' },
      { id: 'af-mgh3', key: 'MGH Lvl 3', label: 'All MGH3' },
      { id: 'af-mgh4', key: 'MGH Lvl 4', label: 'All MGH4' },
      { id: 'af-status', key: 'Creation Status', label: 'All Status' }
    ];
    const current = {};
    configs.forEach(c => {
      const el = document.getElementById(c.id);
      current[c.id] = el ? JSON.parse(el.dataset.selected || '[]') : [];
    });

    // Create lookup for Master data with normalized keys
    const masterMap = {};
    const masterArticleMap = {}; // Fallback by Article
    masterData.forEach(m => {
      if (m.SKU) masterMap[String(m.SKU).trim()] = m['Creation Status'];
      if (m.Article) masterArticleMap[String(m.Article).trim()] = m['Creation Status'];
    });

    const getStatus = (item) => {
      const sku = String(item['SKU'] || '').trim();
      const article = String(item['Article'] || '').trim();
      return masterMap[sku] || masterArticleMap[article] || 'Unknown';
    };

    configs.forEach(cfg => {
      const others = configs.filter(f => f.id !== cfg.id);
      let filtered = abcxyzData;
      others.forEach(f => {
        const vals = current[f.id];
        if (vals && vals.length > 0) {
          if (f.key === 'Creation Status') {
            filtered = filtered.filter(d => vals.includes(getStatus(d)));
          } else {
            filtered = filtered.filter(d => vals.includes(String(d[f.key])));
          }
        }
      });

      let unique;
      if (cfg.key === 'Creation Status') {
        unique = [...new Set(filtered.map(d => getStatus(d)))].filter(v => v !== '').sort();
      } else {
        unique = [...new Set(filtered.map(d => {
          const val = d[cfg.key];
          return (val !== null && val !== undefined) ? String(val).trim() : null;
        }))].filter(v => v !== null && v !== '').sort();
      }
      fillMultiSelect(cfg.id, unique, cfg.label);
    });
  }

  function getAbcxyzFilteredData() {
    const filterMap = { 
      'af-site': 'Site', 
      'af-brand': 'Brand', 
      'af-class': 'Prod Classification', 
      'af-mgh3': 'MGH Lvl 3', 
      'af-mgh4': 'MGH Lvl 4' 
    };
    
    // Create lookup for Master data
    const masterMap = {};
    const masterArticleMap = {};
    masterData.forEach(m => {
      if (m.SKU) masterMap[String(m.SKU).trim()] = m['Creation Status'];
      if (m.Article) masterArticleMap[String(m.Article).trim()] = m['Creation Status'];
    });
    const getStatus = (item) => {
      const sku = String(item['SKU'] || '').trim();
      const article = String(item['Article'] || '').trim();
      return masterMap[sku] || masterArticleMap[article] || 'Unknown';
    };

    let filtered = [...abcxyzData];
    Object.entries(filterMap).forEach(([id, key]) => {
      const el = document.getElementById(id);
      const vals = el ? JSON.parse(el.dataset.selected || '[]') : [];
      if (vals.length > 0) {
        filtered = filtered.filter(d => vals.includes(String(d[key])));
      }
    });

    // Special handling for Status filter
    const statusEl = document.getElementById('af-status');
    const statusVals = statusEl ? JSON.parse(statusEl.dataset.selected || '[]') : [];
    if (statusVals.length > 0) {
      filtered = filtered.filter(d => statusVals.includes(getStatus(d)));
    }

    return filtered;
  }

  function getGlobalFilteredData(type) {
    const filterIds = [
      'gf-period', 'gf-brand', 'gf-subbrand', 'gf-channel', 'gf-create-status', 
      'gf-company', 'gf-site', 'gf-mgh3', 'gf-mgh4', 'gf-classification', 'gf-type', 'gf-story'
    ];
    const activeFilters = {};
    filterIds.forEach(id => {
      const el = document.getElementById(id);
      activeFilters[id] = el ? JSON.parse(el.dataset.selected || '[]') : [];
    });

    const search = (document.getElementById('gf-search')?.value || '').toLowerCase().trim();

    let data;
    if (type === 'sales') data = [...salesData];
    else if (type === 'stock') data = [...stockData];
    else if (type === 'performance') data = [...performanceData];
    else if (type === 'warehouse') data = [...warehouseData];
    else if (type === 'targets') data = [...targetSalesData];
    else return [];

    const period = activeFilters['gf-period'];
    const brand = activeFilters['gf-brand'];
    const subbrand = activeFilters['gf-subbrand'];
    const channel = activeFilters['gf-channel'];
    const createStatus = activeFilters['gf-create-status'];
    const company = activeFilters['gf-company'];
    const site = activeFilters['gf-site'];
    const mgh3 = activeFilters['gf-mgh3'];
    const mgh4 = activeFilters['gf-mgh4'];
    const classification = activeFilters['gf-classification'];
    const pType = activeFilters['gf-type'];
    const pStory = activeFilters['gf-story'];

    if (period.length > 0 && type !== 'warehouse') data = data.filter(d => period.includes(d['Calendar Year-Month']));
    if (brand.length > 0) data = data.filter(d => brand.includes(d['Brand']));
    if (subbrand.length > 0 && type !== 'warehouse') data = data.filter(d => subbrand.includes(d['Sub Brand ID']));
    
    if (createStatus.length > 0) data = data.filter(d => createStatus.includes(d['Create Status'] || d['Creation Status']));
    if (company.length > 0) data = data.filter(d => company.includes(d['CompanyCode']));
    if (site.length > 0) data = data.filter(d => site.includes(d['Site']));
    
    if (mgh3.length > 0) data = data.filter(d => mgh3.includes(d['MGH Lvl 3']));
    if (mgh4.length > 0) data = data.filter(d => mgh4.includes(d['MGH Lvl 4']));
    if (classification.length > 0) data = data.filter(d => classification.includes(d['Prod_Classification'] || d['Product_Classification']));
    if (pType.length > 0) data = data.filter(d => pType.includes(d['Product Type']));
    if (pStory.length > 0) data = data.filter(d => pStory.includes(d['Product Story']));

    if (channel.length > 0) {
      data = data.filter(d => {
        const c = d['Dist Channel'] || d['Distribution Channel'];
        return channel.includes(c);
      });
    }

    if (search) {
      data = data.filter(d =>
        (d['SKU'] || '').toLowerCase().includes(search) ||
        (d['Article'] || '').toLowerCase().includes(search) ||
        (d['Article Name'] || '').toLowerCase().includes(search) ||
        (d['SKU Name'] || '').toLowerCase().includes(search)
      );
    }
    return data;
  }

  function getFilteredSales() {
    return getGlobalFilteredData('sales');
  }

  function getFilteredStock() {
    return getGlobalFilteredData('stock');
  }

  // ── Chart Helpers ──
  function destroyChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }

  function createChart(canvasId, config) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    const isCartesian = config.type === 'bar' || config.type === 'line';
    config.options = config.options || {};
    config.options.responsive = true;
    config.options.maintainAspectRatio = false;
    config.options.plugins = config.options.plugins || {};
    config.options.plugins.legend = config.options.plugins.legend || { labels: { color: '#e2e8f0', font: { family: 'Inter', size: 10 }, padding: 14, usePointStyle: true, pointStyle: 'circle' } };
    config.options.plugins.tooltip = config.options.plugins.tooltip || {};
    Object.assign(config.options.plugins.tooltip, {
      backgroundColor: 'rgba(15, 20, 35, 0.95)',
      titleColor: '#e2e8f0', bodyColor: '#94a3b8',
      borderColor: 'rgba(255,255,255,0.08)', borderWidth: 1,
      padding: 10, cornerRadius: 8,
      titleFont: { family: 'Inter', weight: '600' },
      bodyFont: { family: 'Inter' },
      ...config.options.plugins.tooltip
    });

    if (isCartesian && !config.options.scales) {
      config.options.scales = {
        x: { grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false }, ticks: { color: '#94a3b8', font: { family: 'Inter', size: 10 } } },
        y: { grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false }, ticks: { color: '#94a3b8', font: { family: 'Inter', size: 10 }, callback: v => { if (Math.abs(v)>=1e9) return (v/1e9).toFixed(1)+'B'; if (Math.abs(v)>=1e6) return (v/1e6).toFixed(0)+'M'; if (Math.abs(v)>=1e3) return (v/1e3).toFixed(0)+'K'; return v; } } }
      };
    }

    charts[canvasId] = new Chart(ctx.getContext('2d'), config);
    return charts[canvasId];
  }

  // Register Datalabels plugin globally but keep it disabled by default
  Chart.register(ChartDataLabels);
  Chart.defaults.set('plugins.datalabels', { display: false });

  // ── Render: OVERVIEW ──
  function renderOverview() {
    const fSales = getGlobalFilteredData('sales');
    const fStock = getGlobalFilteredData('stock');
    const fWarehouse = getGlobalFilteredData('warehouse');
    const fPerf = getGlobalFilteredData('performance');
    const fTargets = getGlobalFilteredData('targets');

    const totalSalesVal = sumBy(fSales, 'Sales Value');
    const totalSalesQty = sumBy(fSales, 'Sales Qty');
    const totalStockVal = sumBy(fStock, 'Stock Value');
    const totalStockQty = sumBy(fStock, 'Stock Qty');
    const totalDiscount = sumBy(fSales, 'Discount Value');
    const whStockQty = sumBy(fWarehouse, 'Stock Qty');
    const whStockVal = sumBy(fWarehouse, d => parseNum(d['Stock Qty']) * parseNum(d['Article Price']));

    const uniqueSKUs = new Set([...fSales.map(d=>d.SKU), ...fStock.map(d=>d.SKU)].filter(Boolean)).size;
    const uniqueArticles = new Set([...fSales.map(d=>d.Article), ...fStock.map(d=>d.Article)].filter(Boolean)).size;
    const salesChannels = new Set(fSales.map(d => d['Dist Channel']).filter(Boolean)).size;
    const ssr = totalSalesVal > 0 ? totalStockVal / totalSalesVal : 0;
    
    // Setting SSR label logic as before, defaulting to High Efficiency
    const ssrLabel = ssr > 5 ? 'High Inventory' : ssr > 2 ? 'Balanced' : ssr === 0 ? 'High Efficiency' : 'Low Efficiency';

    // KPI Row 1
    document.getElementById('kpi-sales-value').textContent = formatCurrency(totalSalesVal);
    setKPITooltip('kpi-sales-value', totalSalesVal, true);
    
    const totalTarget = sumBy(fTargets, 'Target Sales');
    const achVal = totalTarget > 0 ? (totalSalesVal / totalTarget * 100).toFixed(1) : '0.0';
    document.getElementById('kpi-sales-achievement').textContent = achVal + '%';
    document.getElementById('kpi-target-val-sub').textContent = `Target: ${formatCurrency(totalTarget)}`;
    
    document.getElementById('kpi-sales-sub').textContent = `Stock Value: ${formatCurrency(totalStockVal)}`;
    document.getElementById('kpi-sales-qty').textContent = formatCompact(totalSalesQty);
    setKPITooltip('kpi-sales-qty', totalSalesQty);
    document.getElementById('kpi-sales-qty-sub').textContent = `Stock Qty: ${formatCompact(totalStockQty)}`;
    document.getElementById('kpi-discount-val').textContent = formatCurrency(totalDiscount);
    setKPITooltip('kpi-discount-val', totalDiscount, true);
    document.getElementById('kpi-unique-skus').textContent = formatCompact(uniqueSKUs);
    setKPITooltip('kpi-unique-skus', uniqueSKUs);
    document.getElementById('kpi-skus-sub').textContent = `${formatNumber(uniqueArticles)} Articles`;

    // KPI Row 2
    document.getElementById('kpi-wh-stock-qty-sub').textContent = `${formatNumber(whStockQty)} Qty`;
    document.getElementById('kpi-ssr').textContent = ssr.toFixed(2);
    document.getElementById('kpi-ssr-sub').textContent = ssrLabel;

    // Overview Performance KPI
    if (fPerf.length > 0) {
      const clusterSehat = ['LAKU SEKALI', 'LAKU', 'CUKUP LAKU', 'STATEMENT'];
      let totalHealthy = 0;
      let totalQty = 0;
      fPerf.forEach(d => {
        totalHealthy += clusterSehat.reduce((acc, cat) => acc + parseNum(d[cat]), 0);
        totalQty += parseNum(d['TOTAL']) || 0;
      });
      const ratio = totalQty > 0 ? ((totalHealthy / totalQty) * 100).toFixed(1) : 0;
      document.getElementById('kpi-overview-healthy').textContent = ratio + '%';
      document.getElementById('kpi-overview-healthy-sub').textContent = `${formatCompact(totalHealthy)} qty healthy`;
    } else {
      document.getElementById('kpi-overview-healthy').textContent = '0%';
      document.getElementById('kpi-overview-healthy-sub').textContent = 'No data';
    }

    // === Chart: Sales Trend by Month ===
    const allPeriods = [...new Set([
      ...fSales.map(d => d['Calendar Year-Month']),
      ...fStock.map(d => d['Calendar Year-Month']),
      ...fTargets.map(d => d['Calendar Year-Month'])
    ].filter(Boolean))].sort();

    if (allPeriods.length > 0) {
      const salesByMonth = groupBy(fSales, d => d['Calendar Year-Month']);
      const stockByMonth = groupBy(fStock, d => d['Calendar Year-Month']);
      const targetsByMonth = groupBy(fTargets, d => d['Calendar Year-Month']);

      createChart('chart-overview-trend', {
        type: 'line',
        data: {
          labels: allPeriods,
          datasets: [
            {
              label: 'Sales Value',
              data: allPeriods.map(p => sumBy(salesByMonth[p] || [], 'Sales Value')),
              borderColor: '#3b82f6',
              backgroundColor: 'rgba(59,130,246,0.08)',
              fill: true,
              tension: 0.4,
              pointRadius: 5,
              pointBackgroundColor: '#3b82f6',
              borderWidth: 2
            },
            {
              label: 'Stock Value',
              data: allPeriods.map(p => sumBy(stockByMonth[p] || [], 'Stock Value')),
              borderColor: '#f59e0b',
              backgroundColor: 'rgba(245,158,11,0.06)',
              fill: true,
              tension: 0.4,
              pointRadius: 5,
              pointBackgroundColor: '#f59e0b',
              borderWidth: 2
            },
            {
              label: 'Target Sales',
              data: allPeriods.map(p => sumBy(targetsByMonth[p] || [], 'Target Sales')),
              borderColor: '#6366f1',
              borderDash: [5, 5],
              fill: false,
              tension: 0.4,
              pointRadius: 4,
              borderWidth: 2
            }
          ]
        },
        options: {
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: { label: ctx => ctx.dataset.label + ': ' + formatCurrency(ctx.parsed.y) }
            }
          },
          scales: {
            x: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#5a6680', font: { size: 10 } } },
            y: {
              grid: { color: 'rgba(255,255,255,0.03)' },
              ticks: {
                color: '#5a6680', font: { size: 10 },
                callback: v => formatCurrency(v)
              }
            }
          }
        }
      });
    } else destroyChart('chart-overview-trend');

    // === Chart: Sales by Channel (Doughnut) ===
    if (fSales.length > 0) {
      const byChannel = groupBy(fSales, d => d['Dist Channel'] || 'Unknown');
      const channels = Object.entries(byChannel)
        .map(([name, rows]) => ({ name, value: sumBy(rows, 'Sales Value') }))
        .sort((a, b) => b.value - a.value);

      const totalVal = channels.reduce((s, c) => s + c.value, 0);
      const chMap = { 
        'MARKETPLACE': '#3b82f6', 
        'BRANDSITE': '#f59e0b',
        'RETAIL SHOWROOM': '#10b981',
        'RETAIL STORE': '#8b5cf6'
      };
      const bgs = channels.map(c => chMap[c.name.trim().toUpperCase()] || COLORS[0]);

      createChart('chart-overview-channel', {
        type: 'doughnut',
        data: {
          labels: channels.map(c => c.name),
          datasets: [{
            data: channels.map(c => c.value),
            backgroundColor: bgs,
            borderColor: 'rgba(11,15,26,0.9)',
            borderWidth: 3
          }]
        },
        options: {
          cutout: '62%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: '#ffffff',
                font: { family: 'Inter', size: 10, weight: '500' },
                padding: 15,
                usePointStyle: true,
                pointStyle: 'circle',
                boxWidth: 8,
                generateLabels: (chart) => {
                  const data = chart.data;
                  return data.labels.map((label, i) => {
                    const val = data.datasets[0].data[i];
                    const pct = totalVal > 0 ? (val / totalVal * 100).toFixed(1) : 0;
                    return {
                      text: `${label} (${pct}%)`,
                      fillStyle: data.datasets[0].backgroundColor[i],
                      strokeStyle: 'transparent',
                      pointStyle: 'circle',
                      fontColor: '#ffffff',
                      index: i
                    };
                  });
                }
              }
            },
            tooltip: {
              callbacks: {
                label: ctx => {
                  const pct = totalVal > 0 ? (ctx.parsed / totalVal * 100).toFixed(1) : 0;
                  return `${ctx.label}: ${formatCurrency(ctx.parsed)} (${pct}%)`;
                }
              }
            }
          }
        }
      });
    } else destroyChart('chart-overview-channel');

    // === Top Articles ===
    const topC = document.getElementById('overview-top-articles');
    if (fSales.length > 0) {
      const byArt = groupBy(fSales, d => d['Article Name'] || d['Article'] || 'Unknown');
      const artRank = Object.entries(byArt)
        .map(([n, r]) => ({ 
          name: n, 
          value: sumBy(r, 'Sales Value'), 
          qty: sumBy(r, 'Sales Qty'),
          sku: r[0]?.SKU || ''
        }))
        .sort((a, b) => topArtMode === 'value' ? b.value - a.value : b.qty - a.qty)
        .slice(0, topArtLimit);

      // Adjust height for more items if needed
      topC.style.maxHeight = topArtLimit > 10 ? '700px' : '550px';
      topC.style.overflowY = 'auto';

      // Prepare Stock Lookup for Top Articles (Using latest month available in fStock)
      const monthsStock = [...new Set(fStock.map(d => d['Calendar Year-Month']))].sort();
      const lastStockMonth = monthsStock[monthsStock.length - 1];
      const stockAtLastMonth = fStock.filter(d => d['Calendar Year-Month'] === lastStockMonth);
      const stockByArt = {};
      stockAtLastMonth.forEach(s => {
        const key = s['Article Name'] || s['Article'] || 'Unknown';
        stockByArt[key] = (stockByArt[key] || 0) + Number(s['Stock Qty'] || 0);
      });

      topC.innerHTML = '<div class="ranking-list">' + artRank.map((a, i) => {
        const img = getProductImage(a.sku);
        const rankVal = topArtMode === 'value' ? formatCurrency(a.value) : formatNumber(a.qty) + ' pcs';
        const rankSub = topArtMode === 'value' ? formatNumber(a.qty) + ' pcs sold' : formatCurrency(a.value);
        const curStockNum = stockByArt[a.name] || 0;
        
        return `
        <div class="ranking-item clickable" onclick="app.showProductDetail('${a.sku}', '${a.name.replace(/'/g, "\\'")}')" style="gap: 12px;">
          <span class="rank-num">${i+1}</span>
          <div class="rank-img-wrap">
            ${img ? `<img src="${img}" alt="${a.name}" onerror="this.outerHTML='<div class=rank-img-placeholder></div>'">` : `<div class="rank-img-placeholder"></div>`}
          </div>
          <div class="rank-info" style="flex: 1;">
            <div class="rank-name" title="${a.name}">${a.name}</div>
            <div style="font-size: 0.68rem; color: #a5b4fc; font-weight: 600; margin-top: 1px; display: flex; align-items: center; gap: 4px;">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.8"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
              Stock: ${formatNumber(curStockNum)} (${lastStockMonth || '-'})
            </div>
            <div class="rank-meta">${rankSub}</div>
          </div>
          <div class="rank-value">${rankVal}</div>
        </div>`;
      }).join('') + '</div>';
    } else {
      topC.innerHTML = '<div class="empty-state" style="padding:18px;"><div class="empty-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div><div class="empty-desc">Import sales data to see top articles</div></div>';
    }

    // === Comparisons ===
    function renderOverviewComparison(id, field) {
      const categories = [...new Set([...fSales.map(d=>d[field]), ...fStock.map(d=>d[field])].filter(Boolean))];
      if (categories.length === 0) { destroyChart(id); return; }
      
      const res = categories.map(cat => ({
        name: cat,
        sales: sumBy(fSales.filter(d=>d[field]===cat), 'Sales Value'),
        stock: sumBy(fStock.filter(d=>d[field]===cat), 'Stock Value')
      })).sort((a,b) => (b.sales + b.stock) - (a.sales + a.stock)).slice(0, 10);

      createChart(id, {
        type: 'bar',
        data: {
          labels: res.map(r => r.name),
          datasets: [
            { label: 'Sales Value', data: res.map(r => r.sales), backgroundColor: '#3b82f6', borderRadius: 4 },
            { label: 'Stock Value', data: res.map(r => r.stock), backgroundColor: '#f59e0b', borderRadius: 4 }
          ]
        },
        options: {
          indexAxis: 'y',
          plugins: { 
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => ctx.dataset.label + ': ' + formatCurrency(ctx.parsed.x) } }
          },
          scales: {
            x: { ticks: { color: '#94a3b8', font: { size: 10 }, callback: v => formatCompact(v) } },
            y: { ticks: { color: '#e2e8f0', font: { size: 10, weight: '500' } } }
          }
        }
      });
    }

    renderOverviewComparison('chart-overview-mgh3', 'MGH Lvl 3');
    renderOverviewComparison('chart-overview-classification', 'Prod_Classification');
    renderOverviewComparison('chart-overview-color', 'Color');

    // === Chart: Sales & Stock Share by Brand (Dual Ring Pie) ===
    const bCats = [...new Set([...fSales.map(d=>d['Sub Brand ID']), ...fStock.map(d=>d['Sub Brand ID'])].filter(Boolean))];
    const bRes = bCats.map(cat => ({
      name: cat,
      sales: sumBy(fSales.filter(d=>d['Sub Brand ID']===cat), 'Sales Value'),
      stock: sumBy(fStock.filter(d=>d['Sub Brand ID']===cat), 'Stock Value')
    })).sort((a,b) => (b.sales + b.stock) - (a.sales + a.stock)).slice(0, 8);

    if (bRes.length > 0) {
      const tsVal = bRes.reduce((s, c) => s + c.sales, 0);
      const tkVal = bRes.reduce((s, c) => s + c.stock, 0);
      createChart('chart-overview-brand', {
        type: 'doughnut',
        data: {
          labels: bRes.map(r => r.name),
          datasets: [
            {
              label: 'Stock Share',
              data: bRes.map(r => r.stock),
              backgroundColor: COLORS.slice(0, bRes.length).map(c => c + '99'),
              borderColor: 'rgba(11,15,26,1)',
              borderWidth: 2,
              weight: 1
            },
            {
              label: 'Sales Share',
              data: bRes.map(r => r.sales),
              backgroundColor: COLORS.slice(0, bRes.length),
              borderColor: 'rgba(11,15,26,1)',
              borderWidth: 2,
              weight: 2
            }
          ]
        },
        options: {
          cutout: '35%',
          plugins: {
            legend: { 
              position: 'right', 
              labels: { 
                color: '#fff', 
                font: { size: 10 },
                usePointStyle: true,
                padding: 10
              } 
            },
            tooltip: {
              callbacks: {
                label: ctx => {
                  const total = ctx.datasetIndex === 1 ? tsVal : tkVal;
                  const pct = total > 0 ? (ctx.parsed / total * 100).toFixed(1) : 0;
                  return `${ctx.dataset.label} [${ctx.label}]: ${formatCurrency(ctx.parsed)} (${pct}%)`;
                }
              }
            }
          }
        }
      });
    } else destroyChart('chart-overview-brand');

    // === Table: Stock Detail Analysis ===
    const sTableBody = document.getElementById('overview-stock-tbody');
    const sTableCount = document.getElementById('overview-stock-count');
    if (fStock.length > 0) {
      // Get latest month available in filtered stock
      const stockMonths = [...new Set(fStock.map(d => d['Calendar Year-Month']))].sort();
      const latestMonth = stockMonths[stockMonths.length - 1];
      const latestStock = fStock.filter(d => d['Calendar Year-Month'] === latestMonth);

      // Prepare sales lookup for the same latest month
      const currentSalesData = fSales.filter(d => d['Calendar Year-Month'] === latestMonth);
      const salesLookup = {};
      currentSalesData.forEach(s => {
        const key = `${s.Article}_${s.Site}`;
        salesLookup[key] = (salesLookup[key] || 0) + Number(s['Sales Qty'] || 0);
      });

      // Prepare Average Sales lookup (across all filtered months)
      const allSalesMonths = [...new Set(fSales.map(d => d['Calendar Year-Month']))];
      const monthDivisor = allSalesMonths.length || 1;
      const totalSalesMap = {};
      fSales.forEach(s => {
        const key = `${s.Article}_${s.Site}`;
        totalSalesMap[key] = (totalSalesMap[key] || 0) + Number(s['Sales Qty'] || 0);
      });

      // Prepare Performance Status lookup (Latest month in performance data)
      const pData = getGlobalFilteredData('performance');
      const perfLookup = {};
      if (pData.length > 0) {
        const perfMonths = [...new Set(pData.map(d => d['Calendar Year-Month']))].sort();
        const latestPerfMonth = perfMonths[perfMonths.length - 1];
        const latestPerf = pData.filter(d => d['Calendar Year-Month'] === latestPerfMonth);
        const statusCols = ['LAKU SEKALI','LAKU','CUKUP LAKU','SLOW MOVING','DEAD STOCK','DISCONTINUE','STATEMENT','NATIONAL PROMO'];
        
        latestPerf.forEach(p => {
          const key = `${p.SKU}_${p.Site}`;
          for (const col of statusCols) {
            if (Number(p[col] || 0) > 0) {
              perfLookup[key] = col;
              break;
            }
          }
        });
      }

      // Prepare ABC XYZ lookup
      const abcxyzMap = {};
      if (abcxyzData.length > 0) {
        abcxyzData.forEach(p => {
          abcxyzMap[`${p.SKU}_${p.Site}`] = p['ABC XYZ'] || '-';
        });
      }

      // Helper function for performance badge color
      function getPerfColorClass(status) {
        if (!status || status === '-') return '';
        const healthy = ['LAKU SEKALI','LAKU','CUKUP LAKU','STATEMENT'];
        const sluggish = ['SLOW MOVING','NATIONAL PROMO'];
        const unhealthy = ['DEAD STOCK','DISCONTINUE'];
        
        if (healthy.includes(status)) return 'status-positive';
        if (sluggish.includes(status)) return 'status-warning';
        if (unhealthy.includes(status)) return 'status-negative';
        return '';
      }

      // Prepare enriched data for sorting
      const enrichedStock = latestStock.map(d => {
        const sKy = `${d.Article}_${d.Site}`;
        const pKy = `${d.SKU}_${d.Site}`;
        return {
          ...d,
          'Sales Qty': salesLookup[sKy] || 0,
          'Avg Sales': (totalSalesMap[sKy] || 0) / monthDivisor,
          'Performance': perfLookup[pKy] || '-',
          'ABC XYZ': abcxyzMap[pKy] || '-'
        };
      });

      // Update Header UI
      document.querySelectorAll('#overview-stock-table th.sortable').forEach(th => {
        th.classList.remove('active', 'asc', 'desc');
        const key = th.getAttribute('onclick').match(/'(.*?)'/)[1];
        if (key === stockTableSort.key) {
          th.classList.add('active', stockTableSort.dir);
          th.querySelector('.sort-icon').textContent = stockTableSort.dir === 'asc' ? '↑' : '↓';
        } else {
          th.querySelector('.sort-icon').textContent = '⇅';
        }
      });

      // Apply Sort
      const { key, dir } = stockTableSort;
      enrichedStock.sort((a,b) => {
        let vA = a[key] ?? 0;
        let vB = b[key] ?? 0;
        if (typeof vA === 'string' && typeof vB === 'string') {
          return dir === 'asc' ? vA.localeCompare(vB) : vB.localeCompare(vA);
        }
        return dir === 'asc' ? vA - vB : vB - vA;
      });

      const topStock = enrichedStock.slice(0, 100);
      
      if (sTableCount) {
        sTableCount.innerHTML = `<span style="color: var(--accent-indigo); font-weight: 600;">Latest Month: ${latestMonth}</span> | Showing top ${topStock.length} of ${formatNumber(latestStock.length)} latest records`;
      }

      sTableBody.innerHTML = topStock.map(d => `
        <tr>
          <td style="padding: 10px 15px; font-weight: 500; color: var(--accent-blue);">${d['Article'] || '-'}</td>
          <td title="${d['Article Name'] || ''}" style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${d['Article Name'] || '-'}</td>
          <td style="font-size: 0.75rem;">${d['Site Name'] || d['Site'] || '-'}</td>
          <td>${d['Brand'] || '-'}</td>
          <td style="font-weight: 600;">${formatNumber(d['Stock Qty'])}</td>
          <td style="font-weight: 600; color: var(--accent-emerald);">${formatNumber(d['Sales Qty'])}</td>
          <td style="font-weight: 600; color: var(--accent-amber);">${d['Avg Sales'].toFixed(1)}</td>
          <td><span class="mini-status-pill ${getPerfColorClass(d['Performance'])}">${d['Performance']}</span></td>
          <td style="font-weight: 600; font-size: 0.8rem; color: #ec4899;">${d['ABC XYZ']}</td>
          <td style="color: var(--accent-cyan); font-weight: 600;">${formatCurrency(d['Stock Value'])}</td>
          <td><span class="mini-status-pill ${d['Stock Qty'] > 0 ? 'status-positive' : 'status-warning'}">${d['Create Status'] || (d['Stock Qty'] > 0 ? 'In Stock' : 'Out of Stock')}</span></td>
        </tr>
      `).join('');
    } else {
      if (sTableCount) sTableCount.textContent = 'No stock records found';
      if (sTableBody) sTableBody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 30px; color: var(--text-muted);">No stock data available for current filters.</td></tr>';
    }
  }

  function sortStockTable(key) {
    if (stockTableSort.key === key) {
      stockTableSort.dir = stockTableSort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      stockTableSort.key = key;
      stockTableSort.dir = 'desc';
    }
    renderOverview();
  }

  // ── Render: SALES ANALYSIS ──
  function renderSalesAnalysis() {
    const data = getFilteredSales();
    const salesVal = sumBy(data, 'Sales Value');
    const salesQty = sumBy(data, 'Sales Qty');
    const asp = salesQty > 0 ? salesVal / salesQty : 0;
    const disc = sumBy(data, 'Discount Value');

    document.getElementById('sales-kpi-value').textContent = formatCurrency(salesVal);
    setKPITooltip('sales-kpi-value', salesVal, true);
    document.getElementById('sales-kpi-qty').textContent = formatCompact(salesQty);
    setKPITooltip('sales-kpi-qty', salesQty);
    document.getElementById('sales-kpi-asp').textContent = formatCurrency(asp);
    setKPITooltip('sales-kpi-asp', asp, true);
    document.getElementById('sales-kpi-disc').textContent = formatCurrency(disc);
    setKPITooltip('sales-kpi-disc', disc, true);

    if (data.length === 0) {
      ['chart-sales-brand','chart-sales-prodtype','chart-sales-monthly','chart-sales-discount','chart-sales-mgh3'].forEach(destroyChart);
      document.getElementById('sales-top-articles').innerHTML = '<div class="empty-state" style="padding:14px;"><div class="empty-desc">No data</div></div>';
      return;
    }

    // Brand
    const byBrand = groupBy(data, d => d['Brand']||'Unknown');
    const brands = Object.entries(byBrand).map(([n,r]) => ({name:n, value:sumBy(r,'Sales Value')})).sort((a,b)=>b.value-a.value).slice(0,12);
    createChart('chart-sales-brand', { type:'bar', data: { labels:brands.map(b=>b.name), datasets:[{data:brands.map(b=>b.value),backgroundColor:COLORS.slice(0,brands.length).map(c=>c+'88'),borderColor:COLORS.slice(0,brands.length),borderWidth:1,borderRadius:5,maxBarThickness:35}]}, options:{indexAxis:'y', plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>formatCurrency(ctx.parsed.x)}}}, scales:{x:{grid:{color:'rgba(255,255,255,0.03)'},ticks:{color:'#5a6680',font:{size:10},callback:v=>{if(v>=1e9)return(v/1e9).toFixed(0)+'B';if(v>=1e6)return(v/1e6).toFixed(0)+'M';return(v/1e3).toFixed(0)+'K';}}},y:{grid:{display:false},ticks:{color:'#94a3b8',font:{size:10}}}}} });

    // Product Type
    const byPT = groupBy(data, d => d['Product Type']||'Unknown');
    const pts = Object.entries(byPT).map(([n,r])=>({name:n,qty:sumBy(r,'Sales Qty')})).sort((a,b)=>b.qty-a.qty).slice(0,10);
    createChart('chart-sales-prodtype', { type:'doughnut', data: { labels:pts.map(p=>p.name), datasets:[{data:pts.map(p=>p.qty),backgroundColor:COLORS.slice(0,pts.length),borderColor:'rgba(11,15,26,0.9)',borderWidth:2}]}, options:{cutout:'55%', plugins:{legend:{position:'right',labels:{font:{size:10}}},tooltip:{callbacks:{label:ctx=>ctx.label+': '+formatNumber(ctx.parsed)+' pcs'}}}} });

    // Monthly
    const byMonth = groupBy(data, d => d['Calendar Year-Month']);
    const months = Object.keys(byMonth).sort();
    createChart('chart-sales-monthly', { type:'bar', data: { labels:months, datasets:[{label:'Sales Value',data:months.map(m=>sumBy(byMonth[m],'Sales Value')),backgroundColor:'rgba(59,130,246,0.55)',borderColor:'#3b82f6',borderWidth:1,borderRadius:4,maxBarThickness:35},{label:'Discount',data:months.map(m=>sumBy(byMonth[m],'Discount Value')),backgroundColor:'rgba(244,63,94,0.45)',borderColor:'#f43f5e',borderWidth:1,borderRadius:4,maxBarThickness:35}]}, options:{plugins:{tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+formatCurrency(ctx.parsed.y)}}}} });

    // Top 10 articles
    const byArt = groupBy(data, d => d['Article Name']||d['Article']||'Unknown');
    const artRank = Object.entries(byArt).map(([n,r])=>({name:n,value:sumBy(r,'Sales Value'),qty:sumBy(r,'Sales Qty')})).sort((a,b)=>b.value-a.value).slice(0,10);
    document.getElementById('sales-top-articles').innerHTML = artRank.map((a,i)=>`<div class="ranking-item"><span class="rank-num">${i+1}</span><div class="rank-info"><div class="rank-name" title="${a.name}">${a.name}</div><div class="rank-meta">${formatNumber(a.qty)} pcs</div></div><div class="rank-value">${formatCurrency(a.value)}</div></div>`).join('');

    // Discount by brand
    const discBrands = Object.entries(byBrand).map(([n,r])=>({name:n,sales:sumBy(r,'Sales Value'),disc:sumBy(r,'Discount Value')})).sort((a,b)=>b.disc-a.disc).slice(0,10);
    createChart('chart-sales-discount', { type:'bar', data: { labels:discBrands.map(d=>d.name), datasets:[{label:'Sales',data:discBrands.map(d=>d.sales),backgroundColor:'rgba(59,130,246,0.5)',borderColor:'#3b82f6',borderWidth:1,borderRadius:4},{label:'Discount',data:discBrands.map(d=>d.disc),backgroundColor:'rgba(245,158,11,0.5)',borderColor:'#f59e0b',borderWidth:1,borderRadius:4}]}, options:{plugins:{tooltip:{callbacks:{label:ctx=>ctx.dataset.label+': '+formatCurrency(ctx.parsed.y)}}}} });

    // MGH Lvl 3
    const byMGH = groupBy(data, d => d['MGH Lvl 3']||'Unknown');
    const mgh = Object.entries(byMGH).map(([n,r])=>({name:n,value:sumBy(r,'Sales Value')})).sort((a,b)=>b.value-a.value).slice(0,10);
    createChart('chart-sales-mgh3', { type:'bar', data: { labels:mgh.map(m=>m.name), datasets:[{data:mgh.map(m=>m.value),backgroundColor:COLORS.slice(0,mgh.length).map(c=>c+'88'),borderColor:COLORS.slice(0,mgh.length),borderWidth:1,borderRadius:5,maxBarThickness:35}]}, options:{plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>formatCurrency(ctx.parsed.y)}}}} });
  }

  // ── Render: STOCK ANALYSIS ──
  function renderStockAnalysis() {
    const data = getFilteredStock();
    const stockVal = sumBy(data, 'Stock Value');
    const stockQty = sumBy(data, 'Stock Qty');
    const sites = new Set(data.map(d => d['Site Name']||d['Site'])).size;
    const skus = new Set(data.map(d => d['SKU'])).size;
    const avgSku = skus > 0 ? stockVal / skus : 0;

    document.getElementById('stock-kpi-value').textContent = formatCurrency(stockVal);
    setKPITooltip('stock-kpi-value', stockVal, true);
    document.getElementById('stock-kpi-qty').textContent = formatCompact(stockQty);
    setKPITooltip('stock-kpi-qty', stockQty);
    document.getElementById('stock-kpi-sites').textContent = formatNumber(sites);
    setKPITooltip('stock-kpi-sites', sites);
    document.getElementById('stock-kpi-avgsku').textContent = formatCurrency(avgSku);
    setKPITooltip('stock-kpi-avgsku', avgSku, true);

    if (data.length === 0) {
      ['chart-stock-brand-detail','chart-stock-site','chart-stock-monthly','chart-stock-classification','chart-stock-status'].forEach(destroyChart);
      document.getElementById('stock-top-articles').innerHTML = '<div class="empty-state" style="padding:14px;"><div class="empty-desc">No data</div></div>';
      return;
    }

    // Brand
    const byBrand = groupBy(data, d => d['Brand']||'Unknown');
    const brands = Object.entries(byBrand).map(([n,r])=>({name:n,value:sumBy(r,'Stock Value'),qty:sumBy(r,'Stock Qty')})).sort((a,b)=>b.value-a.value).slice(0,12);
    createChart('chart-stock-brand-detail', { type:'bar', data: { labels:brands.map(b=>b.name), datasets:[{label:'Stock Value',data:brands.map(b=>b.value),backgroundColor:'rgba(6,182,212,0.5)',borderColor:'#06b6d4',borderWidth:1,borderRadius:4,yAxisID:'y'},{label:'Stock Qty',type:'line',data:brands.map(b=>b.qty),borderColor:'#f59e0b',backgroundColor:'rgba(245,158,11,0.08)',pointBackgroundColor:'#f59e0b',pointRadius:4,tension:0.4,yAxisID:'y1'}]}, options:{scales:{y:{position:'left',grid:{color:'rgba(255,255,255,0.03)'},ticks:{color:'#06b6d4',font:{size:10},callback:v=>{if(v>=1e9)return(v/1e9).toFixed(0)+'B';if(v>=1e6)return(v/1e6).toFixed(0)+'M';return(v/1e3).toFixed(0)+'K';}}},y1:{position:'right',grid:{drawOnChartArea:false},ticks:{color:'#f59e0b',font:{size:10}}}},plugins:{tooltip:{callbacks:{label:ctx=>ctx.datasetIndex===0?'Value: '+formatCurrency(ctx.parsed.y):'Qty: '+formatNumber(ctx.parsed.y)}}}} });

    // Sites
    const bySite = groupBy(data, d => d['Site Name']||d['Site']||'Unknown');
    const siteList = Object.entries(bySite).map(([n,r])=>({name:n,value:sumBy(r,'Stock Value')})).sort((a,b)=>b.value-a.value).slice(0,10);
    createChart('chart-stock-site', { type:'bar', data: { labels:siteList.map(s=>s.name.length>22?s.name.slice(0,22)+'…':s.name), datasets:[{data:siteList.map(s=>s.value),backgroundColor:COLORS.slice(0,siteList.length).map(c=>c+'88'),borderColor:COLORS.slice(0,siteList.length),borderWidth:1,borderRadius:5,maxBarThickness:35}]}, options:{indexAxis:'y', plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>formatCurrency(ctx.parsed.x)}}}, scales:{x:{grid:{color:'rgba(255,255,255,0.03)'},ticks:{color:'#5a6680',font:{size:10},callback:v=>{if(v>=1e9)return(v/1e9).toFixed(0)+'B';if(v>=1e6)return(v/1e6).toFixed(0)+'M';return(v/1e3).toFixed(0)+'K';}}},y:{grid:{display:false},ticks:{color:'#94a3b8',font:{size:10}}}}} });

    // Monthly
    const byMonth = groupBy(data, d => d['Calendar Year-Month']);
    const months = Object.keys(byMonth).sort();
    createChart('chart-stock-monthly', { type:'line', data: { labels:months, datasets:[{label:'Stock Value',data:months.map(m=>sumBy(byMonth[m],'Stock Value')),borderColor:'#06b6d4',backgroundColor:'rgba(6,182,212,0.08)',fill:true,tension:0.4,pointRadius:4,pointBackgroundColor:'#06b6d4'},{label:'Stock Qty',data:months.map(m=>sumBy(byMonth[m],'Stock Qty')),borderColor:'#10b981',fill:false,tension:0.4,pointRadius:4,pointBackgroundColor:'#10b981',yAxisID:'y1'}]}, options:{scales:{y:{position:'left',grid:{color:'rgba(255,255,255,0.03)'},ticks:{color:'#06b6d4',font:{size:10},callback:v=>{if(v>=1e9)return(v/1e9).toFixed(0)+'B';if(v>=1e6)return(v/1e6).toFixed(0)+'M';return(v/1e3).toFixed(0)+'K';}}},y1:{position:'right',grid:{drawOnChartArea:false},ticks:{color:'#10b981',font:{size:10}}}},plugins:{tooltip:{callbacks:{label:ctx=>ctx.datasetIndex===0?'Value: '+formatCurrency(ctx.parsed.y):'Qty: '+formatNumber(ctx.parsed.y)}}}} });

    // Classification
    const byClas = groupBy(data, d => d['Prod_Classification']||'Unknown');
    const cls = Object.entries(byClas).map(([n,r])=>({name:n,value:sumBy(r,'Stock Value')})).sort((a,b)=>b.value-a.value).slice(0,8);
    createChart('chart-stock-classification', { type:'doughnut', data: { labels:cls.map(c=>c.name), datasets:[{data:cls.map(c=>c.value),backgroundColor:COLORS.slice(0,cls.length),borderColor:'rgba(11,15,26,0.9)',borderWidth:2}]}, options:{cutout:'55%', plugins:{legend:{position:'right',labels:{font:{size:10}}},tooltip:{callbacks:{label:ctx=>ctx.label+': '+formatCurrency(ctx.parsed)}}}} });

    // Status
    const byStat = groupBy(data, d => d['Creation Status']||'Unknown');
    const stats = Object.entries(byStat).map(([n,r])=>({name:n,value:sumBy(r,'Stock Value')})).sort((a,b)=>b.value-a.value);
    createChart('chart-stock-status', { type:'bar', data: { labels:stats.map(s=>s.name), datasets:[{data:stats.map(s=>s.value),backgroundColor:COLORS.slice(0,stats.length).map(c=>c+'88'),borderColor:COLORS.slice(0,stats.length),borderWidth:1,borderRadius:5,maxBarThickness:45}]}, options:{plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>formatCurrency(ctx.parsed.y)}}}} });

    // Top articles
    const byArt = groupBy(data, d => d['Article Name']||d['Article']||'Unknown');
    const artRank = Object.entries(byArt).map(([n,r])=>({name:n,value:sumBy(r,'Stock Value'),qty:sumBy(r,'Stock Qty')})).sort((a,b)=>b.value-a.value).slice(0,8);
    document.getElementById('stock-top-articles').innerHTML = artRank.map((a,i)=>`<div class="ranking-item"><span class="rank-num">${i+1}</span><div class="rank-info"><div class="rank-name" title="${a.name}">${a.name}</div><div class="rank-meta">${formatNumber(a.qty)} pcs</div></div><div class="rank-value">${formatCurrency(a.value)}</div></div>`).join('');
  }

  // ── Performance Analysis ──
  function renderPerformanceAnalysis() {
    if (!performanceData.length) return;
    const data = getGlobalFilteredData('performance');

    let totalHealthy = 0;
    let totalUnhealthy = 0;
    let totalQty = 0;
    let deadStockCount = 0;

    // Cluster mappings
    const clusterSehat = ['LAKU SEKALI', 'LAKU', 'CUKUP LAKU', 'STATEMENT'];
    const clusterTidakSehat = ['SLOW MOVING', 'DEAD STOCK', 'DISCOUNTINUE', 'NATIONAL PROMO'];

    data.forEach(d => {
      // Sum the quantities for these clusters
      const sehatSum = clusterSehat.reduce((acc, cat) => acc + parseNum(d[cat]), 0);
      const tidakSehatSum = clusterTidakSehat.reduce((acc, cat) => acc + parseNum(d[cat]), 0);
      
      totalHealthy += sehatSum;
      totalUnhealthy += tidakSehatSum;
      totalQty += parseNum(d['TOTAL']); // The TOTAL column
      deadStockCount += parseNum(d['DEAD STOCK']);
    });

    const hwRatio = totalQty > 0 ? ((totalHealthy / totalQty) * 100).toFixed(1) : 0;
    const uwRatio = totalQty > 0 ? ((totalUnhealthy / totalQty) * 100).toFixed(1) : 0;

    document.getElementById('kpi-perf-total-qty').textContent = formatCompact(totalQty);
    setKPITooltip('kpi-perf-total-qty', totalQty);
    document.getElementById('kpi-perf-healthy').textContent = hwRatio + '%';
    setKPITooltip('kpi-perf-healthy', totalHealthy);
    document.getElementById('kpi-perf-healthy-sub').textContent = formatCompact(totalHealthy) + ' qty';
    document.getElementById('kpi-perf-unhealthy').textContent = uwRatio + '%';
    setKPITooltip('kpi-perf-unhealthy', totalUnhealthy);
    document.getElementById('kpi-perf-unhealthy-sub').textContent = formatCompact(totalUnhealthy) + ' qty';
    document.getElementById('kpi-perf-dead').textContent = formatCompact(deadStockCount);
    setKPITooltip('kpi-perf-dead', deadStockCount);

    // Render Charts
    // Breakdown pie/donut chart
    createChart('chart-perf-cluster', {
      type: 'doughnut',
      data: {
        labels: ['Barang Sehat', 'Barang Tidak Sehat'],
        datasets: [{
          data: [totalHealthy, totalUnhealthy],
          backgroundColor: ['#10b981', '#f43f5e'],
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: { cutout: '65%' }
    });

    // Unhealthy goods by Brand
    const brandMap = groupBy(data, d => d['Brand'] || 'Unknown Brand');
    const brandUnhealthy = Object.entries(brandMap).map(([n, d]) => {
      return { name: n, val: d.reduce((a, b) => a + clusterTidakSehat.reduce((ac, cat) => ac + parseNum(b[cat]), 0), 0) };
    }).filter(x => x.val > 0).sort((a,b) => b.val - a.val).slice(0, 10);

    createChart('chart-perf-brand', {
      type: 'bar',
      data: {
        labels: brandUnhealthy.map(b => b.name),
        datasets: [{
          label: 'Tidak Sehat Qty',
          data: brandUnhealthy.map(b => b.val),
          backgroundColor: '#f43f5e',
          borderRadius: 4
        }]
      },
      options: { indexAxis: 'y', plugins: { legend: { display: false } } }
    });

    // Performance Trend Chart
    const months = [...new Set(data.map(d => d['Calendar Year-Month']).filter(Boolean))].sort();
    if (months.length > 0) {
      const byMonth = groupBy(data, d => d['Calendar Year-Month']);
      createChart('chart-perf-trend', {
        type: 'line',
        data: {
          labels: months,
          datasets: [
            {
              label: 'Barang Sehat',
              data: months.map(m => {
                const rows = byMonth[m] || [];
                const healthy = rows.reduce((s, d) => s + clusterSehat.reduce((ac, cat) => ac + parseNum(d[cat]), 0), 0);
                const total = rows.reduce((s, d) => s + parseNum(d['TOTAL']), 0);
                return total > 0 ? ((healthy / total) * 100).toFixed(1) : 0;
              }),
              borderColor: '#10b981',
              backgroundColor: 'rgba(16,185,129,0.08)',
              fill: true, tension: 0.4, pointRadius: 4
            },
            {
              label: 'Barang Tidak Sehat',
              data: months.map(m => {
                const rows = byMonth[m] || [];
                const unhealthy = rows.reduce((s, d) => s + clusterTidakSehat.reduce((ac, cat) => ac + parseNum(d[cat]), 0), 0);
                const total = rows.reduce((s, d) => s + parseNum(d['TOTAL']), 0);
                return total > 0 ? ((unhealthy / total) * 100).toFixed(1) : 0;
              }),
              borderColor: '#f43f5e',
              backgroundColor: 'rgba(244,63,94,0.08)',
              fill: true, tension: 0.4, pointRadius: 4
            }
          ]
        },
        options: {
          scales: {
            y: { min: 0, max: 100, ticks: { callback: v => v + '%' } }
          },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => ctx.dataset.label + ': ' + ctx.parsed.y + '%' } },
            datalabels: {
              display: true,
              align: 'top',
              anchor: 'end',
              formatter: v => v + '%',
              font: { size: 9, weight: 'bold' },
              color: ctx => ctx.dataset.borderColor,
              padding: 4
            }
          }
        }
      });
    } else destroyChart('chart-perf-trend');

    // Populate Performance Table
    const tableBody = document.getElementById('perf-table-body');
    if (tableBody) {
      // Find a column that might represent the "Product Status"
      // Since the original data structure might have labels as columns or a specific status column
      const tableRows = data.slice(0, 100).map(d => {
        // Find which status column has a value, or use a "Product Status" column if exists
        let label = d['Product Status'] || d['Status'] || '';
        
        // If label is empty, try to find it from the quantity columns
        if (!label) {
          const allStatuses = [...clusterSehat, ...clusterTidakSehat];
          const found = allStatuses.find(s => parseNum(d[s]) > 0);
          if (found) label = found;
        }

        let perfStatus = '-';
        let color = 'inherit';
        
        if (clusterSehat.includes(label)) {
          perfStatus = 'BARANG SEHAT';
          color = '#10b981';
        } else if (clusterTidakSehat.includes(label)) {
          perfStatus = 'BARANG TIDAK SEHAT';
          color = '#f43f5e';
        }

        const article = d['Article'] || d['SKU'] || '-';
        const name = d['SKU Name'] || d['Article Name'] || '-';
        const brand = d['Brand'] || 'Unknown';

        return `
          <tr>
            <td>${article}</td>
            <td title="${name}">${name}</td>
            <td>${brand}</td>
            <td><span class="badge" style="background: rgba(255,255,255,0.05); padding: 2px 8px; border-radius: 4px; font-size: 0.7rem;">${label || '-'}</span></td>
            <td style="font-weight:600; color:${color}; font-size:0.75rem;">${perfStatus}</td>
          </tr>
        `;
      }).join('');
      
      tableBody.innerHTML = tableRows || '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">No performance records found</td></tr>';
    }
  }

  // ── Warehouse Analysis ──
  function renderWarehouseAnalysis() {
    if (!warehouseData.length) return;
    const data = getGlobalFilteredData('warehouse');
    
    const totalQty = sumBy(data, 'Stock Qty');
    const totalValue = data.reduce((a,b) => a + (parseNum(b['Stock Qty']) * parseNum(b['Article Price'])), 0);
    const uniqueArticles = new Set(data.map(d => d['Article'])).size;
    const avgMin = data.length ? sumBy(data, 'Minimum Qty per Pack') / data.length : 0;

    document.getElementById('kpi-wh-qty').textContent = formatCompact(totalQty);
    setKPITooltip('kpi-wh-qty', totalQty);
    document.getElementById('kpi-wh-value').textContent = formatCurrency(totalValue);
    setKPITooltip('kpi-wh-value', totalValue, true);
    document.getElementById('kpi-wh-articles').textContent = formatNumber(uniqueArticles);
    setKPITooltip('kpi-wh-articles', uniqueArticles);
    document.getElementById('kpi-wh-avg-min').textContent = avgMin.toFixed(1);
    setKPITooltip('kpi-wh-avg-min', avgMin);

    // Stock by brand
    const brandMap = groupBy(data, d => d['Brand'] || 'Unknown');
    const brandRank = Object.entries(brandMap).map(([n, r]) => ({
      name: n, qty: sumBy(r, 'Stock Qty')
    })).sort((a,b) => b.qty - a.qty).slice(0, 10);

    createChart('chart-wh-brand', {
      type: 'bar',
      data: {
        labels: brandRank.map(b => b.name),
        datasets: [{
          label: 'Stock Qty',
          data: brandRank.map(b => b.qty),
          backgroundColor: '#f97316',
          borderRadius: 4
        }]
      },
      options: { plugins: { legend: { display: false } } }
    });

    // Stock by merchandise category
    const catMap = groupBy(data, d => d['Merchandise Category'] || d['Prod_Classification'] || 'Other');
    const catRank = Object.entries(catMap).map(([n, r]) => ({
      name: n, qty: sumBy(r, 'Stock Qty')
    })).sort((a,b) => b.qty - a.qty).slice(0, 5);

    createChart('chart-wh-category', {
      type: 'pie',
      data: {
        labels: catRank.map(c => c.name),
        datasets: [{
          data: catRank.map(c => c.qty),
          backgroundColor: COLORS.slice(0, 5),
          borderWidth: 0
        }]
      }
    });
  }

  // ── Events ──
  function setupEvents() {
    document.getElementById('menu-toggle')?.addEventListener('click', () => {
        if (window.innerWidth <= 768) {
            document.querySelector('.sidebar').classList.toggle('open');
        } else {
            document.body.classList.toggle('sidebar-collapsed');
        }
    });

    document.querySelectorAll('.nav-item[data-page]').forEach(item => {
      item.addEventListener('click', () => {
          navigateTo(item.dataset.page);
          if (window.innerWidth <= 768) {
              document.querySelector('.sidebar').classList.remove('open');
          }
      });
    });

    document.getElementById('btn-refresh-data').addEventListener('click', async () => {
      showToast('Refreshing...', 'info');
      await loadFromDB();
      populateAllFilters();
      renderOverview();
      renderSalesAnalysis();
      renderStockAnalysis();
      updateLiveDate();
      updateConnectedBadge();
      showToast('Dashboard refreshed!', 'success');
    });

    setupFileImport('file-sales', 'drop-sales', 'sales');
    setupFileImport('file-stock', 'drop-stock', 'stock');
    setupFileImport('file-performance', 'drop-performance', 'performance');
    setupFileImport('file-warehouse', 'drop-warehouse', 'warehouse');
    setupFileImport('file-images', 'drop-images', 'images');
    setupFileImport('file-targets', 'drop-targets', 'targets');
    setupFileImport('file-intransit', 'drop-intransit', 'intransit');
    setupFileImport('file-abcxyz', 'drop-abcxyz', 'abcxyz');
    setupFileImport('file-master', 'drop-master', 'master');

    // Intransit specific filters
    ['it-filter-article', 'it-filter-shipto', 'it-filter-class', 'it-filter-month', 'it-filter-week'].forEach(id => {
      document.getElementById(id)?.addEventListener('change', () => {
        populateIntransitFilters();
        renderIntransit();
      });
    });

    // ABC XYZ specific filters
    ['af-site', 'af-brand', 'af-class', 'af-mgh3', 'af-mgh4', 'af-status'].forEach(id => {
      document.getElementById(id)?.addEventListener('change', () => {
        populateAbcxyzFilters();
        renderAbcxyzAnalysis();
      });
    });

    // Intransit search
    let itTimeout;
    document.getElementById('intransit-search')?.addEventListener('input', () => {
      clearTimeout(itTimeout);
      itTimeout = setTimeout(renderIntransit, 300);
    });

    // Mode toggle (Replace / Append)
    document.querySelectorAll('.mode-toggle').forEach(toggle => {
      toggle.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          toggle.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          toggle.dataset.mode = btn.dataset.val;
        });
      });
    });

    document.getElementById('btn-process-imports')?.addEventListener('click', async () => {
      const types = ['sales', 'stock', 'performance', 'warehouse', 'images', 'targets', 'intransit', 'abcxyz', 'master'];
      let processed = 0;
      
      for (const type of types) {
        const input = document.getElementById(`file-${type}`);
        if (input && input.files && input.files.length > 0) {
          await importData(type, input.files[0]);
          input.value = ''; // clear out input
          processed++;
        }
      }

      if (processed === 0) {
        showToast('Please select at least one file before processing.', 'warning');
      }
    });

    // Global filters - auto-apply on change
    ['gf-period','gf-brand','gf-subbrand','gf-channel','gf-create-status','gf-company','gf-site',
     'gf-mgh3','gf-mgh4','gf-classification','gf-type','gf-story'
    ].forEach(id => {
      document.getElementById(id)?.addEventListener('change', () => {
        populateAllFilters();
        renderAll();
      });
    });

    let searchTimeout;
    document.getElementById('gf-search')?.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(renderAll, 300);
    });

    // Top Articles Mode Toggle
    document.getElementById('toggle-top-art')?.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const parent = btn.closest('.pill-toggle');
        parent.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        topArtMode = btn.dataset.mode;
        renderOverview();
      });
    });

    // Top Articles Limit Toggle
    document.getElementById('toggle-top-art-limit')?.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const parent = btn.closest('.pill-toggle');
        parent.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        topArtLimit = parseInt(btn.dataset.limit) || 10;
        renderOverview();
      });
    });

    document.getElementById('btn-reset-filters')?.addEventListener('click', () => {
      document.querySelectorAll('.multi-select').forEach(el => {
        el.dataset.selected = '[]';
        el.querySelectorAll('.ms-option').forEach(o => o.classList.remove('selected'));
        updateMultiSelectDisplay(el);
      });
      const searchInput = document.getElementById('gf-search');
      if (searchInput) searchInput.value = "";
      
      populateAllFilters();
      renderAll();
      showToast('Filters cleared', 'info');
    });

    // Close multi-select on outside click
    window.addEventListener('click', () => {
      document.querySelectorAll('.multi-select.open').forEach(m => m.classList.remove('open'));
    });

    document.getElementById('btn-close-modal-product')?.addEventListener('click', () => closeModal('modal-product'));
    window.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal')) closeModal(e.target.id);
    });
  }

  function renderAll() {
    renderOverview();
    renderSalesAnalysis();
    renderStockAnalysis();
    if (document.getElementById('page-performance')) renderPerformanceAnalysis();
    if (document.getElementById('page-warehouse')) renderWarehouseAnalysis();
    if (document.getElementById('page-abcxyz')) renderAbcxyzAnalysis();
  }

  function setupFileImport(inputId, dropId, type) {
    const input = document.getElementById(inputId);
    if (input) {
      input.addEventListener('change', e => {
        if (e.target.files.length) {
          const statusEl = document.getElementById(`status-${type}`);
          statusEl.innerHTML = `<span class="status-text warning" style="color:#eab308; display:flex; align-items:center; gap:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> 
            Ready: ${e.target.files[0].name}
          </span>`;
        }
      });
    }
  }

  async function loadFromDB() {
    try {
      const snap = await fbDb.ref('_metadata/lastUpdated').once('value');
      const cloudTs = snap.val() || '0';
      const localTs = localStorage.getItem('eiger_lastUpdated');

      if (cloudTs.toString() === localTs && localTs !== '0' && localTs !== null) {
        showToast('Loading securely from Local Cache (0s)', 'success');
        salesData = await LocalCache.getAll(STORES.sales);
        stockData = await LocalCache.getAll(STORES.stock);
        performanceData = await LocalCache.getAll(STORES.performance);
        warehouseData = await LocalCache.getAll(STORES.warehouse);
        productImagesData = await LocalCache.getAll(STORES.images);
        targetSalesData = await LocalCache.getAll(STORES.targets);
        intransitData = await LocalCache.getAll(STORES.intransit);
        abcxyzData = await LocalCache.getAll(STORES.abcxyz);
        masterData = await LocalCache.getAll(STORES.master);
        const hData = await LocalCache.getAll(STORES.history);
        importHistoryData = hData.sort((a,b) => b.timestamp - a.timestamp);
      } else {
        showToast('Syncing latest Database from Cloud...', 'info');
        salesData = await dbGetAll(STORES.sales);
        stockData = await dbGetAll(STORES.stock);
        performanceData = await dbGetAll(STORES.performance);
        warehouseData = await dbGetAll(STORES.warehouse);
        productImagesData = await dbGetAll(STORES.images);
        targetSalesData = await dbGetAll(STORES.targets);
        intransitData = await dbGetAll(STORES.intransit);
        abcxyzData = await dbGetAll(STORES.abcxyz);
        masterData = await dbGetAll(STORES.master);
        const hData = await dbGetAll(STORES.history);
        importHistoryData = hData.sort((a,b) => b.timestamp - a.timestamp);

        // Seed Cache
        localStorage.setItem('eiger_lastUpdated', cloudTs.toString());
        await LocalCache.setAll(STORES.sales, salesData);
        await LocalCache.setAll(STORES.stock, stockData);
        await LocalCache.setAll(STORES.performance, performanceData);
        await LocalCache.setAll(STORES.warehouse, warehouseData);
        await LocalCache.setAll(STORES.images, productImagesData);
        await LocalCache.setAll(STORES.targets, targetSalesData);
        await LocalCache.setAll(STORES.intransit, intransitData);
        await LocalCache.setAll(STORES.abcxyz, abcxyzData);
        await LocalCache.setAll(STORES.master, masterData);
        await LocalCache.setAll(STORES.history, importHistoryData);
      }
    } catch (e) { console.error('DB load error:', e); }
  }

  async function deleteHistory(id) {
    if (!confirm('Are you sure you want to delete this imported data? This will permanently remove all records for this file.')) return;
    try {
      const entry = importHistoryData.find(h => h.id === id);
      if (entry) {
        const storeMap = { 
          sales: STORES.sales, stock: STORES.stock, performance: STORES.performance, 
          warehouse: STORES.warehouse, images: STORES.images, targets: STORES.targets,
          intransit: STORES.intransit, abcxyz: STORES.abcxyz, master: STORES.master
        };
        const storeName = storeMap[entry.type];
        
        if (entry.importId) {
          await dbDeleteByImportId(storeName, entry.importId);
        } else {
          // Fallback legacy behavior: clear store if no importId
          await dbClear(storeName);
        }
        
        await dbDelete(STORES.history, id);
        await loadFromDB();
        
        renderImportHistory();
        populateAllFilters();
        renderAll();
        updateLiveDate();
        updateConnectedBadge();
        showToast(`Data file removed`, 'success');
      }
    } catch (e) { showToast('Error deleting', 'error'); }
  }

  async function clearAllData() {
    if (!confirm('Are you sure you want to clear ALL imported data?\n\nThis action cannot be undone and will permanently delete all records across all modules.')) return;
    try {
      await dbClear(STORES.sales);
      await dbClear(STORES.stock);
      await dbClear(STORES.performance);
      await dbClear(STORES.warehouse);
      await dbClear(STORES.images);
      await dbClear(STORES.targets);
      await dbClear(STORES.intransit);
      await dbClear(STORES.abcxyz);
      await dbClear(STORES.history);
      
      salesData = [];
      stockData = [];
      performanceData = [];
      warehouseData = [];
      abcxyzData = [];
      importHistoryData = [];
      
      renderImportHistory();
      populateAllFilters();
      renderAll();
      updateLiveDate();
      updateConnectedBadge();
      
      const previewCard = document.getElementById('data-preview-container');
      if (previewCard) previewCard.style.display = 'none';

      // Reset UI statuses
      ['sales', 'stock', 'performance', 'warehouse', 'abcxyz'].forEach(type => {
        const el = document.getElementById(`status-${type}`);
        if(el) el.innerHTML = '<span class="status-default">No file selected</span>';
      });

      showToast('All database records cleared sequentially', 'success');
    } catch (e) { 
      showToast('Error clearing data', 'error'); 
    }
  }

  // ── Authentication ──
  function checkAuth() {
    if (sessionStorage.getItem('eiger_session') === 'authorized') {
      showAppLayout();
      return true;
    }
    return false;
  }

  async function handleLogin(e) {
    if (e) e.preventDefault();
    const user = document.getElementById('username')?.value;
    const pass = document.getElementById('password')?.value;
    const errorEl = document.getElementById('login-error');

    try {
      if (!db) db = await openDB();
      const users = await dbGetAll(STORES.users);
      const match = users.find(u => u.username === user && u.password === pass);

      if (match) {
        sessionStorage.setItem('eiger_session', 'authorized');
        sessionStorage.setItem('eiger_user', JSON.stringify(match));
        showToast(`Welcome back, ${match.username}`, 'success');
        showAppLayout();
        await startApp();
      } else {
        if (errorEl) {
          errorEl.textContent = 'Invalid username or password';
          errorEl.style.display = 'block';
        }
        showToast('Authentication failed', 'error');
      }
    } catch (err) {
      showToast('Error validating login', 'error');
      console.error(err);
    }
  }

  // ── Settings Module ──
  async function renderSettings() {
    setupIdleTracking(); // Ensure timer reset on interaction
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;

    const form = document.getElementById('create-user-form');
    if (form && !form.dataset.bound) {
      form.addEventListener('submit', handleCreateUser);
      form.dataset.bound = 'true';
    }

    try {
      const users = await dbGetAll(STORES.users);
      tbody.innerHTML = users.map(u => {
        const roleStr = u.role || (u.isDefault ? 'Admin' : 'User');
        const roleColor = roleStr === 'Admin' ? 'var(--accent-emerald)' : (roleStr === 'Viewer' ? 'var(--text-muted)' : 'var(--accent-indigo)');
        
        return `
        <tr>
          <td style="font-weight: 500;">${u.username} ${u.isDefault ? '<span style="font-size:0.6rem; color:var(--accent-emerald); border: 1px solid currentColor; padding: 2px 4px; border-radius:3px; margin-left:6px;">MASTER</span>' : ''}</td>
          <td><span style="font-size:0.75rem; padding: 4px 8px; border-radius: 4px; border: 1px solid ${roleColor}; color: ${roleColor};">${roleStr}</span></td>
          <td><span style="background: rgba(255,255,255,0.05); padding: 4px 8px; border-radius: 4px;">${u.companyCode}</span></td>
          <td style="text-align: center;">
            ${u.isDefault ? 
              '' : 
              `<button onclick="app.editUser(${u.id})" style="background:transparent; border:none; color:var(--accent-indigo); cursor:pointer; margin-right: 8px;" title="Edit User">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
               </button>
               <button onclick="app.deleteUser(${u.id})" style="background:transparent; border:none; color:var(--accent-rose); cursor:pointer;" title="Delete User">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
               </button>`
            }
          </td>
        </tr>
      `}).join('');
    } catch (e) {
      showToast('Failed to load users', 'error');
    }
  }

  async function handleCreateUser(e) {
    if (e) e.preventDefault();
    const editIdStr = document.getElementById('edit-user-id')?.value;
    const username = document.getElementById('new-username')?.value.trim();
    const password = document.getElementById('new-password')?.value.trim();
    const companyCode = document.getElementById('new-company-code')?.value.trim().toUpperCase();
    const role = document.getElementById('new-role')?.value || 'User';
    const pagesAccess = Array.from(document.querySelectorAll('input[name="page-access"]:checked')).map(cb => cb.value);

    if (!username || !password || !companyCode) return showToast('Please fill all fields', 'error');

    try {
      const users = await dbGetAll(STORES.users);
      if (editIdStr) {
          const editId = parseInt(editIdStr);
          const existingUser = users.find(u => u.username === username && u.id !== editId);
          if (existingUser) return showToast('Username already exists', 'error');
          
          await dbPut(STORES.users, { id: editId, username, password, companyCode, role, pagesAccess });
          showToast('User updated successfully', 'success');
          cancelEditUser();
      } else {
          if (users.some(u => u.username === username)) {
            return showToast('Username already exists', 'error');
          }
          await dbAdd(STORES.users, { username, password, companyCode, role, pagesAccess });
          showToast('User created successfully', 'success');
          document.getElementById('create-user-form').reset();
      }
      renderSettings();
    } catch (err) {
      showToast('Failed to save user', 'error');
    }
  }

  async function editUser(id) {
     try {
         const users = await dbGetAll(STORES.users);
         const user = users.find(u => u.id === id);
         if (!user) return;

         document.getElementById('edit-user-id').value = user.id;
         document.getElementById('new-username').value = user.username;
         document.getElementById('new-password').value = user.password;
         document.getElementById('new-company-code').value = user.companyCode;
         document.getElementById('new-role').value = user.role || 'User';
         
         document.querySelectorAll('input[name="page-access"]').forEach(cb => {
             cb.checked = user.pagesAccess ? user.pagesAccess.includes(cb.value) : true;
         });

         document.getElementById('btn-save-user').textContent = 'Update User';
         document.getElementById('btn-cancel-edit').style.display = 'block';
         showToast('Editing user: ' + user.username, 'info');
     } catch(e) {
         showToast('Failed to load user', 'error');
     }
  }

  function cancelEditUser() {
      document.getElementById('create-user-form').reset();
      document.getElementById('edit-user-id').value = '';
      document.getElementById('btn-save-user').textContent = 'Register User';
      document.getElementById('btn-cancel-edit').style.display = 'none';
      document.querySelectorAll('input[name="page-access"]').forEach(cb => cb.checked = true);
  }

  async function deleteUser(id) {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;
    try {
      await dbDelete(STORES.users, id);
      showToast('User deleted successfully', 'success');
      renderSettings();
    } catch (e) {
      showToast('Failed to delete user', 'error');
    }
  }

  function showAppLayout() {
    const login = document.getElementById('login-screen');
    const app = document.getElementById('app-layout');
    if (login) login.style.display = 'none';
    if (app) app.style.display = 'flex';
    
    // Apply role-based visibility
    try {
      const userStr = sessionStorage.getItem('eiger_user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const isAdmin = user.isDefault || user.role === 'Admin';
        const isViewer = user.role === 'Viewer';

        // 1. Settings Navigation strictness
        const settingsNav = document.getElementById('nav-settings');
        if (settingsNav) settingsNav.style.display = isAdmin ? 'flex' : 'none';

        let firstAvailablePage = null;

        // 2. Extrapolate page access arrays
        document.querySelectorAll('.nav-item[data-page]').forEach(nav => {
            const pid = nav.dataset.page;
            if (pid === 'settings') return; // Admin guarded above
            
            if (user.pagesAccess) {
                // Determine if this nav element should be rendered
                const isAllowed = user.pagesAccess.includes(pid);
                nav.style.display = isAllowed ? 'flex' : 'none';
                if (isAllowed && !firstAvailablePage) firstAvailablePage = pid;
            } else {
                if (!firstAvailablePage) firstAvailablePage = pid;
            }
        });

        // 3. Read-Only Enforcement for Viewer mode
        if (isViewer) {
            const btnRefresh = document.getElementById('btn-refresh-data');
            if (btnRefresh) btnRefresh.style.display = 'none';
            // Disable all actionable file uploads
            document.querySelectorAll('input[type="file"]').forEach(i => i.disabled = true);
            
            // Re-label to prevent user confusion
            const dbTitle = document.querySelector('#page-import .chart-title');
            if (dbTitle) dbTitle.textContent = 'Database Upload (Access Denied - Read Only Mode)';
        }

        // Final sanity check for initial routing load
        if (firstAvailablePage) navigateTo(firstAvailablePage);
      }
    } catch (e) {
      console.error('Failed to parse user session', e);
    }
  }

  let idleTimer;
  const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (sessionStorage.getItem('eiger_session') === 'authorized') {
      idleTimer = setTimeout(() => {
        alert('Session expired due to inactivity. Please login again.');
        logout();
      }, IDLE_TIMEOUT_MS);
    }
  }

  function setupIdleTracking() {
    ['mousemove', 'keydown', 'click', 'scroll'].forEach(evt => {
      window.addEventListener(evt, resetIdleTimer);
    });
    resetIdleTimer();
  }

  function logout() {
    sessionStorage.removeItem('eiger_session');
    location.reload();
  }

  async function startApp() {
    try {
      db = await openDB();
      await loadFromDB();
      setupEvents();
      populateAllFilters();
      populateIntransitFilters();
      populateAbcxyzFilters();
      renderImportHistory();
      renderAll();
      updateLiveDate();
      updateConnectedBadge();
      setupIdleTracking();
      console.log('📦 Dashboard data loaded');
    } catch (e) {
      console.error('Start error:', e);
      showToast('Data load failed', 'error');
    }
  }

  // ── ABC XYZ Analysis ──
  function renderAbcxyzAnalysis() {
    const fAbcxyz = getAbcxyzFilteredData();
    if (!abcxyzData.length) return; // Keep running if fAbcxyz is empty but base isn't, so UI clears gracefully

    let totalValue = sumBy(fAbcxyz, 'Total Sales Value');
    let totalQty = sumBy(fAbcxyz, 'Total Sales Qty');
    const abcxyzUniqueSkuCount = new Set(fAbcxyz.map(d => d['SKU'])).size;

    // Cross-check with latest stock month
    let stockSkus = new Set();
    const fStockData = getGlobalFilteredData('stock');
    if (fStockData && fStockData.length > 0) {
      const stockMonths = [...new Set(fStockData.map(d => d['Calendar Year-Month']))];
      if (stockMonths.length) {
        const latestMonth = stockMonths.sort()[stockMonths.length - 1];
        const currentStockItems = fStockData.filter(d => d['Calendar Year-Month'] === latestMonth);
        stockSkus = new Set(currentStockItems.map(d => d['SKU']));
      }
    }

    // Match Table Logic: Count across all records (including multi-site entries)
    const totalAbcxyzRecords = fAbcxyz.length;
    const recordsWithStock = fAbcxyz.filter(d => d['SKU'] && stockSkus.has(d['SKU'])).length;
    const ratioStockABC = totalAbcxyzRecords > 0 ? ((recordsWithStock / totalAbcxyzRecords) * 100).toFixed(2) : '0.00';

    const skuKpi = document.getElementById('kpi-abc-total-sku');
    if (skuKpi) skuKpi.textContent = formatNumber(abcxyzUniqueSkuCount);
    
    const qtyKpi = document.getElementById('kpi-abc-qty');
    if (qtyKpi) { qtyKpi.textContent = formatCompact(totalQty); setKPITooltip('kpi-abc-qty', totalQty); }

    const valKpi = document.getElementById('kpi-abc-value');
    if (valKpi) { valKpi.textContent = formatCurrency(totalValue); setKPITooltip('kpi-abc-value', totalValue, true); }
    
    const ratioKpi = document.getElementById('kpi-abc-ratio');
    if (ratioKpi) ratioKpi.textContent = ratioStockABC + '%';

    // Bar Chart 1: ABC XYZ by Count SKU
    const byAbcXyz = groupBy(fAbcxyz, d => d['ABC XYZ'] || 'Unknown');
    const axKeys = Object.keys(byAbcXyz).sort();
    createChart('chart-abcxyz-count', {
      type: 'bar',
      data: {
        labels: axKeys,
        datasets: [{
          label: 'SKU Frequency',
          data: axKeys.map(k => byAbcXyz[k].length),
          backgroundColor: '#3b82f6',
          borderRadius: 4
        }]
      },
      options: { plugins: { legend: { display: false } } }
    });

    // ABC XYZ Contribution Table
    const totalSkuHistory = fAbcxyz.length || 1;
    const categoryFlags = {
      'AX': 'High sales + stable demand',
      'BX': 'Medium sales + stable demand',
      'CX': 'Low sales + stable demand',
      'AY': 'High sales + seasonal demand',
      'BY': 'Medium sales + seasonal demand',
      'CY': 'Low sales + seasonal demand',
      'AZ': 'High sales + unpredictable demand',
      'BZ': 'Medium sales + unpredictable demand',
      'CZ': 'Low sales + unpredictable demand'
    };

    // Render Contribution Table
    const tBodyContribution = document.getElementById('tbody-abcxyz-contribution');
    if (tBodyContribution) {
      const rows = Object.keys(categoryFlags).map(cat => {
        const historyItems = byAbcXyz[cat] || [];
        const skuHistoryCount = historyItems.length;
        const skuStockCount = historyItems.filter(d => stockSkus.has(d['SKU'])).length;
        const stockPct = skuHistoryCount > 0 ? ((skuStockCount / skuHistoryCount) * 100).toFixed(2) : '0.00';
        const contPct = ((skuHistoryCount / totalSkuHistory) * 100).toFixed(2);

        return `
          <tr>
            <td style="font-weight:600; color:var(--accent-blue);">${cat}</td>
            <td style="font-size:0.75rem;">${categoryFlags[cat]}</td>
            <td style="text-align:right">${formatNumber(skuHistoryCount)}</td>
            <td style="text-align:right">${formatNumber(skuStockCount)}</td>
            <td style="text-align:right; font-weight:600; color:var(--accent-cyan);">${stockPct}%</td>
            <td style="text-align:right; font-weight:600; color:var(--accent-emerald);">${contPct}%</td>
          </tr>
        `;
      }).join('');
      tBodyContribution.innerHTML = rows;
    }

    // Create lookup for Master data
    const masterMap = {};
    const masterArticleMap = {};
    masterData.forEach(m => {
      if (m.SKU) masterMap[String(m.SKU).trim()] = m['Creation Status'];
      if (m.Article) masterArticleMap[String(m.Article).trim()] = m['Creation Status'];
    });
    const getStatus = (item) => {
      const sku = String(item['SKU'] || '').trim();
      const article = String(item['Article'] || '').trim();
      return masterMap[sku] || masterArticleMap[article] || 'Unknown';
    };

    // Sort & Render Table
    let tableData = [...fAbcxyz];
    const { key, dir } = abcxyzTableSort;
    tableData.sort((a,b) => {
      let vA = a[key] ?? 0;
      let vB = b[key] ?? 0;
      if (key === 'Total Sales Value' || key === 'Total Sales Qty') {
        vA = Number(vA) || 0; vB = Number(vB) || 0;
      }
      if (typeof vA === 'string' && typeof vB === 'string') return dir === 'asc' ? vA.localeCompare(vB) : vB.localeCompare(vA);
      return dir === 'asc' ? vA - vB : vB - vA;
    });

    const tbody = document.getElementById('tbody-abcxyz-full');
    if (tbody) {
      tbody.innerHTML = tableData.slice(0, 100).map(d => `
        <tr>
          <td style="font-weight:600; color:var(--text-bright);">${d['SKU'] || '-'}</td>
          <td title="${d['SKU Name']}" style="font-size:0.75rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:250px;">${d['SKU Name'] || '-'}</td>
          <td style="font-size:0.75rem; color:var(--text-muted);">${getStatus(d)}</td>
          <td style="font-size:0.75rem;">${d['Site'] || '-'}</td>
          <td>${d['Brand'] || '-'}</td>
          <td style="font-weight:600;">${formatNumber(d['Total Sales Qty'])}</td>
          <td style="font-weight:600; color:var(--accent-emerald);">${formatCurrency(d['Total Sales Value'])}</td>
          <td>${d['Prod Classification'] || '-'}</td>
          <td><span class="mini-status-pill ${d['ABC XYZ']?.startsWith('A')?'status-positive':d['ABC XYZ']?.startsWith('B')?'status-warning':'status-negative'}">${d['ABC XYZ'] || '-'}</span></td>
          <td style="font-size:0.75rem; color:var(--text-muted);">${d['Flagging'] || '-'}</td>
        </tr>
      `).join('');
    }
  }

  function sortAbcxyzTable(key) {
    if (abcxyzTableSort.key === key) {
      abcxyzTableSort.dir = abcxyzTableSort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      abcxyzTableSort.key = key;
      abcxyzTableSort.dir = 'desc';
    }
    renderAbcxyzAnalysis();
    document.querySelectorAll('#table-abcxyz-full th.sortable').forEach(th => {
      th.classList.remove('active', 'asc', 'desc');
      const thKey = th.getAttribute('onclick').match(/'(.*?)'/)[1];
      if (thKey === abcxyzTableSort.key) {
        th.classList.add('active', abcxyzTableSort.dir);
        th.querySelector('.sort-icon').textContent = abcxyzTableSort.dir === 'asc' ? '↑' : '↓';
      } else {
        th.querySelector('.sort-icon').textContent = '⇅';
      }
    });
  }

  // ── Init ──
  async function init() {
    // Bind login form
    document.getElementById('login-form')?.addEventListener('submit', handleLogin);
    
    // Auth Check
    if (!checkAuth()) return;
    
    await startApp();
  }

  function renderIntransit() {
    const search = (document.getElementById('intransit-search')?.value || '').toLowerCase();
    
    // Get filter values
    const itFilters = {
      article: JSON.parse(document.getElementById('it-filter-article')?.dataset.selected || '[]'),
      shipto: JSON.parse(document.getElementById('it-filter-shipto')?.dataset.selected || '[]'),
      classification: JSON.parse(document.getElementById('it-filter-class')?.dataset.selected || '[]'),
      month: JSON.parse(document.getElementById('it-filter-month')?.dataset.selected || '[]'),
      week: JSON.parse(document.getElementById('it-filter-week')?.dataset.selected || '[]')
    };

    // Filter data
    let filtered = intransitData.filter(d => {
      if (itFilters.article.length > 0 && !itFilters.article.includes(String(d['Article Description']))) return false;
      if (itFilters.shipto.length > 0 && !itFilters.shipto.includes(String(d['Ship To']))) return false;
      if (itFilters.classification.length > 0 && !itFilters.classification.includes(String(d['Prod Classification']))) return false;
      if (itFilters.month.length > 0 && !itFilters.month.includes(String(d['Year Month Order']))) return false;
      if (itFilters.week.length > 0 && !itFilters.week.includes(String(d['Weeknumb']))) return false;
      
      if (!search) return true;
      return String(d['STO Number'] || '').toLowerCase().includes(search) ||
             String(d['Article No'] || '').toLowerCase().includes(search) ||
             String(d['Ship To Party Name'] || '').toLowerCase().includes(search) ||
             String(d['Delivery Number'] || '').toLowerCase().includes(search);
    });

    // KPIs
    const totalQty = sumBy(filtered, 'Intransit Qty');
    const totalVal = sumBy(filtered, 'Intransit Value');
    const totalGI = sumBy(filtered, 'GI Quantity');
    const totalGR = sumBy(filtered, 'GR Quantity');

    document.getElementById('kpi-it-qty').textContent = formatNumber(totalQty);
    document.getElementById('kpi-it-value').textContent = formatCurrency(totalVal);
    document.getElementById('kpi-it-open').textContent = formatNumber(totalGI);
    document.getElementById('kpi-it-complete').textContent = formatNumber(totalGR);

    // Table
    const thead = document.getElementById('thead-intransit');
    const tbody = document.getElementById('tbody-intransit');
    if (!thead || !tbody) return;
    
    thead.innerHTML = `<tr>${INTRANSIT_COLUMNS.map(c => `<th>${c}</th>`).join('')}</tr>`;
    
    const rows = filtered.slice(0, 100); 
    tbody.innerHTML = rows.map(r => `
      <tr>
        ${INTRANSIT_COLUMNS.map(c => {
          let v = r[c] !== undefined ? r[c] : '';
          if (c.toLowerCase().includes('date') && v) {
            try {
              const d = new Date(v);
              if (!isNaN(d.getTime())) {
                const day = String(d.getDate()).padStart(2, '0');
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const year = d.getFullYear();
                v = `${day}/${month}/${year}`;
              }
            } catch(e) {}
          }
          return `<td>${v}</td>`;
        }).join('')}
      </tr>
    `).join('');

    document.getElementById('intransit-info').textContent = `Showing ${rows.length} of ${formatNumber(filtered.length)} records`;
  }

  function togglePassword(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/></svg>';
    } else {
      input.type = 'password';
      btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
    }
  }

  window.app = { 
    deleteHistory, 
    clearAllData, 
    showProductDetail, 
    closeModal,
    navigateTo,
    sortStockTable,
    sortAbcxyzTable,
    deleteUser,
    editUser,
    cancelEditUser,
    togglePassword,
    prevHistoryPage,
    nextHistoryPage,
    logout
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
