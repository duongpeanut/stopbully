import { db, ref, onValue, update, remove } from '/stopbully/js/script.js';

let reportsData = [];
let currentFilter = 'all';
let currentSearch = '';
let selectedReportId = null;
let currentStatsClass = 'all';

let violenceChartInstance = null;
let trendChartInstance = null;

document.addEventListener("DOMContentLoaded", function() {
    initCharts();
    fetchReports(); // Gọi hàm lấy và sắp xếp dữ liệu
});

function fetchReports() {
    const reportsRef = ref(db, 'reports');
    onValue(reportsRef, (snapshot) => {
        reportsData = [];
        if (snapshot.exists()) {
            snapshot.forEach((child) => {
                const data = child.val();
                reportsData.push({
                    firebaseKey: child.key,
                    id: data.id,
                    senderName: data.senderName || 'Ẩn danh',
                    senderClass: data.studentClass || 'Không rõ',
                    phone: data.phone || 'Không rõ',
                    createdAt: data.createdAt || '',
                    date: data.createdAt ? new Date(data.createdAt).toLocaleDateString('vi-VN') : '--',
                    content: data.content,
                    priority: data.priority || 'regular',
                    status: data.status || 'received',
                    attachment: data.attachmentName || 'Không có tệp',
                    attachmentUrl: data.attachmentUrl || null,
                    feedback: data.feedback || ''
                });
            });

            // Sắp xếp: Ưu tiên khẩn cấp lên đầu. 
            // Nếu đơn nào đã giải quyết (resolved) thì đẩy xuống cuối cùng.
            reportsData.sort((a, b) => {
                // 1. Đưa các đơn đã giải quyết (resolved) xuống dưới cùng
                const isResolvedA = (a.status === 'resolved');
                const isResolvedB = (b.status === 'resolved');
                if (isResolvedA && !isResolvedB) return 1;
                if (!isResolvedA && isResolvedB) return -1;

                // 2. Đưa các đơn nghi ngờ quấy rối (Fake) xuống dưới (nhưng vẫn nằm trên đơn đã giải quyết)
                const isFakeA = (a.isSuspectedFake === true);
                const isFakeB = (b.isSuspectedFake === true);
                if (isFakeA && !isFakeB) return 1;
                if (!isFakeA && isFakeB) return -1;

                // 3. Các đơn còn lại: Ưu tiên đơn khẩn cấp (urgent) lên trên
                const isUrgentA = (a.priority === 'urgent');
                const isUrgentB = (b.priority === 'urgent');
                if (isUrgentA && !isUrgentB) return -1;
                if (!isUrgentA && isUrgentB) return 1;

                // 4. Sắp xếp theo thời gian (mới nhất lên trên)
                const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return timeB - timeA; 
            });
        }
        renderReports();
        updateChartStatsAutomatically();
    });
}

function renderReports() {
    const grid = document.getElementById('reports-grid');
    const emptyState = document.getElementById('empty-state');
    if (!grid) return;
    grid.innerHTML = '';

    const filtered = reportsData.filter(r => {
        const matchesStatus = currentFilter === 'all' || r.status === currentFilter;
        const matchesClass = currentStatsClass === 'all' || r.senderClass === currentStatsClass;
        const matchesSearch = r.id.toLowerCase().includes(currentSearch.toLowerCase()) || 
                              r.content.toLowerCase().includes(currentSearch.toLowerCase()) ||
                              r.senderName.toLowerCase().includes(currentSearch.toLowerCase());
        return matchesStatus && matchesClass && matchesSearch;
    });

    if (filtered.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
    } else {
        if (emptyState) emptyState.classList.add('hidden');
        filtered.forEach(r => {
            const card = document.createElement('div');
            
            let priorityBadge = '';
            if (r.isSuspectedFake) {
                priorityBadge = `<span class="px-2 py-0.5 bg-red-100 text-red-700 rounded-lg text-[10px] font-bold uppercase border border-red-200">🚩 Nghi ngờ quấy rối</span>`;
            } else if (r.priority === 'urgent') {
                priorityBadge = `<span class="px-2 py-0.5 bg-red-50 text-red-600 rounded-lg text-[10px] font-bold uppercase">Khẩn cấp ⚡</span>`;
            } else {
                priorityBadge = `<span class="px-2 py-0.5 bg-slate-100 text-gray-500 rounded-lg text-[10px] font-bold uppercase">Thường</span>`;
            }

            const cardExtraClass = r.isSuspectedFake ? 'opacity-80 bg-red-50/30' : '';
            card.className = `report-card bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-4 relative flex flex-col justify-between ${cardExtraClass}`;

            let statusBadge = '';
            if (r.status === 'received') statusBadge = `<span class="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full text-[11px] font-bold">Mới tiếp nhận</span>`;
            else if (r.status === 'processing') statusBadge = `<span class="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full text-[11px] font-bold">Đang xử lý</span>`;
            else if (r.status === 'resolved') statusBadge = `<span class="px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[11px] font-bold">Đã giải quyết</span>`;

            card.innerHTML = `
                <div class="space-y-3">
                    <div class="flex items-center justify-between">
                        <span class="font-mono text-indigo-600 font-bold text-xs">${r.id}</span>
                        <div class="flex gap-1.5">${priorityBadge}</div>
                    </div>
                    <p class="text-xs text-gray-500 leading-relaxed line-clamp-3">${r.content}</p>
                    <div class="text-[11px] text-gray-400">Người gửi: <strong class="text-gray-700 font-medium">${r.senderName}</strong> (${r.senderClass})</div>
                </div>
                <div class="flex items-center justify-between pt-4 border-t border-gray-50 mt-2">
                    ${statusBadge}
                    <button onclick="openDetailModal('${r.id}')" class="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl transition active:scale-95">
                        Xem & Xử lý
                    </button>
                </div>
            `;
            grid.appendChild(card);
        });
    }
}

