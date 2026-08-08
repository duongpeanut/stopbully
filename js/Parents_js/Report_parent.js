import { db, ref, push } from '/stopbully/js/script.js';

/**
 * Report_parent.js
 * Phụ huynh gửi báo cáo/phản ánh sự việc liên quan đến con em lên Firebase
 */
function initReportForm() {
    setTimeout(() => {
        const modalWrapper = document.querySelector('#modal-container > div');
        const mainContent = document.querySelector('#modal-container main');

        if (modalWrapper && mainContent) {
            modalWrapper.classList.add('transition-opacity', 'duration-300', 'opacity-0');
            mainContent.classList.add('transition-all', 'duration-300', 'transform', 'opacity-0', 'translate-y-8', 'scale-95');
            setTimeout(() => {
                modalWrapper.classList.remove('opacity-0');
                modalWrapper.classList.add('opacity-100');
                mainContent.classList.remove('opacity-0', 'translate-y-8', 'scale-95');
                mainContent.classList.add('opacity-100', 'translate-y-0', 'scale-100');
            }, 20);
        }

        const isAnonymousCheckbox = document.getElementById('isAnonymous');
        const nameContainer = document.getElementById('student-name-container');
        const reportForm = document.getElementById('incident-report-form');
        const formContainer = document.getElementById('report-form-container');
        const successContainer = document.getElementById('success-container');
        const errorDiv = document.getElementById('form-error');
        const errorMessage = document.getElementById('error-message');

        function toggleAnonymousFields() {
            if (isAnonymousCheckbox && nameContainer) {
                if (isAnonymousCheckbox.checked) {
                    nameContainer.classList.add('hidden');
                } else {
                    nameContainer.classList.remove('hidden');
                }
            }
        }

        if (isAnonymousCheckbox && nameContainer) {
            toggleAnonymousFields();
            isAnonymousCheckbox.addEventListener('change', toggleAnonymousFields);
        }

        if (reportForm && formContainer && successContainer) {
            formContainer.classList.add('transition-all', 'duration-300', 'transform');
            successContainer.classList.add('transition-all', 'duration-300', 'transform', 'opacity-0', 'scale-95');

            reportForm.addEventListener('submit', function (e) {
                e.preventDefault();

                // Ẩn lỗi cũ nếu có
                if (errorDiv) errorDiv.classList.add('hidden');

                // Lấy giá trị từ các input trên form
                const isAnonymous = isAnonymousCheckbox ? isAnonymousCheckbox.checked : true;
                const studentName = document.getElementById('student-name') ? document.getElementById('student-name').value.trim() : '';
                const phone = document.getElementById('student-phone') ? document.getElementById('student-phone').value.trim() : '';
                const gender = document.getElementById('student-gender') ? document.getElementById('student-gender').value : 'Nữ';
                const studentClass = document.getElementById('student-class') ? document.getElementById('student-class').value.trim() : '';
                const school = document.getElementById('student-school') ? document.getElementById('student-school').value.trim() : '';
                const content = document.getElementById('incident-content') ? document.getElementById('incident-content').value.trim() : '';
                const isUrgent = document.getElementById('isUrgent') ? document.getElementById('isUrgent').checked : false;

                // Kiểm tra bắt buộc các trường quan trọng
                if (!phone || !studentClass || !school || !content) {
                    if (errorDiv && errorMessage) {
                        errorMessage.textContent = 'Vui lòng điền đầy đủ các thông tin bắt buộc có dấu (*).';
                        errorDiv.classList.remove('hidden');
                    }
                    return;
                }

                // --- KIỂM TRA CHUỖI VÔ NGHĨA / GÕ PHÍM BỪA (SPAM) ---
                const lowerContent = content.toLowerCase();
                const spamKeywords = ["test", "haha", "hihi", "123", "abc", "đùa thôi"];
                let isSuspectedFake = false;

                if (content.length < 10 || spamKeywords.some(kw => lowerContent.includes(kw))) {
                    isSuspectedFake = true;
                }

                // Kiểm tra xem cụm từ dài có chứa nguyên âm tiếng Việt hợp lệ không
                const words = lowerContent.split(/\s+/);
                const hasValidWords = words.some(word => word.length > 3 && /[aeiouyăâêôơư]/.test(word));
                if (!hasValidWords && content.length > 8) {
                    isSuspectedFake = true;
                }

                const currentUser = localStorage.getItem('currentUser') || 'parent_unknown';
                const currentUserName = localStorage.getItem('currentUserName') || 'Phụ huynh';
                const reportId = 'REP-' + Math.floor(1000 + Math.random() * 9000);

                // Dữ liệu đẩy lên Firebase
                const reportData = {
                    id: reportId,
                    senderId: currentUser,
                    senderName: currentUserName,
                    isAnonymous: isAnonymous,
                    studentName: isAnonymous ? 'Ẩn danh bảo mật' : (studentName || 'Không rõ'),
                    phone: phone,
                    gender: gender,
                    studentClass: studentClass,
                    school: school,
                    content: content,
                    priority: isUrgent ? 'urgent' : 'regular',
                    status: 'received', // Mới tiếp nhận
                    isSuspectedFake: isSuspectedFake, // Đánh dấu nghi ngờ nếu gõ phím bừa
                    createdAt: new Date().toISOString(),
                    role: 'parent'
                };

                // Đẩy dữ liệu lên Firebase Realtime Database
                push(ref(db, 'reports'), reportData).then(() => {
                    // Chuyển giao diện sang màn hình thành công mượt mà
                    formContainer.classList.add('opacity-0', 'scale-95');
                    setTimeout(() => {
                        formContainer.classList.add('hidden');
                        successContainer.classList.remove('hidden');
                        setTimeout(() => {
                            successContainer.classList.remove('opacity-0', 'scale-95');
                            successContainer.classList.add('opacity-100', 'scale-100');
                        }, 20);
                    }, 300);
                }).catch(err => {
                    if (errorDiv && errorMessage) {
                        errorMessage.textContent = 'Lỗi hệ thống khi gửi: ' + err.message;
                        errorDiv.classList.remove('hidden');
                    }
                });
            });

            // Nút tạo phản ánh mới sau khi gửi thành công
            const newReportBtn = document.getElementById('btn-new-report-parent');
            if (newReportBtn) {
                newReportBtn.addEventListener('click', function () {
                    successContainer.classList.remove('opacity-100', 'scale-100');
                    successContainer.classList.add('opacity-0', 'scale-95');
                    setTimeout(() => {
                        reportForm.reset();
                        toggleAnonymousFields();
                        successContainer.classList.add('hidden');
                        formContainer.classList.remove('hidden');
                        setTimeout(() => {
                            formContainer.classList.remove('opacity-0', 'scale-95');
                            formContainer.classList.add('opacity-100', 'scale-100');
                        }, 20);
                    }, 300);
                });
            }
        }
    }, 50);
}

/**
 * Hàm load và hiển thị danh sách báo cáo của con em trong modal (Dùng cho phụ huynh xem lại lịch sử đơn)
 */
async function loadChildReports(containerId = 'modal-container') {
    // Giữ nguyên logic hiển thị danh sách lịch sử đơn của phụ huynh
    const currentUser = localStorage.getItem('currentUser');
    if (!currentUser) {
        alert('Bạn cần đăng nhập để xem báo cáo.');
        return;
    }

    const container = document.getElementById(containerId);
    if (!container) return;

    // Giữ nguyên cấu trúc popup danh sách lịch sử của bạn
    // ...
}

window.initReportForm = initReportForm;
window.loadChildReports = loadChildReports;