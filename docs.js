let savedDocWidth = localStorage.getItem('yonote_doc_width') || '720px';

function setDocWidth(val) {
    savedDocWidth = val;
    localStorage.setItem('yonote_doc_width', val);
    document.documentElement.style.setProperty('--doc-width', val);
    document.querySelectorAll('.w-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.w === val);
    });
    setTimeout(autoResizeAllTextareas, 20);
}

function autoResizeAllTextareas() {
    document.querySelectorAll('#doc-blocks-container textarea').forEach(ta => {
        if (ta.dataset.manualH === '1' || ta.dataset.expanded === '0') return;
        ta.style.height = 'auto';
        ta.style.height = Math.max(85, ta.scrollHeight + 4) + 'px';
    });
}

function initBlockResizing() {
    const container = document.getElementById('doc-blocks-container');
    if (!container || container.dataset.resizeBound) return;
    container.dataset.resizeBound = '1';

    let activeBlock = null;
    let activeDir = '';
    let startX = 0, startY = 0;
    let startW = 0, startH = 0;

    container.addEventListener('mousedown', e => {
        const edge = e.target.closest('.b-edge');
        if (!edge) return;
        e.preventDefault();
        activeBlock = edge.closest('.content-block');
        activeDir = edge.dataset.dir;
        startX = e.clientX;
        startY = e.clientY;
        startW = activeBlock.getBoundingClientRect().width;
        const ta = activeBlock.querySelector('textarea');
        startH = ta ? ta.getBoundingClientRect().height : activeBlock.getBoundingClientRect().height;
        activeBlock.classList.add('resizing');
        document.body.style.userSelect = 'none';
    });

    window.addEventListener('mousemove', e => {
        if (!activeBlock) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (activeDir.includes('r') || activeDir.includes('l')) {
            const mult = activeDir.includes('r') ? 2 : -2;
            const maxW = document.getElementById('doc-modal-body').clientWidth - 48;
            const newW = Math.min(maxW, Math.max(320, startW + dx * mult));
            activeBlock.style.width = Math.round(newW) + 'px';
            activeBlock.dataset.customW = activeBlock.style.width;
        }

        if (activeDir.includes('b')) {
            const ta = activeBlock.querySelector('textarea');
            const newH = Math.max(70, startH + dy);
            if (ta) {
                ta.dataset.manualH = '1';
                ta.style.height = Math.round(newH) + 'px';
            } else {
                activeBlock.style.minHeight = Math.round(newH) + 'px';
            }
        }
        autoResizeAllTextareas();
    });

    window.addEventListener('mouseup', () => {
        if (!activeBlock) return;
        const blockId = activeBlock.dataset.blockId;
        const card = db.cards.find(c => c.id === activeCardId);
        const b = card?.blocks?.find(x => x.id === blockId);
        if (b) {
            b.customW = activeBlock.style.width || '';
            const ta = activeBlock.querySelector('textarea');
            if (ta && ta.dataset.manualH === '1') b.customH = ta.style.height;
            save(false);
        }
        activeBlock.classList.remove('resizing');
        activeBlock = null;
        document.body.style.userSelect = '';
    });
}

function resetBlockSize(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) {
        delete b.customW;
        delete b.customH;
        save(false);
        renderDocBlocks();
        setTimeout(autoResizeAllTextareas, 15);
    }
}

function toggleBlockExpand(btn) {
    const block = btn.closest('.content-block');
    const ta = block?.querySelector('textarea');
    if (!ta) return;
    delete ta.dataset.manualH;
    if (ta.dataset.expanded === '1') {
        ta.dataset.expanded = '0';
        ta.style.height = '95px';
        btn.innerText = 'Развернуть';
    } else {
        ta.dataset.expanded = '1';
        ta.style.height = 'auto';
        ta.style.height = Math.max(110, ta.scrollHeight + 6) + 'px';
        btn.innerText = 'Свернуть';
    }
}

