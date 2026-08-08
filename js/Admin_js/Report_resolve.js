import { db, ref, onValue, update, remove } from '/stopbully/js/script.js';

let reportsData = [];
let currentFilter = 'all';
let currentSearch = '';
let selectedReportId = null;

let violenceChartInstance = null;
let trendChartInstance = null;

document.addEventListener("DOMContentLoaded", function() {
    initCharts();
    fetchReports();
});

function fetchReports() {
    const reportsRef = ref(db, 'reports');
    onValue(reportsRef, (snapshot) => {
        reportsData = [];
        if (snapshot.exists()) {
            snapshot.forEach((child) => {
                reportsData.push(child.val());
            });
            // Sắp xếp: Mới nhất lên đầu. Nhưng nếu là Fake thì đẩy xuống cuối
            reportsData.sort((a, b) => {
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
    });
}

function renderReports() {
    const grid = document.getElementById('reports-grid');
    const emptyState = document.getElementById('empty-state');
    if (!grid || !emptyState) return;

    grid.innerHTML = '';

    const teacherClass = (localStorage.getItem('UserClass') || '').trim().toLowerCase();

    const filtered = reportsData.filter(r => {
        // Kiểm tra và lọc theo lớp của giáo viên trước
        const reportClass = (r.studentClass || r.senderClass || '').trim().toLowerCase();
        if (teacherClass && reportClass !== teacherClass) return false;

        const matchesStatus = currentFilter === 'all' || r.status === currentFilter;
        const matchesSearch = r.id.toLowerCase().includes(currentSearch.toLowerCase()) || 
                              r.content.toLowerCase().includes(currentSearch.toLowerCase()) ||
                              (r.senderName && r.senderName.toLowerCase().includes(currentSearch.toLowerCase()));
        return matchesStatus && matchesSearch;
    });

    // === GỌI HÀM CẬP NHẬT BIỂU ĐỒ TỪ DỮ LIỆU ĐÃ LỌC CỦA LỚP ===
    updateChartsWithData(filtered);

    if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        filtered.forEach(r => {
            const card = document.createElement('div');
            card.className = "report-card bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-4 relative flex flex-col justify-between";
            
            let priorityBadge = '';
            if (r.isSuspectedFake) {
                priorityBadge = `<span class="px-2 py-0.5 bg-red-100 text-red-700 rounded-lg text-[10px] font-bold uppercase border border-red-200">🚩 Nghi ngờ quấy rối</span>`;
                card.classList.add('opacity-80', 'bg-red-50/30');
            } else if (r.priority === 'urgent') {
                priorityBadge = `<span class="px-2 py-0.5 bg-red-50 text-red-600 rounded-lg text-[10px] font-bold uppercase">Khẩn cấp ⚡</span>`;
            } else {
                priorityBadge = `<span class="px-2 py-0.5 bg-slate-100 text-gray-500 rounded-lg text-[10px] font-bold uppercase">Thường</span>`;
            }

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
                    <div class="text-[11px] text-gray-400">Người gửi: <strong class="text-gray-700 font-medium">${r.senderName || 'Ẩn danh'}</strong></div>
                </div>
                <div class="flex items-center justify-between pt-4 border-t border-gray-50 mt-2">
                    ${statusBadge}
                    <button onclick="window.openDetailModal('${r.id}')" class="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl transition active:scale-95">
                        Xem & Xử lý
                    </button>
                </div>
            `;
            grid.appendChild(card);
        });
    }
}

window.handleSearch = function() {
    currentSearch = document.getElementById('search-input').value;
    renderReports();
}

window.filterStatus = function(status, element) {
    currentFilter = status;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-indigo-600', 'text-white');
        btn.classList.add('bg-white', 'text-gray-600');
    });
    element.classList.remove('bg-white', 'text-gray-600');
    element.classList.add('active', 'bg-indigo-600', 'text-white');
    renderReports();
}

window.toggleStatsSection = function() {
    const section = document.getElementById('stats-section');
    section.classList.toggle('hidden');
}

function initCharts() {
    const currentMonth = new Date().getMonth() + 1; // Lấy tháng hiện tại (1-12)
    const trendLabels = [];
    for (let i = 3; i >= 0; i--) {
        let m = currentMonth - i;
        let y = new Date().getFullYear();
        if (m <= 0) {
            m += 12; // Xử lý lùi về năm trước nếu qua tháng 1
        }
        trendLabels.push(`Tháng ${m}`);
    }

    const ctxViolence = document.getElementById('violenceChart')?.getContext('2d');
    if (ctxViolence) {
        violenceChartInstance = new Chart(ctxViolence, {
            type: 'doughnut',
            data: {
                labels: ['Bạo lực mạng', 'Tẩy chay/Cô lập', 'Đe dọa/Hăm dọa'],
                datasets: [{
                    data: [0, 0, 0], // Ban đầu để 0, sẽ cập nhật sau khi fetch dữ liệu
                    backgroundColor: ['#818cf8', '#c7d2fe', '#4f46e5'],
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

    const ctxTrend = document.getElementById('reportTrendChart')?.getContext('2d');
    if (ctxTrend) {
        trendChartInstance = new Chart(ctxTrend, {
            type: 'line',
            data: {
                labels: trendLabels, // Bạn có thể tùy chỉnh lại nhãn tháng nếu cần
                datasets: [{
                    label: 'Số lượng đơn nhận',
                    data: [0, 0, 0, 0], // Ban đầu để 0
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

function updateChartsWithData(filteredReports) {
    if (!violenceChartInstance || !trendChartInstance) return;

    // 1. Thống kê theo loại (Ví dụ: đếm dựa trên nội dung hoặc thuộc tính phân loại nếu có)
    // Ở đây ta ví dụ phân chia dựa theo từ khóa trong nội dung hoặc mặc định chia đều/đếm theo trạng thái
    let violenceNet = 0;
    let boycott = 0;
    let threat = 0;

    // Mảng lưu số lượng đơn theo 4 tháng gần nhất (hoặc bạn có thể tùy biến theo createdAt của đơn)
    let monthlyCounts = [0, 0, 0, 0]; 
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    filteredReports.forEach(r => {
        const content = (r.content || "").toLowerCase();
        
        // Phân loại ví dụ dựa trên từ khóa trong nội dung đơn
        if (content.includes('mạng') || content.includes('online') || content.includes('tin nhắn')) {
            violenceNet++;
        } else if (content.includes('tẩy chay') || content.includes('cô lập') || content.includes('bạn bè')) {
            boycott++;
        } else {
            threat++;
        }

        // Thống kê theo tháng dựa trên ngày tạo đơn (createdAt)
        if (r.createdAt) {
            const reportDate = new Date(r.createdAt);
            const rMonth = reportDate.getMonth() + 1;
            const rYear = reportDate.getFullYear();

            // Tính khoảng cách tháng so với tháng hiện tại
            // Ví dụ: hiện tại tháng 8, đơn ở tháng 5 cách 3 tháng -> nằm ở vị trí index 0 của mảng
            const monthDiff = (currentYear - rYear) * 12 + (currentMonth - rMonth);
            if (monthDiff >= 0 && monthDiff <= 3) {
                const index = 3 - monthDiff; // Đảo ngược để khớp với 4 tháng từ cũ tới mới (ví dụ: tháng 5, 6, 7, 8)
                monthlyCounts[index]++;
            }
        }
    });

    // Nếu không có dữ liệu phân loại cụ thể theo từ khóa, ta có thể chia đều tổng số đơn để biểu đồ không bị trống
    if (violenceNet === 0 && boycott === 0 && threat === 0 && filteredReports.length > 0) {
        violenceNet = Math.ceil(filteredReports.length * 0.4);
        boycott = Math.floor(filteredReports.length * 0.3);
        threat = filteredReports.length - violenceNet - boycott;
    }

    // Cập nhật biểu đồ hình tròn (Doughnut)
    violenceChartInstance.data.datasets[0].data = [violenceNet, boycott, threat];
    violenceChartInstance.update();

    // Cập nhật biểu đồ đường xu hướng (Line)
    // Nếu không dùng mảng theo tháng cố định, bạn có thể gán tổng số lượng đơn lọc được vào tháng hiện tại
    if (monthlyCounts.every(val => val === 0) && filteredReports.length > 0) {
        monthlyCounts[3] = filteredReports.length; // Đưa tổng số đơn vào tháng gần nhất
    }
    trendChartInstance.data.datasets[0].data = monthlyCounts;
    trendChartInstance.update();
}

window.updateChartData = function() {
    const vVal = parseInt(document.getElementById('input-violence-count').value) || 0;
    const rVal = parseInt(document.getElementById('input-report-count').value) || 0;

    if (violenceChartInstance && trendChartInstance) {
        const part1 = Math.round(vVal * 0.4);
        const part2 = Math.round(vVal * 0.35);
        const part3 = vVal - part1 - part2;
        violenceChartInstance.data.datasets[0].data = [part1, part2, part3];
        violenceChartInstance.update();

        trendChartInstance.data.datasets[0].data[3] = rVal;
        trendChartInstance.update();
        const currentClass = localStorage.getItem('UserClass') || localStorage.getItem('currentUserClass') || '-';
        alert(`Cập nhật số liệu biểu đồ lớp ${currentClass} thành công!`);
    }
}

window.openDetailModal = function(id) {
    selectedReportId = id;
    const report = reportsData.find(r => r.id === id);
    if (!report) return;

    document.getElementById('modal-report-id').textContent = report.id;
    document.getElementById('modal-sender-name').textContent = report.senderName || 'Ẩn danh';
    document.getElementById('modal-sender-class').textContent = report.studentClass || 'Chưa rõ';
    document.getElementById('modal-sender-phone').textContent = report.phone || 'Không có';
    document.getElementById('modal-report-date').textContent = report.createdAt ? new Date(report.createdAt).toLocaleDateString('vi-VN') : '--/--/--';
    document.getElementById('modal-content-text').textContent = report.content;
    document.getElementById('modal-attachment-status').textContent = report.attachmentName || 'Không có tệp đính kèm';
    
    document.getElementById('update-status-select').value = report.status || 'received';
    document.getElementById('update-priority-select').value = report.priority || 'regular';
    document.getElementById('update-feedback-text').value = report.feedback || '';

    const badge = document.getElementById('modal-priority-badge');
    const rejectBtn = document.getElementById('btn-reject-report');
    
    if (report.isSuspectedFake) {
        badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-100 text-red-700 border border-red-200";
        badge.textContent = "🚩 Nghi ngờ quấy rối";
        rejectBtn.classList.remove('hidden');
    } else if (report.priority === 'urgent') {
        badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-50 text-red-600";
        badge.textContent = "Khẩn cấp ⚡";
        rejectBtn.classList.add('hidden');
    } else {
        badge.className = "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-gray-500";
        badge.textContent = "Thường";
        rejectBtn.classList.add('hidden');
    }

    if (rejectBtn) {
        rejectBtn.classList.remove('hidden');
    }

    document.getElementById('detail-modal').classList.remove('hidden');
}

window.closeDetailModal = function() {
    document.getElementById('detail-modal').classList.add('hidden');
    selectedReportId = null;
}

window.submitStatusUpdate = async function() {
    if (!selectedReportId) return;
    const reportRef = ref(db, 'reports/' + selectedReportId);
    
    const newStatus = document.getElementById('update-status-select').value;
    const newPriority = document.getElementById('update-priority-select').value;
    const newFeedback = document.getElementById('update-feedback-text').value;

    try {
        await update(reportRef, {
            status: newStatus,
            priority: newPriority,
            feedback: newFeedback
        });
        alert(`Đã cập nhật đơn ${selectedReportId} thành công!`);
        window.closeDetailModal();
    } catch (e) {
        alert("Có lỗi xảy ra: " + e.message);
    }
}

window.rejectReport = async function() {
    if (!selectedReportId) return;
    if (confirm("Bạn có chắc chắn muốn xóa/từ chối báo cáo này?")) {
        try {
            await remove(ref(db, 'reports/' + selectedReportId));
            alert("Đã xóa báo cáo quấy rối thành công!");
            window.closeDetailModal();
        } catch (e) {
            alert("Lỗi khi xóa báo cáo: " + e.message);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const userClass = localStorage.getItem('UserClass')  || '9A3';
    const classTitleSpan = document.querySelectorAll('.teacher-class-title');
    
    classTitleSpan.forEach(element => {
        element.textContent = userClass;
    });
});