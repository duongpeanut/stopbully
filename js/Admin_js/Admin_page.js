import { db, ref, onValue, update, push } from '/stopbully/js/script.js';
import { loadReportsAndTeacherData } from '/stopbully/Data_firebase/Reports_data.js';

let allReports = [];
let activeFilter = 'all';
let showAllReports = false;
let currentSelectedReportId = null;

const currentUserRole = localStorage.getItem('currentUser');
const currentTeacherClass = localStorage.getItem('currentTeacherClass') || '';

// KẾT NỐI FIREBASE REALTIME
document.addEventListener('DOMContentLoaded', () => {
    loadReportsAndTeacherData((reportsList) => {
        // Lưu dữ liệu nhận được từ file data vào biến toàn cục
        allReports = reportsList;

        // === SẮP XẾP DANH SÁCH THEO ĐÚNG YÊU CẦU ===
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

            // 4. Sắp xếp theo thời gian: Mới nhất lên trên
            const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return timeB - timeA; 
        });
        
        // Tiến hành cập nhật giao diện
        updateStatsUI();
        renderReports();
        updateChartFromData();
    });

    
});

// === CẬP NHẬT BIỂU ĐỒ TỪ DỮ LIỆU FIREBASE ===
function updateChartFromData() {
    const monthCounts = [0, 0, 0, 0, 0, 0];
    allReports.forEach(rep => {
        const date = new Date(rep.createdAt || Date.now());
        const month = date.getMonth(); // 0-11
        const idx = Math.min(Math.max(month - (new Date().getMonth() - 5), 0), 5);
        if (idx >= 0 && idx < 6) monthCounts[idx]++;
    });
    if (typeof updateChart === 'function') {
        updateChart(monthCounts);
    }
}