window.handleSearch = function() {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        currentSearch = searchInput.value;
        renderReports();
    }
}

window.filterStatus = function(status, element) {
    currentFilter = status;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-indigo-600', 'text-white');
        btn.classList.add('bg-white', 'text-gray-600');
    });
    if (element) {
        element.classList.remove('bg-white', 'text-gray-600');
        element.classList.add('active', 'bg-indigo-600', 'text-white');
    }
    renderReports();
}

window.toggleStatsDropdown = function() {
    const menu = document.getElementById('statsDropdownMenu');
    if (!menu) return;
    menu.classList.toggle('hidden');
    if (!menu.classList.contains('hidden')) {
        const input = document.getElementById('classSearchInput');
        if (input) {
            input.value = '';
            input.focus();
            filterClassesByChar('');
        }
    }
}

window.handleSingleCharInput = function(input) {
    let val = input.value;
    if (val.length > 1) {
        val = val.charAt(val.length - 1);
        input.value = val;
    }
    filterClassesByChar(val.toLowerCase());
}

function filterClassesByChar(char) {
    const items = document.querySelectorAll('#classListContainer .class-item');
    items.forEach(btn => {
        const text = btn.innerText.toLowerCase();
        if (char === '' || text.includes(char)) {
            btn.style.display = 'flex';
        } else {
            btn.style.display = 'none';
        }
    });
}

window.chooseClassForStats = function(classCode, labelName) {
    currentStatsClass = classCode;
    const labelEl = document.getElementById('selectedClassLabel');
    if (labelEl) labelEl.innerText = `(${labelName})`;
    const menu = document.getElementById('statsDropdownMenu');
    if (menu) menu.classList.add('hidden');
    renderReports();
    
    const statsSection = document.getElementById('stats-section');
    if (statsSection) statsSection.classList.remove('hidden');
}

window.addEventListener('click', function(e) {
    const dropdown = document.getElementById('statsDropdownMenu');
    if (dropdown && !dropdown.parentElement.contains(e.target)) {
        dropdown.classList.add('hidden');
    }
});