function openCardDoc(cardId, fromPop = false) {
    const card = db.cards.find(c => c.id === cardId);
    if (!card) return;
    activeCardId = cardId;
    const stage = db.stages.find(s => s.id === card.stageId);
    document.getElementById('doc-stage-name').innerText = stage ? 'Этап: ' + stage.title : 'Микро-цель';
    document.getElementById('doc-done-check').checked = !!card.done;
    document.getElementById('doc-title-edit').value = card.title;
    setDocWidth(savedDocWidth);
    initBlockResizing();
    renderDocBlocks();
    document.getElementById('doc-modal').classList.add('open');
    setTimeout(autoResizeAllTextareas, 15);

    if (!fromPop && typeof pushNavState === 'function') {
        pushNavState({ view: db.activeView, cardId: cardId });
    }
}

function closeDoc(fromPop = false) {
    if (!activeCardId) return;
    activeCardId = null;
    document.getElementById('doc-modal').classList.remove('open');
    render();

    if (!fromPop && typeof pushNavState === 'function') {
        pushNavState({ view: db.activeView, cardId: null });
    }
}

function toggleCurrentCardDone() {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    card.done = document.getElementById('doc-done-check').checked;
    save(false);
}

function updateDocTitle() {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    card.title = document.getElementById('doc-title-edit').value;
    save(false);
}

function deleteCurrentCard() {
    if (!activeCardId || !confirm('Удалить эту микро-цель и её документ?')) return;
    db.cards = db.cards.filter(c => c.id !== activeCardId);
    closeDoc();
    save();
}

function addDocBlock(type) {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    if (!card.blocks) card.blocks = [];
    const id = Date.now().toString();

    if (type === 'link') {
        const url = prompt('Вставь ссылку (https://...):');
        if (!url) return;
        const label = prompt('Название ссылки:') || url;
        card.blocks.push({ id, type, content: url, label });
    } else if (type === 'table') {
        card.blocks.push({ id, type: 'table', rows: [['Колонка 1', 'Колонка 2'], ['', '']] });
    } else {
        card.blocks.push({ id, type, content: '' });
    }
    save(false);
    renderDocBlocks();
    setTimeout(autoResizeAllTextareas, 15);
}

function handleDocImage(event) {
    const card = db.cards.find(c => c.id === activeCardId);
    const file = event.target.files[0];
    if (!card || !file) return;
    if (!card.blocks) card.blocks = [];

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const maxW = 900;
            const scale = img.width > maxW ? maxW / img.width : 1;
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            card.blocks.push({ id: Date.now().toString(), type: 'image', content: canvas.toDataURL('image/jpeg', 0.75) });
            save(false);
            renderDocBlocks();
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function updateDocBlock(blockId, val, el) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) {
        b.content = val;
        save(false);
    }
    if (el && el.dataset.manualH !== '1' && el.dataset.expanded !== '0') {
        el.style.height = 'auto';
        el.style.height = Math.max(85, el.scrollHeight + 4) + 'px';
    }
}

function updateTableCell(blockId, rIdx, cIdx, val) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b && b.rows[rIdx]) { b.rows[rIdx][cIdx] = val; save(false); }
}

function addTableRow(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) {
        b.rows.push(new Array(b.rows[0]?.length || 2).fill(''));
        save(false);
        renderDocBlocks();
    }
}

function addTableCol(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) {
        b.rows.forEach((row, i) => row.push(i === 0 ? 'Колонка' : ''));
        save(false);
        renderDocBlocks();
    }
}

function copyDocCode(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) { navigator.clipboard.writeText(b.content); alert('Код скопирован!'); }
}

function delDocBlock(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    card.blocks = card.blocks.filter(x => x.id !== blockId);
    save(false);
    renderDocBlocks();
}

