let tabCount = 0;
let activeTabId = null;

// Hata Gösterici Fonksiyon
function showError(msg) {
    const banner = document.getElementById('error-banner');
    banner.innerText = msg;
    banner.style.display = 'block';
    console.error(msg);
}

document.addEventListener('DOMContentLoaded', () => {
    console.log("Sistem Başlatılıyor...");

    // BAĞLANTI KONTROLÜ (Çok Akıllıca Kısım)
    if (typeof window.electronAPI === 'undefined') {
        showError("DİKKAT: window.electronAPI bulunamadı! preload.js dosyan yüklenmiyor veya main.js içinde hatalı bağlanmış.");
    }

    // --- 1. PENCERE KONTROLLERİ ---
    document.getElementById('min-btn').addEventListener('click', () => {
        if(window.electronAPI) window.electronAPI.min();
    });
    document.getElementById('max-btn').addEventListener('click', () => {
        if(window.electronAPI) window.electronAPI.max();
    });
    document.getElementById('close-btn').addEventListener('click', () => {
        if(window.electronAPI) window.electronAPI.close();
    });

    // --- 2. NAVİGASYON ---
    document.getElementById('back-btn').addEventListener('click', () => {
        const wv = getActiveWebview();
        if (wv && typeof wv.canGoBack === 'function' && wv.canGoBack()) wv.goBack();
    });

    document.getElementById('forward-btn').addEventListener('click', () => {
        const wv = getActiveWebview();
        if (wv && typeof wv.canGoForward === 'function' && wv.canGoForward()) wv.goForward();
    });

    document.getElementById('reload-btn').addEventListener('click', () => {
        const wv = getActiveWebview();
        if (wv && typeof wv.reload === 'function') wv.reload();
    });

    // --- 3. URL ÇUBUĞU ---
    document.getElementById('url-bar').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            let input = e.target.value.trim();
            if (!input) return;
            if (!input.includes('.')) {
                input = "https://www.google.com/search?q=" + encodeURIComponent(input);
            } else if (!input.startsWith('http')) {
                input = "https://" + input;
            }
            const wv = getActiveWebview();
            if (wv && typeof wv.loadURL === 'function') {
                wv.loadURL(input);
            } else {
                showError("DİKKAT: Webview 'loadURL' fonksiyonunu tanımıyor. main.js içinde { webviewTag: true } ekledin mi?");
            }
            e.target.blur();
        }
    });

    // --- 4. SEKME VE MODAL BAĞLAMALARI ---
    document.getElementById('add-tab').addEventListener('click', () => createTab());
    
    document.getElementById('dl-btn').addEventListener('click', () => toggleModal('download-modal'));
    document.getElementById('close-dl-modal').addEventListener('click', () => toggleModal('download-modal'));

    document.getElementById('settings-btn').addEventListener('click', async () => {
        toggleModal('settings-modal');
        const container = document.getElementById('hist-container');
        
        if (!window.electronAPI) {
            container.innerHTML = "<div style='color:red;'>Geçmiş API'si bağlı değil!</div>";
            return;
        }

        try {
            const history = await window.electronAPI.getHistory();
            if (!history || history.length === 0) {
                container.innerHTML = "<div style='color:gray;'>Geçmiş boş.</div>";
            } else {
                container.innerHTML = history.reverse().map(h => `
                    <div style="padding:5px; border-bottom:1px solid #222;">
                        <div style="color:cyan; font-size:11px;">${h.title || 'Adsız'}</div>
                        <div style="color:gray; font-size:10px;">${h.url}</div>
                    </div>
                `).join('');
            }
        } catch (err) {
            console.error(err);
        }
    });

    document.getElementById('close-settings-modal').addEventListener('click', () => toggleModal('settings-modal'));
    document.getElementById('clear-btn').addEventListener('click', () => {
        if (window.electronAPI) window.electronAPI.clearAllData();
        document.getElementById('hist-container').innerHTML = "<div style='color:lime;'>Temizlendi!</div>";
    });

    // İlk sekmeyi aç
    createTab('https://www.google.com');
});