function initCharts() {
    const ctxViolenceEl = document.getElementById('violenceChart');
    const ctxTrendEl = document.getElementById('reportTrendChart');

    if (ctxViolenceEl) {
        const ctxViolence = ctxViolenceEl.getContext('2d');
        violenceChartInstance = new Chart(ctxViolence, {
            type: 'doughnut',
            data: {
                labels: ['Bạo lực mạng', 'Tẩy chay/Cô lập', 'Đe dọa/Hăm dọa', 'Khác'],
                datasets: [{
                    data: [0, 0, 0, 0], 
                    backgroundColor: ['#6366f1', '#3b82f6', '#ec4899', '#10b981'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { family: 'Be Vietnam' } } } }
            }
        });
    }

    if (ctxTrendEl) {
        const ctxTrend = ctxTrendEl.getContext('2d');
        trendChartInstance = new Chart(ctxTrend, {
            type: 'line',
            data: {
                labels: ['Tất cả báo cáo'],
                datasets: [{
                    label: 'Số lượng đơn nhận',
                    data: [0],
                    borderColor: '#6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } }
            }
        });
    }
}

function updateChartStatsAutomatically() {
    let cyber = 0, isolate = 0, threaten = 0, other = 0;
    reportsData.forEach(r => {
        const txt = r.content.toLowerCase();
        if(txt.includes('mạng') || txt.includes('online') || txt.includes('facebook')) cyber++;
        else if(txt.includes('tẩy chay') || txt.includes('cô lập')) isolate++;
        else if(txt.includes('đe dọa') || txt.includes('đánh') || txt.includes('giết')) threaten++;
        else other++;
    });

    if (violenceChartInstance) {
        violenceChartInstance.data.datasets[0].data = [cyber, isolate, threaten, other];
        violenceChartInstance.update();
    }
    if (trendChartInstance) {
        trendChartInstance.data.datasets[0].data = [reportsData.length];
        trendChartInstance.update();
    }
}

window.updateChartData = function() {
    const vInput = document.getElementById('input-violence-count');
    const rInput = document.getElementById('input-report-count');
    if (!vInput || !rInput) return;
    const vVal = parseInt(vInput.value) || 0;
    const rVal = parseInt(rInput.value) || 0;

    if (violenceChartInstance && trendChartInstance) {
        const part1 = Math.round(vVal * 0.4);
        const part2 = Math.round(vVal * 0.35);
        const part3 = vVal - part1 - part2;
        
        violenceChartInstance.data.datasets[0].data = [part1, part2, part3, 0];
        violenceChartInstance.update();

        trendChartInstance.data.datasets[0].data = [rVal];
        trendChartInstance.update();

        alert("Cập nhật số liệu biểu đồ thủ công thành công!");
    }
}

window.openDetailModal = function(id) {
    selectedReportId = id;
    const report = reportsData.find(r => r.id === id);
    if (!report) return;

    const setText = (elemId, val) => {
        const el = document.getElementById(elemId);
        if (el) el.textContent = val;
    };

    setText('modal-report-id', report.id);
    setText('modal-sender-name', report.senderName);
    setText('modal-sender-class', report.senderClass);
    setText('modal-sender-phone', report.phone);
    setText('modal-report-date', report.date);
    setText('modal-content-text', report.content);
    setText('modal-attachment-status', report.attachment);

    const downloadBtn = document.getElementById('btn-download-attachment');
    if (downloadBtn) {
        if (report.attachmentUrl) {
            downloadBtn.href = report.attachmentUrl;
            downloadBtn.style.display = 'inline-flex';
            downloadBtn.target = "_blank";
        } else {
            downloadBtn.style.display = 'none';
        }
    }
    
    const statusSelect = document.getElementById('update-status-select');
    const prioritySelect = document.getElementById('update-priority-select');
    const feedbackText = document.getElementById('update-feedback-text');
    
    if (statusSelect) statusSelect.value = report.status;
    if (prioritySelect) prioritySelect.value = report.priority;
    if (feedbackText) feedbackText.value = report.feedback;

    const badge = document.getElementById('modal-priority-badge');
    if (badge) {
        if (report.isSuspectedFake) {
            badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-100 text-red-700 border border-red-200";
            badge.textContent = "🚩 Nghi ngờ quấy rối";
        } else if (report.priority === 'urgent') {
            badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-50 text-red-600";
            badge.textContent = "Khẩn cấp ⚡";
        } else {
            badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-gray-500";
            badge.textContent = "Thường";
        }
    }

    // Hiển thị nút "Không nhận / Xóa báo cáo" nếu có tồn tại trong HTML
    const rejectBtn = document.getElementById('btn-reject-report');
    if (rejectBtn) rejectBtn.classList.remove('hidden');

    const modal = document.getElementById('detail-modal');
    if (modal) modal.classList.remove('hidden');
}

window.rejectReport = async function() {
    if (!selectedReportId) return;
    if (confirm("Bạn có chắc chắn muốn xóa/từ chối báo cáo này không?")) {
        try {
            await remove(ref(db, 'reports/' + selectedReportId));
            alert("Đã xóa báo cáo thành công!");
            window.closeDetailModal();
        } catch (error) {
            console.error("Lỗi xóa báo cáo:", error);
            alert("Lỗi khi xóa báo cáo: " + error.message);
        }
    }
};

window.closeDetailModal = function() {
    const modal = document.getElementById('detail-modal');
    if (modal) modal.classList.add('hidden');
    selectedReportId = null;
}

window.submitStatusUpdate = async function() {
    if (!selectedReportId) return;
    const statusSelect = document.getElementById('update-status-select');
    const prioritySelect = document.getElementById('update-priority-select');
    const feedbackText = document.getElementById('update-feedback-text');

    const newStatus = statusSelect ? statusSelect.value : 'received';
    const newPriority = prioritySelect ? prioritySelect.value : 'regular';
    const newFeedback = feedbackText ? feedbackText.value : '';

    try {
        await update(ref(db, 'reports/' + selectedReportId), {
            status: newStatus,
            priority: newPriority,
            feedback: newFeedback,
            updatedAt: new Date().toISOString()
        });
        alert(`Đã cập nhật trạng thái đơn ${selectedReportId} thành công!`);
        window.closeDetailModal();
    } catch (error) {
        console.error("Lỗi cập nhật:", error);
        alert("Lỗi khi cập nhật trạng thái trên Firebase.");
    }
}