// === RENDER DANH SÁCH BÁO CÁO ===
function renderReports() {
    const container = document.getElementById('reports-container');
    if (!container) return;
    container.innerHTML = '';

    const TeacherClass  = localStorage.getItem('UserClass').trim().toLowerCase();

    const filtered = allReports.filter(rep => {
        const studentClass = (rep.studentClass || '').trim().toLowerCase();
        if (TeacherClass !== studentClass) return false;

        if (activeFilter === 'all') return true;
        if (activeFilter === 'urgent') return rep.priority === 'urgent';
        return rep.status === activeFilter;
    });

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 bg-white rounded-3xl border border-gray-100 shadow-3xs">
                <div class="text-3xl mb-2">📭</div>
                <p class="text-xs text-gray-400 font-medium">Không có báo cáo nào trùng khớp bộ lọc này.</p>
            </div>
        `;
        return;
    }

    const limit = 4;
    const reportsToDisplay = showAllReports ? filtered : filtered.slice(0, limit);

    reportsToDisplay.forEach(rep => {
        // Kiểm tra nếu là báo cáo nghi ngờ quấy rối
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

        // Nếu là bài fake thì thêm lớp mờ nhẹ giống file trước
        const cardExtraClass = rep.isSuspectedFake ? 'opacity-80 bg-red-50/30' : '';

        const cardHtml = `
            <div onclick="openDetailModal('${rep.id || rep._key}')" class="bg-white border border-gray-100 hover:border-indigo-200 rounded-3xl p-5 md:p-6 shadow-3xs hover:shadow-2xs transition duration-200 cursor-pointer text-left flex flex-col justify-between gap-3 relative overflow-hidden ${cardExtraClass}">
                <div class="space-y-2">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-[10px] text-gray-400 font-mono font-bold">${rep.id || rep._key}</span>
                            <span class="text-[10px] text-gray-300 font-medium">•</span>
                            <span class="text-[10px] text-gray-400 font-medium">${dateDisplay}</span>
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

// === LỌC ===
window.filterReports = function(status) {
    activeFilter = status;
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(btn => {
        btn.className = "filter-btn px-3.5 py-1.5 bg-white border border-gray-100 hover:bg-gray-100 text-gray-600 text-xs font-bold rounded-xl transition";
    });
    const activeBtn = document.getElementById(`filter-${status}`);
    if (activeBtn) {
        activeBtn.className = "filter-btn px-3.5 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl transition";
    }
    renderReports();
};

// === THỐNG KÊ ===
function updateStatsUI() {
    const currentRole = localStorage.getItem('role');
    const currentTeacherClass = (localStorage.getItem('UserClass') || '').trim().toLowerCase();

    // Chỉ lọc theo LỚP của giáo viên, độc lập với các nút tab đang chọn để các con số tổng luôn chính xác
    const classReports = allReports.filter(rep => {
        const reportClass = (rep.studentClass || rep.senderClass || '').trim().toLowerCase();
        if (reportClass !== currentTeacherClass) return false;
        
        return true;
    });

    const total = classReports.length;
    const urgent = classReports.filter(r => r.priority === 'urgent').length;
    const pending = classReports.filter(r => r.status === 'processing').length;
    const resolved = classReports.filter(r => r.status === 'resolved').length;

    const els = {
        'stat-total': total,
        'stat-urgent': urgent,
        'stat-pending': pending,
        'stat-resolved': resolved
    };
    for (const [id, val] of Object.entries(els)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }
}

// === MỞ MODAL CHI TIẾT ===
window.openDetailModal = function(id) {
    const rep = allReports.find(r => (r.id === id || r._key === id));
    if (!rep) return;

    currentSelectedReportId = rep._key || rep.id;

    document.getElementById('modal-report-id').textContent = rep.id || rep._key;
    document.getElementById('modal-sender-name').textContent = rep.isAnonymous !== false ? "🔒 Ẩn danh học sinh bảo mật" : (rep.senderName || rep.senderId);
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

    // Xử lý huy hiệu trong modal chuẩn theo trạng thái fake / khẩn cấp / thường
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

    // Hiển thị nút "Không nhận / Xóa báo cáo" trong modal (nếu giao diện HTML của bạn có nút id="btn-reject-report")
    const rejectBtn = document.getElementById('btn-reject-report');
    if (rejectBtn) {
        rejectBtn.classList.remove('hidden'); 
    }

    const modal = document.getElementById('detail-modal');
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
};

window.closeDetailModal = function() {
    document.getElementById('detail-modal').classList.add('hidden');
    document.body.style.overflow = 'auto';
    currentSelectedReportId = null;
};

// === LƯU CẬP NHẬT TRẠNG THÁI → FIREBASE ===
window.submitStatusUpdate = function() {
    if (!currentSelectedReportId) return;

    const newStatus = document.getElementById('update-status-select').value;
    const newPriority = document.getElementById('update-priority-select').value;
    const newFeedback = document.getElementById('update-feedback-text').value.trim();

    const reportRef = ref(db, `reports/${currentSelectedReportId}`);
    update(reportRef, {
        status: newStatus,
        priority: newPriority,
        feedback: newFeedback,
        updatedAt: new Date().toISOString()
    }).then(() => {
        closeDetailModal();
        alert(`✅ Đã cập nhật thành công báo cáo!`);
    }).catch(err => {
        alert('❌ Lỗi cập nhật: ' + err.message);
    });
};

// === ĐĂNG THÔNG BÁO → FIREBASE ===
window.postAnnouncement = function(e) {
    e.preventDefault();

    const title = document.getElementById('ann-title').value.trim();
    const receiver = document.getElementById('ann-receiver') ? document.getElementById('ann-receiver').value : 'Tất cả mọi người';
    const category = document.getElementById('ann-category').value;
    const summary = document.getElementById('ann-summary').value.trim();
    const body = document.getElementById('ann-body').value.trim();

    if (!title || !summary || !body) {
        alert('Vui lòng điền đầy đủ thông tin để công bố thông báo!');
        return;
    }

    const notifRef = ref(db, 'notifications');
    const newNotif = {
        title,
        receiver: receiver || 'Tất cả mọi người',
        category,
        summary,
        body,
        createdAt: new Date().toISOString(),
        author: localStorage.getItem('currentUserName') || 'Admin'
    };

    push(notifRef, newNotif).then(() => {
        const successDiv = document.getElementById('announce-success');
        if (successDiv) {
            successDiv.classList.remove('hidden');
            setTimeout(() => successDiv.classList.add('hidden'), 3000);
        }
        document.getElementById('announcement-form').reset();
    }).catch(err => {
        alert('Lỗi gửi thông báo: ' + err.message);
    });
};

// Đóng modal khi click ngoài
const detailModal = document.getElementById('detail-modal');
if (detailModal) {
    detailModal.addEventListener('click', (e) => {
        if (e.target === detailModal) closeDetailModal();
    });
}

// HÀM XÓA / TỪ CHỐI BÁO CÁO TRỰC TIẾP
window.rejectReport = async function() {
    if (!currentSelectedReportId) return;
    if (confirm("Bạn có chắc chắn muốn xóa/từ chối báo cáo này không?")) {
        try {
            const reportRef = ref(db, 'reports/' + currentSelectedReportId);
            // Dùng hàm remove từ firebase
            await import('/stopbully/js/script.js').then(module => module.remove(reportRef)); // Hoặc gọi trực tiếp hàm remove nếu đã import ở đầu file
            
            alert("Đã xóa báo cáo thành công!");
            closeDetailModal();
        } catch (e) {
            // Trường hợp file script.js đã import sẵn từ đầu thì dùng cú pháp remove trực tiếp:
            try {
                await remove(ref(db, 'reports/' + currentSelectedReportId));
                alert("Đã xóa báo cáo thành công!");
                closeDetailModal();
            } catch (err) {
                alert("Lỗi khi xóa báo cáo: " + err.message);
            }
        }
    }
};