function initNavbar() {

    const sidebar = document.getElementById('sidebar');
    const toggleBtn = document.getElementById('sidebar-toggle');
    const closeBtn = document.getElementById('close-sidebar');

    if (!sidebar || !toggleBtn) return;

    // Mở sidebar
    toggleBtn.addEventListener('click', () => {
        sidebar.classList.remove('-translate-x-full');
        toggleBtn.style.display = 'none';
    });

    // Đóng sidebar
    function closeSidebar() {
        sidebar.classList.add('-translate-x-full');
        toggleBtn.style.display = 'flex';
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', closeSidebar);
    }

    // Click ra ngoài
    document.addEventListener('click', (e) => {
        if (
            !sidebar.contains(e.target) &&
            !toggleBtn.contains(e.target)
        ) {
            closeSidebar();
        }
    });

    // Cập nhật thông tin người dùng lên sidebar
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
        import('/stopbully/js/script.js').then(({ db, ref, get }) => {
            get(ref(db, `users/${currentUser}`)).then(snapshot => {
                if (snapshot.exists()) {
                    const data = snapshot.val();
                    const nameEl = document.getElementById('sidebar-user-name');
                    const roleEl = document.getElementById('sidebar-user-role');
                    
                    if (nameEl) nameEl.textContent = data.name || currentUser;
                    if (roleEl) {
                        const roleMap = {
                            'admin': 'Quản trị viên',
                            'school': 'Ban Giám Hiệu / GV',
                            'parent': 'Phụ huynh',
                            'student': data.roleClass ? `Học sinh - ${data.roleClass}` : 'Học sinh'
                        };
                        roleEl.textContent = roleMap[data.role] || data.roleClass || 'Học sinh';
                    }
                }
            });
        }).catch(err => console.error("Lỗi cập nhật profile sidebar:", err));
    }
}

window.handleLogout = function() {
    if (confirm('Bạn có chắc muốn đăng xuất khỏi hệ thống?')) {
        localStorage.clear();
        // Redirect to index.html at root
        window.location.href = '/stopbully/index.html';
    }
};
