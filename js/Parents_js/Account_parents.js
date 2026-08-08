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
        if (currentUser) {
            try {
                const { db, ref, get } = await import('/stopbully/js/script.js');
                const snapshot = await get(ref(db, `users/${currentUser}`));
                if (snapshot.exists()) {
                    const data = snapshot.val();

                    // Tên người dùng
                    const nameEls = document.querySelectorAll('#account-component .name-field');
                    nameEls.forEach(el => el.textContent = data.name || currentUser);

                    // Trường hợp không có class, fallback tìm vị trí thứ nhất
                    const allFields = document.querySelectorAll('#account-component .profile-field');
                    if (allFields.length > 0) {
                        // Đặt các giá trị động nếu có phần tử target
                    }

                    // Tìm và cập nhật tên
                    fillField('profile-name', data.name || currentUser);
                    fillField('profile-phone', data.phone || '—');
                    fillField('profile-gender', data.gender || '—');
                    fillField('profile-class', data.roleClass || '—');
                    fillField('profile-role', translateRole(data.role));

                    // Nếu là phụ huynh: tìm học sinh liên kết
                    if (data.role === 'parent') {
                        const usersSnap = await get(ref(db, 'users'));
                        if (usersSnap.exists()) {
                            const allUsers = usersSnap.val();
                            const linked = Object.values(allUsers).find(u => u.linkedParent === currentUser);
                            fillField('profile-child', linked ? linked.name : 'Chưa liên kết');
                        }
                    }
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
    if (el) el.textContent = value;
}

function translateRole(role) {
    const map = { admin: 'Quản trị viên', school: 'Giáo viên / Nhà trường', parent: 'Phụ huynh', student: 'Học sinh' };
    return map[role] || role;
}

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