// --- SEKME FONKSİYONLARI ---
function createTab(url = 'https://www.google.com') {
    tabCount++;
    const id = `tab-${tabCount}`;
    
    const tabBtn = document.createElement('div');
    tabBtn.className = 'tab';
    tabBtn.id = `btn-${id}`;
    tabBtn.innerHTML = `<span>Yükleniyor...</span><i class="close-tab" onclick="closeTab(event, '${id}')">×</i>`;
    tabBtn.onclick = () => switchTab(id);
    document.getElementById('tab-container').appendChild(tabBtn);

    const wv = document.createElement('webview');
    wv.id = `wv-${id}`;
    wv.src = url;
    wv.setAttribute('allowpopups', ''); 
    document.getElementById('content').appendChild(wv);

    // DİKKAT KONTROLÜ: Webview render edildi mi?
    setTimeout(() => {
        if (typeof wv.loadURL === 'undefined') {
            showError("KRİTİK HATA: main.js içinde webPreferences: { webviewTag: true } ayarı yok!");
        }
    }, 1500);

    wv.addEventListener('did-stop-loading', () => {
        const title = wv.getTitle() || "Yeni Sekme";
        tabBtn.querySelector('span').innerText = title.length > 15 ? title.substring(0, 15) + "..." : title;
        if (activeTabId === id) document.getElementById('url-bar').value = wv.getURL();
        if (window.electronAPI) window.electronAPI.saveHistory({ title: wv.getTitle(), url: wv.getURL() });
    });

    switchTab(id);
}

function switchTab(id) {
    activeTabId = id;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('webview').forEach(w => w.classList.remove('active'));

    const currentBtn = document.getElementById(`btn-${id}`);
    const currentWv = document.getElementById(`wv-${id}`);
    
    if (currentBtn && currentWv) {
        currentBtn.classList.add('active');
        currentWv.classList.add('active');
        // `getURL` çalışmayabilir eğer tam yüklenmediyse, try/catch ile koruduk
        try {
            document.getElementById('url-bar').value = currentWv.getURL() || "";
        } catch(e) {}
    }
}

window.closeTab = function(e, id) {
    e.stopPropagation();
    document.getElementById(`btn-${id}`).remove();
    document.getElementById(`wv-${id}`).remove();
    if (activeTabId === id) {
        const remaining = document.querySelector('.tab');
        if (remaining) switchTab(remaining.id.replace('btn-', ''));
        else createTab();
    }
};

function getActiveWebview() {
    return document.getElementById(`wv-${activeTabId}`);
}

window.toggleModal = function(id) {
    const m = document.getElementById(id);
    if (!m) return;
    const isVisible = m.style.display === 'block';
    document.querySelectorAll('.modal').forEach(modal => modal.style.display = 'none');
    if (!isVisible) m.style.display = 'block';
};

// --- İNDİRME DİNLEYİCİLERİ ---
if (window.electronAPI && typeof window.electronAPI.onDownloadStarted === 'function') {
    window.electronAPI.onDownloadStarted((data) => {
        const list = document.getElementById('dl-list-container');
        list.insertAdjacentHTML('afterbegin', `
            <div class="dl-item" id="dl-${data.id}">
                <div>${data.name}</div>
                <div class="progress-bg"><div class="progress-fill" id="fill-${data.id}"></div></div>
                <div id="stat-${data.id}" style="color:gray; font-size:10px;">İndiriliyor...</div>
            </div>
        `);
        document.getElementById('download-modal').style.display = 'block';
    });

    window.electronAPI.onDownloadUpdated((data) => {
        const fill = document.getElementById(`fill-${data.id}`);
        if (fill) fill.style.width = data.percent + '%';
    });
}