function renderDocBlocks() {
    const card = db.cards.find(c => c.id === activeCardId);
    const cont = document.getElementById('doc-blocks-container');
    if (!card) return;

    const edgesHtml =
        '<div class="b-edge b-edge-l" data-dir="l" title="Потяните влево/вправо"></div>' +
        '<div class="b-edge b-edge-r" data-dir="r" title="Потяните влево/вправо"></div>' +
        '<div class="b-edge b-edge-b" data-dir="b" title="Потяните вниз"></div>' +
        '<div class="b-edge b-edge-bl" data-dir="bl" title="Потяните за угол"></div>' +
        '<div class="b-edge b-edge-br" data-dir="br" title="Потяните за угол"></div>';

    cont.innerHTML = (card.blocks || []).map(b => {
        const wStyle = b.customW ? ' style="width:' + b.customW + '"' : '';
        const hStyle = b.customH ? ' style="height:' + b.customH + '"' : '';
        const manualAttr = b.customH ? ' data-manual-h="1"' : '';
        const resetBtn = (b.customW || b.customH)
            ? '<button class="btn-sub" style="padding:3px 7px;font-size:11px;" onclick="resetBlockSize(\'' + b.id + '\')" title="Сбросить размер">↺</button>'
            : '';

        if (b.type === 'text') {
            return '<div class="content-block" data-block-id="' + b.id + '"' + wStyle + '>' + edgesHtml +
                '<div class="block-head"><span>📝 Текст</span>' +
                '<div class="block-actions">' + resetBtn +
                '<button class="btn-sub" style="padding:3px 8px;font-size:11px;" onclick="toggleBlockExpand(this)">Свернуть</button>' +
                '<button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div></div>' +
                '<textarea data-expanded="1"' + manualAttr + hStyle + ' rows="3" placeholder="Заметки..." oninput="updateDocBlock(\'' + b.id + '\', this.value, this)">' + esc(b.content) + '</textarea></div>';
        }
        if (b.type === 'table') {
            const rowsHtml = b.rows.map((row, rIdx) => '<tr>' + row.map((cell, cIdx) =>
                '<td><input type="text" value="' + esc(cell) + '" oninput="updateTableCell(\'' + b.id + '\',' + rIdx + ',' + cIdx + ',this.value)"></td>'
            ).join('') + '</tr>').join('');
            return '<div class="content-block" data-block-id="' + b.id + '"' + wStyle + '>' + edgesHtml +
                '<div class="block-head"><span>📊 Таблица</span><div class="block-actions">' + resetBtn +
                '<button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div></div>' +
                '<div class="table-wrap"><table class="doc-table">' + rowsHtml + '</table></div>' +
                '<div class="row" style="margin-top:6px;"><button class="btn-sub" onclick="addTableRow(\'' + b.id + '\')">+ Строка</button><button class="btn-sub" onclick="addTableCol(\'' + b.id + '\')">+ Столбец</button></div></div>';
        }
        if (b.type === 'code') {
            return '<div class="content-block" data-block-id="' + b.id + '"' + wStyle + '>' + edgesHtml +
                '<div class="block-head"><span>💻 Код</span><div class="block-actions">' + resetBtn +
                '<button class="btn-sub" style="padding:3px 8px;font-size:11px;" onclick="copyDocCode(\'' + b.id + '\')">Копировать</button>' +
                '<button class="btn-sub" style="padding:3px 8px;font-size:11px;" onclick="toggleBlockExpand(this)">Свернуть</button>' +
                '<button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div></div>' +
                '<textarea data-expanded="1"' + manualAttr + hStyle + ' rows="4" class="code-area" placeholder="// Код..." oninput="updateDocBlock(\'' + b.id + '\', this.value, this)">' + esc(b.content) + '</textarea></div>';
        }
        if (b.type === 'image') {
            return '<div class="content-block" data-block-id="' + b.id + '"' + wStyle + '>' + edgesHtml +
                '<div class="block-head"><span>🖼️ Фото</span><div class="block-actions">' + resetBtn +
                '<button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div></div>' +
                '<img src="' + b.content + '" class="block-img"></div>';
        }
        if (b.type === 'link') {
            return '<div class="content-block" data-block-id="' + b.id + '"' + wStyle + '>' + edgesHtml +
                '<div class="block-head"><span>🔗 Ссылка</span><div class="block-actions">' + resetBtn +
                '<button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div></div>' +
                '<a href="' + esc(b.content) + '" target="_blank" class="link-card">🌐 ' + esc(b.label) + '</a></div>';
        }
        return '';
    }).join('');
}
