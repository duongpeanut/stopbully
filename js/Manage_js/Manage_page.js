import { db, ref, onValue, update, push, remove } from '/stopbully/js/script.js';

let allReports = [];
let activeFilter = 'all';
let currentSelectedReportId = null;
let showAllReports = false;
window.reportChart = null;

// === KHỞI TẠO BIỂU ĐỒ ===
function initChart() {
    const ctx = document.getElementById('reportChart');
    if (!ctx) return;

    // Tự động tính 6 tháng gần nhất tính đến tháng hiện tại
    const now = new Date();
    const currentMonth = now.getMonth() + 1; // Tháng hiện tại (1-12)
    const currentYear = now.getFullYear();
    const chartLabels = [];

    for (let i = 5; i >= 0; i--) {
        let m = currentMonth - i;
        let y = currentYear;
        if (m <= 0) {
            m += 12; // Lùi về năm trước nếu vượt qua tháng 1
        }
        chartLabels.push(`Tháng ${m}`);
    }

    window.reportChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: chartLabels, // Gắn mảng 6 tháng động vào đây
            datasets: [{
                label: 'Số báo cáo',
                data: [0, 0, 0, 0, 0, 0],
                backgroundColor: '#4f46e5',
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });
}
function updateChart(newData) {
    if (window.reportChart) {
        window.reportChart.data.datasets[0].data = newData;
        window.reportChart.update();
    }
}

