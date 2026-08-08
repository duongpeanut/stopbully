function initProfileComponent() {
    setTimeout(async () => {
        const btnClose = document.getElementById('btn-close-profile');
        const profileCard = document.getElementById('account-component');

        if (profileCard) {
            profileCard.classList.add('transition-all', 'duration-300', 'transform');
        }

        if (btnClose) {
            btnClose.onclick = function () { closeModal(); };
        }

        document.addEventListener('keydown', handleEscKey);

        // Load dữ liệu thực từ Firebase
        const currentUser = localStorage.getItem('currentUser');
        const currentRole = localStorage.getItem('role');

        if (currentUser) {
            try {
                const { db, ref, get } = await import('/stopbully/js/script.js');
                const snapshot = await get(ref(db, `users/${currentUser}`));
                if (snapshot.exists()) {
                    const data = snapshot.val();

                    // Tên người dùng: tìm span thứ nhất trong account-component bằng selector linh hoạt
                    const allSpans = profileCard ? profileCard.querySelectorAll('span:not(.text-emerald-600):not(.text-base):not(.inline-block)') : [];
                    if (allSpans[0]) allSpans[0].textContent = data.name || currentUser;

                    // Điền vào các field có ID cụ thể (nếu có)
                    fillField('profile-name', data.name || currentUser);
                    fillField('profile-phone', data.phone || '—');
                    fillField('profile-gender', data.gender || '—');
                    fillField('profile-class', data.roleClass || '—');
                    fillField('profile-role', translateRole(data.role));
                    fillField('account-description', data.description || '');
                }
            } catch (e) {
                console.error('Lỗi load profile:', e);
            }
        }

        console.log('✅ Profile Component initialized');
    }, 50);
}

function fillField(id, value) {
    const el = document.getElementById(id);
    if (el && value) el.textContent = value;
}

function translateRole(role) {
    const map = {
        admin: 'Quản trị viên',
        teacher: 'Giáo viên',
        parent: 'Phụ huynh',
        student: 'Học sinh'
    };
    return map[role] || (role || 'Học sinh');
}

// Đổi mật khẩu
window.submitChangePassword = async function () {
    const newPass = document.getElementById('new-password-input')?.value?.trim();
    const confirmPass = document.getElementById('confirm-password-input')?.value?.trim();
    const currentUser = localStorage.getItem('currentUser');

    if (!newPass || !confirmPass) {
        alert('⚠️ Vui lòng nhập đầy đủ mật khẩu!');
        return;
    }
    if (newPass !== confirmPass) {
        alert('❌ Mật khẩu xác nhận không khớp!');
        return;
    }
    if (newPass.length < 6) {
        alert('⚠️ Mật khẩu phải có ít nhất 6 ký tự!');
        return;
    }
    if (!currentUser) {
        alert('❌ Bạn chưa đăng nhập!');
        return;
    }

    try {
        const { db, ref, update } = await import('/stopbully/js/script.js');
        await update(ref(db, `users/${currentUser}`), { password: newPass });
        alert('✅ Đổi mật khẩu thành công!');
        document.getElementById('change-password-section')?.classList.add('hidden');
        document.getElementById('new-password-input').value = '';
        document.getElementById('confirm-password-input').value = '';
    } catch (e) {
        alert('❌ Lỗi đổi mật khẩu: ' + e.message);
    }
};

// Đăng xuất
window.handleLogout = function () {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('currentUserName');
    localStorage.removeItem('role');
    localStorage.removeItem('roleClass');
    window.location.href = '/stopbully/index.html';
};

// Đóng modal
function closeModal() {
    const modalWrapper = document.querySelector('#modal-container > div');
    const profileCard = document.getElementById('account-component');

    if (modalWrapper && profileCard) {
        modalWrapper.classList.remove('opacity-100');
        modalWrapper.classList.add('opacity-0');
        profileCard.classList.remove('opacity-100', 'translate-y-0', 'scale-100');
        profileCard.classList.add('opacity-0', 'translate-y-4', 'scale-95');
        setTimeout(() => {
            const container = document.getElementById('modal-container');
            if (container) container.innerHTML = '';
            document.removeEventListener('keydown', handleEscKey);
        }, 300);
    } else {
        const container = document.getElementById('modal-container');
        if (container) container.innerHTML = '';
    }
}

function handleEscKey(e) {
    if (e.key === "Escape") closeModal();
}

window.initProfileComponent = initProfileComponent;
window.closeModal = closeModal;