// === KẾT NỐI FIREBASE REALTIME ===
const reportsRef = ref(db, 'reports');
onValue(reportsRef, (snapshot) => {
    allReports = [];
    if (snapshot.exists()) {
        const data = snapshot.val();
        for (const key in data) {
            allReports.push({ ...data[key], _key: key });
        }
        allReports.sort((a, b) => {
            // 1. QUAN TRỌNG NHẤT: Đưa TẤT CẢ các đơn đã giải quyết xuống dưới cùng
            const isResolvedA = (a.status === 'resolved');
            const isResolvedB = (b.status === 'resolved');
            if (isResolvedA && !isResolvedB) return 1;
            if (!isResolvedA && isResolvedB) return -1;

            // 2. Đưa các đơn bị nghi ngờ quấy rối (Fake) xuống dưới (nhưng vẫn nằm trên đơn đã giải quyết)
            const isFakeA = (a.isSuspectedFake === true);
            const isFakeB = (b.isSuspectedFake === true);
            if (isFakeA && !isFakeB) return 1;
            if (!isFakeA && isFakeB) return -1;

            // 3. Các đơn chưa giải quyết: Ưu tiên đơn khẩn cấp (urgent) lên trên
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
    updateStatsUI();
    renderReports();
    updateChartFromData();
});

function updateChartFromData() {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const monthCounts = [0, 0, 0, 0, 0, 0];

    allReports.forEach(rep => {
        const date = new Date(rep.createdAt || Date.now());
        const repMonth = date.getMonth() + 1;
        const repYear = date.getFullYear();

        // Tính khoảng cách tháng so với tháng hiện tại
        const monthDiff = (currentYear - repYear) * 12 + (currentMonth - repMonth);
        
        // Nếu đơn nằm trong khoảng 5 tháng trước đến tháng hiện tại (từ 0 đến 5 tháng)
        if (monthDiff >= 0 && monthDiff <= 5) {
            const idx = 5 - monthDiff; // Đảo ngược để khớp với thứ tự từ cũ đến mới trên biểu đồ
            monthCounts[idx]++;
        }
    });

    updateChart(monthCounts);
}
// === RENDER BÁO CÁO ===
function renderReports() {
    const container = document.getElementById('reports-container');
    if (!container) return;
    container.innerHTML = '';

    const filtered = allReports.filter(rep => {
        if (activeFilter === 'all') return true;
        if (activeFilter === 'urgent') return rep.priority === 'urgent';
        return rep.status === activeFilter;
    });

    updateStatsUI();

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 bg-white rounded-3xl border border-gray-100">
                <div class="text-3xl mb-2">📭</div>
                <p class="text-xs text-gray-400 font-medium">Không có báo cáo nào trùng khớp bộ lọc này.</p>
            </div>
        `;
        return;
    }

    const limit = 4;
    const reportsToDisplay = showAllReports ? filtered : filtered.slice(0, limit);

    reportsToDisplay.forEach(rep => {
        // Kiểm tra huy hiệu ưu tiên & gắn cờ nghi ngờ quấy rối
        let priorityBadge = '';
        if (rep.isSuspectedFake) {
            priorityBadge = `<span class="px-2 py-0.5 bg-red-100 text-red-700 rounded-lg text-[10px] font-bold uppercase border border-red-200">🚩 Nghi ngờ quấy rối</span>`;
        } else if (rep.priority === 'urgent') {
            priorityBadge = `<span class="px-2.5 py-0.5 bg-red-50 border border-red-100 text-red-700 text-[9px] font-bold uppercase rounded-full animate-pulse">⚡ Khẩn cấp</span>`;
        } else {
            priorityBadge = `<span class="px-2.5 py-0.5 bg-gray-50 border border-gray-100 text-gray-500 text-[9px] font-bold uppercase rounded-full">Thường</span>`;
        }

        let statusBadge = '';
        if (rep.status === 'received') {
            statusBadge = `<span class="px-2.5 py-0.5 bg-blue-50 border border-blue-100 text-blue-700 text-[9px] font-bold uppercase rounded-full">Chưa xử lý</span>`;
        } else if (rep.status === 'processing') {
            statusBadge = `<span class="px-2.5 py-0.5 bg-amber-50 border border-amber-100 text-amber-700 text-[9px] font-bold uppercase rounded-full">Đang xử lý</span>`;
        } else if (rep.status === 'resolved') {
            statusBadge = `<span class="px-2.5 py-0.5 bg-emerald-50 border border-emerald-100 text-emerald-700 text-[9px] font-bold uppercase rounded-full">Đã giải quyết</span>`;
        }

        const attachmentIndicator = rep.attachmentUrl 
            ? `<span class="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg flex items-center gap-1 shrink-0">📎 Có đính kèm</span>`
            : '';

        const isAnon = rep.isAnonymous !== false;
        const nameDisplay = isAnon ? "🔒 Ẩn danh bảo mật" : `👤 ${rep.senderName || rep.senderId}`;
        const dateDisplay = rep.createdAt ? new Date(rep.createdAt).toLocaleDateString('vi-VN') : '—';
        const classDisplay = rep.studentClass || rep.senderClass || '—';
        const repId = rep.id || rep._key;

        // Làm mờ nhẹ thẻ nếu bị nghi ngờ quấy rối
        const cardExtraClass = rep.isSuspectedFake ? 'opacity-80 bg-red-50/30' : '';

        const cardHtml = `
            <div onclick="openDetailModal('${repId}')" class="bg-white border border-gray-100 hover:border-indigo-200 rounded-3xl p-5 md:p-6 shadow-3xs hover:shadow-2xs transition duration-200 cursor-pointer text-left flex flex-col justify-between gap-3 ${cardExtraClass}">
                <div class="space-y-2">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-[10px] text-gray-400 font-mono font-bold">${repId}</span>
                            <span class="text-[10px] text-gray-300">•</span>
                            <span class="text-[10px] text-gray-400">${dateDisplay}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            ${priorityBadge}
                            ${statusBadge}
                        </div>
                    </div>
                    <p class="text-xs text-gray-500 leading-relaxed line-clamp-2">${rep.content || ''}</p>
                </div>
                <div class="pt-3 border-t border-gray-50 flex items-center justify-between gap-4">
                    <div class="flex items-center gap-2.5 text-xs">
                        <span class="font-bold text-gray-700">${nameDisplay}</span>
                        <span class="text-gray-300">|</span>
                        <span class="text-gray-500">Lớp: <strong class="text-indigo-900 font-bold">${classDisplay}</strong></span>
                    </div>
                    ${attachmentIndicator}
                </div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', cardHtml);
    });

    if (filtered.length > limit) {
        const toggleBtnHtml = `
            <div class="text-center pt-2">
                <button onclick="window.toggleShowMoreReports()" class="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-indigo-600 text-xs font-bold rounded-2xl shadow-2xs transition">
                    ${showAllReports ? '▲ Thu gọn bớt' : `▼ Xem thêm tất cả (${filtered.length} báo cáo)`}
                </button>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', toggleBtnHtml);
    }
}

window.toggleShowMoreReports = function() {
    showAllReports = !showAllReports; // Đổi trạng thái từ false thành true (và ngược lại)
    renderReports(); // Vẽ lại giao diện danh sách
};

window.filterReports = function(status) {
    activeFilter = status;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.className = "filter-btn px-3.5 py-1.5 bg-white border border-gray-100 hover:bg-gray-100 text-gray-600 text-xs font-bold rounded-xl transition";
    });
    const activeBtn = document.getElementById(`filter-${status}`);
    if (activeBtn) activeBtn.className = "filter-btn px-3.5 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl transition";
    renderReports();
};

function updateStatsUI() {
    const total = allReports.length;
    const urgent = allReports.filter(r => r.priority === 'urgent').length;
    const resolved = allReports.filter(r => r.status === 'resolved').length;
    const statEls = { 'stat-total': total, 'stat-urgent': urgent, 'stat-resolved': resolved };
    for (const [id, val] of Object.entries(statEls)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }
}

// === MODAL CHI TIẾT ===
window.openDetailModal = function(id) {
    const rep = allReports.find(r => r.id === id || r._key === id);
    if (!rep) return;
    currentSelectedReportId = rep._key || rep.id;

    document.getElementById('modal-report-id').textContent = rep.id || rep._key;
    document.getElementById('modal-sender-name').textContent = rep.isAnonymous !== false ? "🔒 Ẩn danh" : (rep.senderName || rep.senderId);
    document.getElementById('modal-sender-class').textContent = rep.studentClass || rep.senderClass || '—';
    document.getElementById('modal-sender-phone').textContent = rep.phone || '—';
    document.getElementById('modal-report-date').textContent = rep.createdAt ? new Date(rep.createdAt).toLocaleDateString('vi-VN') : '—';
    document.getElementById('modal-content-text').textContent = rep.content || '';

    const attachContainer = document.getElementById('modal-attachment-container');
    const downloadBtn = document.getElementById('btn-download-attachment');
    if (rep.attachmentUrl) {
        if (attachContainer) attachContainer.classList.remove('hidden');
        document.getElementById('modal-attachment-status').textContent = rep.attachmentName || 'Tệp đính kèm';
        if (downloadBtn) downloadBtn.href = rep.attachmentUrl;
    } else {
        if (attachContainer) attachContainer.classList.add('hidden');
    }

    document.getElementById('update-status-select').value = rep.status || 'received';
    document.getElementById('update-priority-select').value = rep.priority || 'regular';
    document.getElementById('update-feedback-text').value = rep.feedback || '';

    // Hiển thị huy hiệu phù hợp trong Modal
    const badge = document.getElementById('modal-priority-badge');
    if (rep.isSuspectedFake) {
        badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-100 text-red-700 border border-red-200";
        badge.textContent = "🚩 Nghi ngờ quấy rối";
    } else if (rep.priority === 'urgent') {
        badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-50 text-red-600";
        badge.textContent = "Khẩn cấp ⚡";
    } else {
        badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-gray-500";
        badge.textContent = "Thường";
    }

    // Luôn hiển thị nút "Không nhận / Xóa báo cáo" cho mọi đơn trong modal
    const rejectBtn = document.getElementById('btn-reject-report');
    if (rejectBtn) {
        rejectBtn.classList.remove('hidden');
    }

    document.getElementById('detail-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
};

window.closeDetailModal = function() {
    document.getElementById('detail-modal').classList.add('hidden');
    document.body.style.overflow = 'auto';
    currentSelectedReportId = null;
};

window.submitStatusUpdate = function() {
    if (!currentSelectedReportId) return;
    const newStatus = document.getElementById('update-status-select').value;
    const newPriority = document.getElementById('update-priority-select').value;
    const newFeedback = document.getElementById('update-feedback-text').value.trim();

    update(ref(db, `reports/${currentSelectedReportId}`), {
        status: newStatus,
        priority: newPriority,
        feedback: newFeedback,
        updatedAt: new Date().toISOString()
    }).then(() => {
        closeDetailModal();
        alert('✅ Đã cập nhật thành công!');
    }).catch(err => alert('❌ Lỗi: ' + err.message));
};

// === ĐĂNG THÔNG BÁO → FIREBASE ===
window.postAnnouncement = function(e) {
    e.preventDefault();
    const title = document.getElementById('ann-title').value.trim();
    const receiver = document.getElementById('ann-receiver') ? document.getElementById('ann-receiver').value : 'Tất cả';
    const category = document.getElementById('ann-category').value;
    const summary = document.getElementById('ann-summary').value.trim();
    const body = document.getElementById('ann-body').value.trim();

    if (!title || !summary || !body) {
        alert('Vui lòng điền đầy đủ thông tin!');
        return;
    }

    push(ref(db, 'notifications'), {
        title, receiver: receiver || 'Tất cả', category, summary, body,
        createdAt: new Date().toISOString(),
        author: localStorage.getItem('currentUserName') || 'Admin'
    }).then(() => {
        const s = document.getElementById('announce-success');
        if (s) { s.classList.remove('hidden'); setTimeout(() => s.classList.add('hidden'), 3000); }
        document.getElementById('announcement-form').reset();
    }).catch(err => alert('Lỗi: ' + err.message));
};

// Đóng modal khi click ngoài
const detailModal = document.getElementById('detail-modal');
if (detailModal) {
    detailModal.addEventListener('click', e => { if (e.target === detailModal) closeDetailModal(); });
}

// Khởi tạo chart sau khi DOM sẵn sàng
document.addEventListener('DOMContentLoaded', initChart);

window.rejectReport = async function() {
    if (!currentSelectedReportId) return;
    if (confirm("Bạn có chắc chắn muốn xóa/từ chối báo cáo này không?")) {
        try {
            await remove(ref(db, 'reports/' + currentSelectedReportId));
            alert("Đã xóa báo cáo thành công!");
            closeDetailModal();
        } catch (e) {
            alert("Lỗi khi xóa báo cáo: " + e.message);
        }
    }
};