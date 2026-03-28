/* ============================================
   SCENIAS - App Principal con Firebase
   Sistema de planificación creativa de imágenes
   Colaborativo en tiempo real
   ============================================ */

// ====== DATA STORE ======
let appState = {
    currentView: 'dashboard',
    currentCourseId: null,
    currentProjectId: null,
    courses: []
};

// Temporary state for modals
let tempState = {
    editingSceneId: null,
    editingFrameSceneId: null,
    editingFrameId: null,
    transitionFrameSceneId: null,
    transitionFrameId: null,
    uploadTargetSceneId: null,
    uploadTargetFrameId: null
};

// Slideshow state
let slideshowState = {
    frames: [],
    currentIndex: 0,
    playing: false,
    interval: null
};

// Drag state
let dragState = {
    sceneId: null,
    frameId: null
};

// Active Firestore listeners (to unsubscribe when needed)
let unsubCourses = null;
let unsubProjects = {};

// Current authenticated user
let currentUser = null;

// Admin email (UPDATE THIS)
const ADMIN_EMAIL = '141002@unsaac.edu.pe';

// Current user role: 'admin', 'editor', 'viewer'
let currentRole = 'viewer';
let isAuthorized = false;

// Admin panel current tab
let adminCurrentTab = 'users';

// ====== ROLE HELPERS ======
function isAdmin() { return currentRole === 'admin'; }
function canEdit() { return isAuthorized && (currentRole === 'admin' || currentRole === 'editor'); }
function canView() { return isAuthorized; }

function getRoleLabel(role) {
    return { admin: 'Admin', editor: 'Editor', viewer: 'Visualizador' }[role] || role;
}

function getRoleColor(role) {
    return { admin: '#6c63ff', editor: '#00b894', viewer: '#999' }[role] || '#999';
}

// ====== AUTHENTICATION ======
function initAuth() {
    auth.onAuthStateChanged(function (user) {
        if (user) {
            currentUser = user;
            // Save/update user profile and get role/auth status
            saveUserProfileAndGetAuth(user).then(function (data) {
                currentRole = data.role;
                isAuthorized = data.isAuthorized;

                if (!isAuthorized && !isAdmin()) {
                    // Not authorized - show access denied
                    document.getElementById('login-overlay').classList.add('hidden');
                    document.getElementById('denied-user-email').textContent = user.email;
                    document.getElementById('modal-access-denied').classList.add('active');
                } else {
                    document.getElementById('modal-access-denied').classList.remove('active');
                    document.getElementById('login-overlay').classList.add('hidden');
                    showUserInfo(user);
                    applyRoleRestrictions();
                    navigateTo('dashboard');
                    startCoursesListener();
                    if (isAdmin()) {
                        startPendingUsersListener();
                    }
                }
            }).catch(function (err) {
                console.error('Error obteniendo rol:', err);
                toast('Error al verificar permisos');
            });
        } else {
            currentUser = null;
            currentRole = 'viewer';
            isAuthorized = false;
            document.getElementById('login-overlay').classList.remove('hidden');
            document.getElementById('modal-access-denied').classList.remove('active');
            hideUserInfo();
            stopAllListeners();
            appState.courses = [];
        }
    });
}

function saveUserProfileAndGetAuth(user) {
    var userRef = db.collection('users').doc(user.uid);
    return userRef.get().then(function (doc) {
        var isSystemAdmin = (user.email === ADMIN_EMAIL);

        if (!doc.exists) {
            // New user registration
            var role = isSystemAdmin ? 'admin' : 'viewer';
            var authorized = isSystemAdmin; // Admin is auto-authorized

            var userData = {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName || '',
                photoURL: user.photoURL || '',
                role: role,
                isAuthorized: authorized,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            };

            return userRef.set(userData).then(function () {
                return { role: role, isAuthorized: authorized };
            });
        } else {
            // Update user info and check for admin correction
            var data = doc.data();
            var updates = {
                lastLogin: firebase.firestore.FieldValue.serverTimestamp(),
                displayName: user.displayName || '',
                photoURL: user.photoURL || ''
            };

            var finalRole = data.role || 'viewer';
            var finalAuth = data.isAuthorized || false;

            if (isSystemAdmin) {
                finalRole = 'admin';
                finalAuth = true;
                if (data.role !== 'admin' || data.isAuthorized !== true) {
                    updates.role = 'admin';
                    updates.isAuthorized = true;
                }
            }

            userRef.update(updates);
            return { role: finalRole, isAuthorized: finalAuth };
        }
    });
}

function applyRoleRestrictions() {
    var adminPanelBtn = document.getElementById('btn-admin-panel');
    adminPanelBtn.style.display = isAdmin() ? 'flex' : 'none';

    // Toggle Visibility of Create/Delete elements based on canEdit()
    const canUserEdit = canEdit();

    // Deletion buttons
    document.querySelectorAll('.course-card-delete, .project-card-delete, .btn-delete, .btn-frame-delete').forEach(btn => {
        btn.style.setProperty('display', canUserEdit ? 'flex' : 'none', 'important');
    });

    // Addition buttons/cards
    document.querySelectorAll('.course-card-add, .project-card-add, .btn-agregar-escena, .btn-bulk-upload, .frame-card-add').forEach(btn => {
        btn.style.setProperty('display', canUserEdit ? 'flex' : 'none', 'important');
    });
}

function loginWithGoogle() {
    auth.signInWithPopup(googleProvider).catch(function (error) {
        console.error('Error de login:', error);
        alert('Error al iniciar sesión con Google: ' + error.message + '\n\nCódigo de error: ' + error.code + '\n\nNOTA: Si estás en modo incógnito o bloqueas cookies de terceros, Firebase Auth podría fallar.');
        toast('Error: ' + error.message);
    });
}

function logout() {
    auth.signOut().catch(function (error) {
        console.error('Error al cerrar sesión:', error);
    });
}

function showUserInfo(user) {
    const nameEl = document.getElementById('user-name');
    const avatarEl = document.getElementById('user-avatar');
    const roleBadge = document.getElementById('role-badge');
    nameEl.textContent = user.displayName || user.email || 'Usuario';
    if (roleBadge) {
        roleBadge.textContent = getRoleLabel(currentRole);
        roleBadge.style.background = getRoleColor(currentRole);
        roleBadge.style.display = 'inline-block';
    }
    if (user.photoURL) {
        avatarEl.innerHTML = '<img src="' + user.photoURL + '" alt="Avatar" referrerpolicy="no-referrer">';
    } else {
        avatarEl.innerHTML = '<i class="fas fa-user"></i>';
    }
}

function hideUserInfo() {
    document.getElementById('user-name').textContent = '';
    document.getElementById('user-avatar').innerHTML = '<i class="fas fa-user"></i>';
    var roleBadge = document.getElementById('role-badge');
    if (roleBadge) roleBadge.style.display = 'none';
}

// ====== ADMIN PANEL ======
function openAdminPanel() {
    if (!isAdmin()) return;
    switchAdminTab('users');
    showModal('modal-admin-panel');
    loadAdminUsers();
}

function switchAdminTab(tab) {
    adminCurrentTab = tab;
    document.getElementById('admin-tab-users').classList.toggle('active', tab === 'users');
    document.getElementById('admin-tab-pending').classList.toggle('active', tab === 'pending');
    loadAdminUsers();
}

function loadAdminUsers() {
    var listEl = document.getElementById('admin-users-list');
    listEl.innerHTML = '<p style="color:#999;font-size:13px;text-align:center;padding:20px">Cargando...</p>';
    var q = (adminCurrentTab === 'pending')
        ? db.collection('users').where('isAuthorized', '==', false)
        : db.collection('users');

    q.orderBy('createdAt', 'desc').get().then(function (snap) {
        if (snap.empty) {
            listEl.innerHTML = '<p style="color:#999;font-size:13px;text-align:center;padding:20px">No hay usuarios en esta lista.</p>';
            return;
        }
        var html = '<table class="admin-table"><thead><tr>' +
            '<th>Usuario</th><th>Email</th><th>Estado</th><th>Rol</th>' +
            '</tr></thead><tbody>';
        snap.forEach(function (doc) {
            var u = doc.data();
            var isSelf = currentUser && doc.id === currentUser.uid;
            var roleColor = getRoleColor(u.role);
            var avatar = u.photoURL
                ? '<img src="' + u.photoURL + '" class="admin-user-avatar" referrerpolicy="no-referrer">'
                : '<div class="admin-user-avatar-placeholder"><i class="fas fa-user"></i></div>';

            var authToggle = isSelf ? (u.isAuthorized ? '✅ Autorizado' : '❌ Pendiente') :
                '<button class="btn-auth-toggle ' + (u.isAuthorized ? 'authorized' : 'pending') + '" onclick="toggleUserAuth(\'' + doc.id + '\', ' + !u.isAuthorized + ')">' +
                (u.isAuthorized ? 'Autorizado' : 'Autorizar') + '</button>';

            html += '<tr>' +
                '<td><div class="admin-user-cell">' + avatar + '<span>' + escapeHtml(u.displayName || 'Sin nombre') + (isSelf ? ' <em style="color:#999;font-size:11px">(tú)</em>' : '') + '</span></div></td>' +
                '<td style="font-size:12px;color:#666">' + escapeHtml(u.email || '') + '</td>' +
                '<td>' + authToggle + '</td>' +
                '<td>' + (isSelf ? '<span class="role-tag" style="background:' + roleColor + '">' + getRoleLabel(u.role) + '</span>' :
                    '<select class="role-select" onchange="changeUserRole(\'' + doc.id + '\', this.value)">' +
                    '<option value="admin"' + (u.role === 'admin' ? ' selected' : '') + '>Admin</option>' +
                    '<option value="editor"' + (u.role === 'editor' ? ' selected' : '') + '>Editor</option>' +
                    '<option value="viewer"' + (u.role === 'viewer' ? ' selected' : '') + '>Visualizador</option>' +
                    '</select>') + '</td>' +
                '</tr>';
        });
        html += '</tbody></table>';
        listEl.innerHTML = html;
    }).catch(function (err) {
        console.error('Error cargando usuarios:', err);
        listEl.innerHTML = '<p style="color:#e74c3c;font-size:13px;text-align:center;padding:20px">Error al cargar usuarios.</p>';
    });
}

function toggleUserAuth(uid, newStatus) {
    if (!isAdmin()) return;
    db.collection('users').doc(uid).update({ isAuthorized: newStatus }).then(function () {
        toast(newStatus ? 'Usuario autorizado' : 'Acceso revocado');
        setTimeout(function () { loadAdminUsers(); }, 300);
    }).catch(function (err) {
        console.error('Error actualizando autorización:', err);
        toast('Error al actualizar');
    });
}

function changeUserRole(uid, newRole) {
    if (!isAdmin()) return;
    db.collection('users').doc(uid).update({ role: newRole }).then(function () {
        toast('Rol actualizado a: ' + getRoleLabel(newRole));
        setTimeout(function () { loadAdminUsers(); }, 500);
    }).catch(function (err) {
        console.error('Error actualizando rol:', err);
        toast('Error al actualizar rol');
    });
}

var unsubPendingUsers = null;
function startPendingUsersListener() {
    if (unsubPendingUsers) unsubPendingUsers();
    unsubPendingUsers = db.collection('users').where('isAuthorized', '==', false)
        .onSnapshot(function (snap) {
            var countEl = document.getElementById('pending-count');
            if (countEl) {
                countEl.textContent = snap.size;
                countEl.style.display = snap.size > 0 ? 'inline-flex' : 'none';
            }
        });
}

// ====== FIRESTORE LISTENERS (REAL-TIME) ======
function startCoursesListener() {
    if (unsubCourses) unsubCourses();

    unsubCourses = db.collection('courses').orderBy('createdAt', 'asc').onSnapshot(function (snapshot) {
        appState.courses = [];
        snapshot.forEach(function (doc) {
            const data = doc.data();
            appState.courses.push({
                id: doc.id,
                name: data.name || '',
                style: data.style || 'light',
                createdBy: data.createdBy || '',
                createdAt: data.createdAt,
                projects: []
            });
        });

        // Start project listeners for each course
        appState.courses.forEach(function (course) {
            startProjectsListener(course.id);
        });

        // Clean up project listeners for removed courses
        const courseIds = appState.courses.map(function (c) { return c.id; });
        Object.keys(unsubProjects).forEach(function (id) {
            if (courseIds.indexOf(id) === -1) {
                unsubProjects[id]();
                delete unsubProjects[id];
            }
        });

        rerenderCurrentView();
        applyRoleRestrictions();
    }, function (error) {
        console.error('Error en listener de cursos:', error);
        toast('Error al cargar cursos');
    });
}

function startProjectsListener(courseId) {
    if (unsubProjects[courseId]) unsubProjects[courseId]();

    unsubProjects[courseId] = db.collection('courses').doc(courseId)
        .collection('projects').orderBy('createdAt', 'asc')
        .onSnapshot(function (snapshot) {
            const course = appState.courses.find(function (c) { return c.id === courseId; });
            if (!course) return;

            course.projects = [];
            snapshot.forEach(function (doc) {
                const data = doc.data();
                course.projects.push({
                    id: doc.id,
                    title: data.title || '',
                    course: course.name,
                    status: data.status || 'pendiente',
                    time: data.time || '0:00',
                    lastEdit: data.lastEdit || 'ahora',
                    description: data.description || '',
                    guion: data.guion || '',
                    scenes: data.scenes || [],
                    createdBy: data.createdBy || '',
                    updatedBy: data.updatedBy || '',
                    createdAt: data.createdAt
                });
            });

            rerenderCurrentView();
            applyRoleRestrictions();
        }, function (error) {
            console.error('Error en listener de proyectos:', error);
        });
}

function stopAllListeners() {
    if (unsubCourses) { unsubCourses(); unsubCourses = null; }
    Object.keys(unsubProjects).forEach(function (id) {
        unsubProjects[id]();
    });
    unsubProjects = {};
}

function rerenderCurrentView() {
    if (appState.currentView === 'dashboard') {
        renderDashboard();
    } else if (appState.currentView === 'course') {
        renderCourseDetail();
    } else if (appState.currentView === 'video') {
        renderVideoDetail();
    }
}

// ====== FIRESTORE CRUD: COURSES ======
function addCourseToDb(name) {
    return db.collection('courses').add({
        name: name,
        style: 'light',
        createdBy: currentUser ? currentUser.email : '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
}

function deleteCourseFromDb(courseId) {
    // First delete all projects in the subcollection
    return db.collection('courses').doc(courseId).collection('projects').get()
        .then(function (snapshot) {
            var batch = db.batch();
            snapshot.forEach(function (doc) {
                batch.delete(doc.ref);
            });
            return batch.commit();
        })
        .then(function () {
            return db.collection('courses').doc(courseId).delete();
        });
}

// ====== FIRESTORE CRUD: PROJECTS ======
function addProjectToDb(courseId, data) {
    return db.collection('courses').doc(courseId).collection('projects').add({
        title: data.title,
        status: 'pendiente',
        time: '0:00',
        lastEdit: 'ahora',
        description: '',
        guion: '',
        scenes: [],
        createdBy: currentUser ? currentUser.email : '',
        updatedBy: currentUser ? currentUser.email : '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
}

function updateProjectInDb(courseId, projectId, data) {
    data.updatedBy = currentUser ? currentUser.email : '';
    data.lastEdit = new Date().toLocaleString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return db.collection('courses').doc(courseId).collection('projects').doc(projectId).update(data);
}

function deleteProjectFromDb(courseId, projectId) {
    // Las imágenes se gestionan en Cloudinary. 
    // Por ahora solo eliminamos las referencias en Firestore.
    return db.collection('courses').doc(courseId).collection('projects').doc(projectId).delete();
}

function updateScenesInDb(courseId, projectId, scenes) {
    var totalSeconds = 0;
    scenes.forEach(function (scene) {
        if (scene.frames) {
            scene.frames.forEach(function (frame) {
                totalSeconds += parseFloat(frame.duration) || 0;
            });
        }
    });

    var m = Math.floor(totalSeconds / 60);
    var s = Math.round(totalSeconds % 60);
    var timeString = m + ":" + String(s).padStart(2, '0');

    return updateProjectInDb(courseId, projectId, { 
        scenes: scenes,
        time: timeString
    });
}

// ====== IMAGE UPLOAD (Cloudinary) ======
var CLOUDINARY_CLOUD_NAME = 'dcwi5l5wu';
var CLOUDINARY_UPLOAD_PRESET = 'scenias_uploads';

function resizeImageToBlob(file, maxW) {
    return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function (e) {
            var img = new Image();
            img.onload = function () {
                var w = img.width, h = img.height;
                if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
                var canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                canvas.toBlob(function (blob) {
                    if (blob) resolve(blob);
                    else reject(new Error('Error al convertir la imagen.'));
                }, 'image/jpeg', 0.75);
            };
            img.onerror = function () {
                reject(new Error('El formato de la imagen no es compatible (ej. HEIC de iPhone). Intenta con JPG, PNG o WebP.'));
            };
            img.src = e.target.result;
        };
        reader.onerror = function () {
            reject(new Error('Fallo al leer el archivo.'));
        };
        reader.readAsDataURL(file);
    });
}

function uploadFrameImage(courseId, projectId, frameId, file) {
    return resizeImageToBlob(file, 800).then(function (blob) {
        var formData = new FormData();
        formData.append('file', blob);
        formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
        formData.append('folder', 'scenias/' + courseId + '/' + projectId);

        return fetch('https://api.cloudinary.com/v1_1/' + CLOUDINARY_CLOUD_NAME + '/image/upload', {
            method: 'POST',
            body: formData
        });
    }).then(function (response) {
        return response.json();
    }).then(function (data) {
        if (data.error) throw new Error(data.error.message);
        return { url: data.secure_url, storagePath: data.public_id };
    });
}

function deleteFrameImage(storagePath) {
    // Cloudinary deletion requires server-side signed requests.
    // Images are kept in Cloudinary but removed from Firestore references.
    return Promise.resolve();
}

// ====== UTILITIES ======
function genId() { return Date.now() + '' + Math.floor(Math.random() * 10000); }

function getProjectCount(course) { return course.projects.length; }

function getTotalTime(course) {
    var totalSeconds = 0;
    course.projects.forEach(function (p) {
        var parts = p.time.split(':');
        if (parts.length === 2) totalSeconds += parseInt(parts[0]) * 60 + parseInt(parts[1]);
    });
    var h = Math.floor(totalSeconds / 3600);
    var m = Math.floor((totalSeconds % 3600) / 60);
    var s = totalSeconds % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function getRecentProjects() {
    var all = [];
    appState.courses.forEach(function (c) {
        c.projects.forEach(function (p) {
            all.push(Object.assign({}, p, { courseName: c.name, courseId: c.id }));
        });
    });
    return all.slice(0, 3);
}

function getStatusLabel(s) {
    return { pendiente: 'Pendiente', progreso: 'Progreso', grabado: 'Grabado' }[s] || s;
}

function getTransitionLabel(t) {
    return { none: 'Ninguna', fade: 'Fundido', 'slide-left': 'Deslizar Izq.', 'slide-right': 'Deslizar Der.', 'zoom-in': 'Zoom In', 'zoom-out': 'Zoom Out', flip: 'Voltear', dissolve: 'Disolver' }[t] || t;
}

function getProject() {
    var course = appState.courses.find(function (c) { return c.id === appState.currentCourseId; });
    if (!course) return null;
    return course.projects.find(function (p) { return p.id === appState.currentProjectId; }) || null;
}

function getProjectById(courseId, projectId) {
    var course = appState.courses.find(function (c) { return c.id === courseId; });
    if (!course) return null;
    return course.projects.find(function (p) { return p.id === projectId; }) || null;
}

function updateAllProjectTimes() {
    // Helper para recalcular tiempos de todos los proyectos si es necesario
    appState.courses.forEach(function(c) {
        c.projects.forEach(function(p) {
            updateScenesInDb(c.id, p.id, p.scenes);
        });
    });
}

function getCourse() {
    return appState.courses.find(function (c) { return c.id === appState.currentCourseId; }) || null;
}

function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(function () { el.classList.remove('show'); }, 2500);
}

// ====== NAVIGATION ======
function navigateTo(view, data) {
    data = data || {};
    document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
    appState.currentView = view;

    if (view === 'dashboard') {
        document.getElementById('dashboard-view').classList.add('active');
        renderDashboard();
    } else if (view === 'course') {
        appState.currentCourseId = data.courseId;
        document.getElementById('course-view').classList.add('active');
        renderCourseDetail();
    } else if (view === 'video') {
        appState.currentCourseId = data.courseId;
        appState.currentProjectId = data.projectId;
        document.getElementById('video-view').classList.add('active');
        switchTab('descripcion');
        renderVideoDetail();
    }
}

// ====== RENDER: DASHBOARD ======
function renderDashboard() {
    renderRecentProjects();
    renderCourses();
}

function renderRecentProjects() {
    var container = document.getElementById('recientes-grid');
    var recents = getRecentProjects();
    if (recents.length === 0) {
        container.innerHTML = '<p style="color:#999;font-size:13px;">No hay proyectos recientes.</p>';
        return;
    }
    container.innerHTML = recents.map(function (p) {
        var firstImage = getFirstImage(p);
        return '<div class="project-card" onclick="openProject(\'' + p.courseId + '\', \'' + p.id + '\')">' +
            '<button class="project-card-delete" onclick="event.stopPropagation(); deleteProject(\'' + p.courseId + '\', \'' + p.id + '\')" title="Eliminar"><i class="fas fa-times"></i></button>' +
            '<div class="project-card-thumb">' +
            (firstImage ? '<img src="' + firstImage + '" alt="">' : '<i class="fas fa-image"></i>') +
            '</div>' +
            '<div class="project-card-body">' +
            '<div class="project-card-title">' + escapeHtml(p.title) + '</div>' +
            '<div class="project-card-info">' +
            '<span class="project-card-course">Curso: ' + escapeHtml(p.courseName) + '</span>' +
            '<span class="badge badge-' + p.status + '">' + getStatusLabel(p.status) + '</span>' +
            '</div>' +
            '<div class="project-card-meta">' +
            '<span>Tiempo: ' + p.time + ' min</span>' +
            '<span>edit: ' + p.lastEdit + '</span>' +
            '</div>' +
            '</div>' +
            '</div>';
    }).join('');
}

function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getFirstImage(project) {
    if (!project.scenes) return null;
    for (var i = 0; i < project.scenes.length; i++) {
        var scene = project.scenes[i];
        if (!scene.frames) continue;
        for (var j = 0; j < scene.frames.length; j++) {
            if (scene.frames[j].image) return scene.frames[j].image;
        }
    }
    return null;
}

function renderCourses() {
    var container = document.getElementById('cursos-grid');
    container.innerHTML = appState.courses.map(function (c, i) {
        var count = getProjectCount(c);
        var time = getTotalTime(c);
        var cls = i === 0 ? 'course-card-dark' : 'course-card-light';
        return '<div class="course-card ' + cls + '" onclick="openCourse(\'' + c.id + '\')">' +
            '<button class="course-card-delete" onclick="event.stopPropagation(); deleteCourse(\'' + c.id + '\')" title="Eliminar"><i class="fas fa-times"></i></button>' +
            '<div class="course-card-name">' + escapeHtml(c.name) + '</div>' +
            '<div class="course-card-label">Tiempo total</div>' +
            '<div class="course-card-bottom">' +
            '<span class="course-card-count">' + count + '</span>' +
            '<div class="course-card-time-wrap">' +
            '<div class="course-card-time">' + time + ' horas</div>' +
            (i === 0 ? '<span class="course-card-time-badge">' + count + ' proy.</span>' : '') +
            '</div>' +
            '</div>' +
            '</div>';
    }).join('') +
        '<div class="course-card course-card-add" onclick="showModal(\'modal-add-course\')">' +
        '<i class="fas fa-plus"></i>' +
        '</div>';
}

// ====== RENDER: COURSE DETAIL ======
function renderCourseDetail() {
    var course = getCourse();
    if (!course) return;
    document.getElementById('course-title').textContent = course.name;
    document.getElementById('course-projects-count').textContent = getProjectCount(course);
    document.getElementById('course-total-time').textContent = getTotalTime(course);

    var container = document.getElementById('projects-grid');
    container.innerHTML = course.projects.map(function (p) {
        var firstImage = getFirstImage(p);
        return '<div class="project-card" onclick="openProject(\'' + course.id + '\', \'' + p.id + '\')">' +
            '<button class="project-card-delete" onclick="event.stopPropagation(); deleteProject(\'' + course.id + '\', \'' + p.id + '\')" title="Eliminar"><i class="fas fa-times"></i></button>' +
            '<div class="project-card-thumb">' +
            (firstImage ? '<img src="' + firstImage + '" alt="">' : '<i class="fas fa-image"></i>') +
            '</div>' +
            '<div class="project-card-body">' +
            '<div class="project-card-title">' + escapeHtml(p.title) + '</div>' +
            '<div class="project-card-info">' +
            '<span class="project-card-course">Curso: ' + escapeHtml(course.name) + '</span>' +
            '<span class="badge badge-' + p.status + '">' + getStatusLabel(p.status) + '</span>' +
            '</div>' +
            '<div class="project-card-meta">' +
            '<span>Tiempo: ' + p.time + ' min</span>' +
            '<span>edit: ' + p.lastEdit + '</span>' +
            '</div>' +
            '</div>' +
            '</div>';
    }).join('') +
        '<div class="project-card-add" onclick="showModal(\'modal-add-project\')">' +
        '<i class="fas fa-plus"></i>' +
        '<span>NUEVO PROYECTO</span>' +
        '</div>';
}

// ====== RENDER: PROJECT DETAIL ======
function renderVideoDetail() {
    var project = getProject();
    if (!project) return;

    document.getElementById('video-title').textContent = project.title;
    document.getElementById('video-status-select').value = project.status;
    document.getElementById('video-time').textContent = project.time + ' min';

    // Only update textareas if they don't have focus (avoid overwriting while user is typing)
    var descEl = document.getElementById('descripcion-text');
    var guionEl = document.getElementById('guion-text');
    if (document.activeElement !== descEl) {
        descEl.value = project.description || '';
    }
    if (document.activeElement !== guionEl) {
        guionEl.value = project.guion || '';
    }

    renderStoryboard(project);
}

function renderStoryboard(project) {
    var container = document.getElementById('storyboard-container');
    if (!project.scenes || project.scenes.length === 0) {
        container.innerHTML = '<p style="color:#999;font-size:13px;padding:12px 0;">No hay escenas. Agrega una nueva escena.</p>';
        return;
    }

    container.innerHTML = project.scenes.map(function (scene) {
        return '<div class="scene-block" data-scene-id="' + scene.id + '">' +
            '<div class="scene-header" onclick="toggleScene(\'' + scene.id + '\')">' +
            '<div class="scene-header-left">' +
            '<i class="fas fa-caret-right scene-toggle ' + (scene.expanded ? 'open' : '') + '"></i>' +
            '<span class="scene-name">' + escapeHtml(scene.name) + '</span>' +
            (scene.description ? '<span class="scene-desc-preview">(' + escapeHtml(scene.description.substring(0, 30)) + '...)</span>' : '') +
            '</div>' +
            '<div class="scene-header-actions" onclick="event.stopPropagation()">' +
            '<button class="btn-scene-action" onclick="editScene(\'' + scene.id + '\')" title="Editar"><i class="fas fa-pen"></i></button>' +
            '<button class="btn-scene-action btn-delete" onclick="deleteScene(\'' + scene.id + '\')" title="Eliminar"><i class="fas fa-trash"></i></button>' +
            '</div>' +
            '</div>' +
            '<div class="scene-body ' + (scene.expanded ? 'open' : '') + '">' +
            renderFrames(scene) +
            '</div>' +
            '</div>';
    }).join('');
}

function renderFrames(scene) {
    var html = '<div class="frames-flow">';

    if (scene.frames && scene.frames.length > 0) {
        scene.frames.forEach(function (frame, idx) {
            // Transition between frames
            if (idx > 0) {
                var tr = frame.transition || 'none';
                html += '<div class="frame-transition" onclick="openTransitionModal(\'' + scene.id + '\', \'' + frame.id + '\')" title="Cambiar transición">' +
                    '<i class="fas fa-arrow-right arrow-icon"></i>' +
                    '<span class="transition-type">' + (tr !== 'none' ? getTransitionLabel(tr) : '') + '</span>' +
                    '</div>';
            }

            var hasImg = frame.image ? true : false;
            html += '<div class="frame-card" draggable="true"' +
                ' data-scene-id="' + scene.id + '" data-frame-id="' + frame.id + '"' +
                ' ondragstart="onDragStart(event, \'' + scene.id + '\', \'' + frame.id + '\')"' +
                ' ondragover="onDragOver(event)"' +
                ' ondragenter="onDragEnter(event)"' +
                ' ondragleave="onDragLeave(event)"' +
                ' ondrop="onDrop(event, \'' + scene.id + '\', \'' + frame.id + '\')">' +
                '<div class="frame-card-actions">' +
                '<button class="frame-action-btn btn-frame-edit" onclick="editFrameDesc(\'' + scene.id + '\', \'' + frame.id + '\')" title="Editar"><i class="fas fa-pen"></i></button>' +
                '<button class="frame-action-btn btn-frame-delete" onclick="deleteFrame(\'' + scene.id + '\', \'' + frame.id + '\')" title="Eliminar"><i class="fas fa-trash"></i></button>' +
                '</div>' +
                '<div class="frame-image" onclick="onFrameImageClick(\'' + scene.id + '\', \'' + frame.id + '\')" title="' + (hasImg ? 'Ver/Cambiar imagen' : 'Subir imagen') + '">' +
                (hasImg ? '<img src="' + frame.image + '" alt="">' : '<i class="fas fa-mountain-sun"></i>') +
                '<div class="frame-duration-tag">' + (frame.duration || 3) + 's</div>' +
                '<div class="upload-hint">' + (hasImg ? 'Clic para cambiar' : 'Clic para subir') + '</div>' +
                '</div>' +
                (frame.label ? '<div class="frame-label" title="' + escapeHtml(frame.label) + '">' + escapeHtml(frame.label) + '</div>' : '') +
                '<div class="frame-buttons">' +
                '<button class="frame-btn frame-btn-captura" onclick="captureFrame(\'' + scene.id + '\', \'' + frame.id + '\')">CAPTURA</button>' +
                '<button class="frame-btn frame-btn-recursos" onclick="toast(\'Recursos del frame\')">RECURSOS</button>' +
                '<button class="frame-btn frame-btn-referencia" onclick="toast(\'Referencia del frame\')">REFERENCIA</button>' +
                '</div>' +
                '</div>';
        });
    }

    html += '<div class="frame-card-add" onclick="addFrame(\'' + scene.id + '\')">' +
        '<i class="fas fa-plus"></i>' +
        '<span>Agregar frame</span>' +
        '</div>';

    html += '</div>';
    return html;
}

// ====== ACTIONS: COURSES ======
function openCourse(id) { navigateTo('course', { courseId: id }); }

function deleteCourse(id) {
    if (!confirm('¿Eliminar este curso y todos sus proyectos?')) return;
    deleteCourseFromDb(id).then(function () {
        toast('Curso eliminado');
    }).catch(function (error) {
        console.error('Error eliminando curso:', error);
        toast('Error al eliminar curso');
    });
}

function addCourse() {
    var name = document.getElementById('input-course-name').value.trim();
    if (!name) return;
    hideModal('modal-add-course');
    addCourseToDb(name).then(function () {
        toast('Curso creado');
    }).catch(function (error) {
        console.error('Error creando curso:', error);
        toast('Error al crear curso');
    });
}

// ====== ACTIONS: PROJECTS ======
function openProject(courseId, projectId) {
    navigateTo('video', { courseId: courseId, projectId: projectId });
}

function deleteProject(courseId, projectId) {
    if (!confirm('¿Eliminar este proyecto?')) return;
    deleteProjectFromDb(courseId, projectId).then(function () {
        if (appState.currentView === 'video' && appState.currentProjectId === projectId) {
            navigateTo('course', { courseId: courseId });
        }
        toast('Proyecto eliminado');
    }).catch(function (error) {
        console.error('Error eliminando proyecto:', error);
        toast('Error al eliminar proyecto');
    });
}

function addProject() {
    var title = document.getElementById('input-project-title').value.trim();
    if (!title) return;
    var courseId = appState.currentCourseId;
    if (!courseId) return;
    hideModal('modal-add-project');
    addProjectToDb(courseId, { title: title }).then(function () {
        toast('Proyecto creado');
    }).catch(function (error) {
        console.error('Error creando proyecto:', error);
        toast('Error al crear proyecto');
    });
}

// ====== ACTIONS: SCENES ======
function toggleScene(sceneId) {
    var project = getProject();
    if (!project) return;
    var scenes = project.scenes.map(function (s) {
        if (s.id === sceneId) return Object.assign({}, s, { expanded: !s.expanded });
        return s;
    });
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes);
}

function addScene() {
    var project = getProject();
    if (!project) return;
    var num = project.scenes.length + 1;
    var scenes = project.scenes.slice();
    scenes.push({ id: genId(), name: 'Escena ' + num, description: '', expanded: true, frames: [] });
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes).then(function () {
        toast('Escena agregada');
    });
}

function editScene(sceneId) {
    var project = getProject();
    if (!project) return;
    var scene = project.scenes.find(function (s) { return s.id === sceneId; });
    if (!scene) return;
    tempState.editingSceneId = sceneId;
    document.getElementById('input-scene-name').value = scene.name;
    document.getElementById('input-scene-desc').value = scene.description || '';
    showModal('modal-edit-scene');
}

function confirmEditScene() {
    var project = getProject();
    if (!project) return;
    var scenes = project.scenes.map(function (s) {
        if (s.id === tempState.editingSceneId) {
            return Object.assign({}, s, {
                name: document.getElementById('input-scene-name').value.trim() || s.name,
                description: document.getElementById('input-scene-desc').value.trim()
            });
        }
        return s;
    });
    hideModal('modal-edit-scene');
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes).then(function () {
        toast('Escena actualizada');
    });
}

function deleteScene(sceneId) {
    if (!confirm('¿Eliminar esta escena y todos sus frames?')) return;
    var project = getProject();
    if (!project) return;

    // Delete images from Storage for frames in this scene
    var scene = project.scenes.find(function (s) { return s.id === sceneId; });
    if (scene && scene.frames) {
        scene.frames.forEach(function (frame) {
            if (frame.imageStoragePath) {
                deleteFrameImage(frame.imageStoragePath);
            }
        });
    }

    var scenes = project.scenes.filter(function (s) { return s.id !== sceneId; });
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes).then(function () {
        toast('Escena eliminada');
    });
}

// ====== ACTIONS: FRAMES ======
function addFrame(sceneId) {
    var project = getProject();
    if (!project) return;
    var scenes = project.scenes.map(function (s) {
        if (s.id === sceneId) {
            var frames = s.frames.slice();
            frames.push({ 
                id: genId(), 
                label: '', 
                notes: '', 
                script: '', // Nuevo campo de guion
                duration: 3, // Duración por defecto 3s
                image: null, 
                imageStoragePath: null, 
                transition: 'none' 
            });
            return Object.assign({}, s, { frames: frames });
        }
        return s;
    });
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes);
}

function deleteFrame(sceneId, frameId) {
    var project = getProject();
    if (!project) return;
    var scene = project.scenes.find(function (s) { return s.id === sceneId; });
    if (!scene) return;
    var frame = scene.frames.find(function (f) { return f.id === frameId; });

    // Delete image from Storage
    if (frame && frame.imageStoragePath) {
        deleteFrameImage(frame.imageStoragePath);
    }

    var scenes = project.scenes.map(function (s) {
        if (s.id === sceneId) {
            return Object.assign({}, s, { frames: s.frames.filter(function (f) { return f.id !== frameId; }) });
        }
        return s;
    });
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes).then(function () {
        toast('Frame eliminado');
    });
}

function editFrameDesc(sceneId, frameId) {
    var project = getProject();
    if (!project) return;
    var scene = project.scenes.find(function (s) { return s.id === sceneId; });
    if (!scene) return;
    var frame = scene.frames.find(function (f) { return f.id === frameId; });
    if (!frame) return;
    tempState.editingFrameSceneId = sceneId;
    tempState.editingFrameId = frameId;
    
    document.getElementById('input-frame-label').value = frame.label || '';
    document.getElementById('input-frame-notes').value = frame.notes || '';
    document.getElementById('input-frame-script').value = frame.script || '';
    document.getElementById('input-frame-duration').value = frame.duration || 3;
    
    showModal('modal-frame-desc');
}

function confirmEditFrame() {
    var project = getProject();
    if (!project) return;
    var label = document.getElementById('input-frame-label').value.trim();
    var notes = document.getElementById('input-frame-notes').value.trim();
    var script = document.getElementById('input-frame-script').value.trim();
    var duration = parseFloat(document.getElementById('input-frame-duration').value) || 3;

    var scenes = project.scenes.map(function (s) {
        if (s.id === tempState.editingFrameSceneId) {
            return Object.assign({}, s, {
                frames: s.frames.map(function (f) {
                    if (f.id === tempState.editingFrameId) {
                        return Object.assign({}, f, { 
                            label: label, 
                            notes: notes,
                            script: script,
                            duration: duration
                        });
                    }
                    return f;
                })
            });
        }
        return s;
    });
    hideModal('modal-frame-desc');
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes).then(function () {
        toast('Frame actualizado');
    });
}

// ====== ACTIONS: IMAGE UPLOAD ======
function onFrameImageClick(sceneId, frameId) {
    var project = getProject();
    if (!project) return;
    var scene = project.scenes.find(function (s) { return s.id === sceneId; });
    if (!scene) return;
    var frame = scene.frames.find(function (f) { return f.id === frameId; });
    if (!frame) return;

    if (frame.image) {
        openLightbox(sceneId, frameId);
    } else {
        triggerUpload(sceneId, frameId);
    }
}

function triggerUpload(sceneId, frameId) {
    tempState.uploadTargetSceneId = sceneId;
    tempState.uploadTargetFrameId = frameId;
    var input = document.getElementById('file-input-frame');
    input.value = '';
    input.click();
}

function captureFrame(sceneId, frameId) {
    triggerUpload(sceneId, frameId);
}

function handleFrameUpload(e) {
    var file = e.target.files[0];
    if (!file) return;

    var courseId = appState.currentCourseId;
    var projectId = appState.currentProjectId;
    var sceneId = tempState.uploadTargetSceneId;
    var frameId = tempState.uploadTargetFrameId;

    toast('Subiendo imagen...');

    uploadFrameImage(courseId, projectId, frameId, file).then(function (result) {
        var project = getProject();
        if (!project) return;
        var scenes = project.scenes.map(function (s) {
            if (s.id === sceneId) {
                return Object.assign({}, s, {
                    frames: s.frames.map(function (f) {
                        if (f.id === frameId) {
                            return Object.assign({}, f, { image: result.url, imageStoragePath: result.storagePath });
                        }
                        return f;
                    })
                });
            }
            return s;
        });
        return updateScenesInDb(courseId, projectId, scenes);
    }).then(function () {
        toast('Imagen cargada');
    }).catch(function (error) {
        console.error('Error subiendo imagen:', error);
        alert('Error al procesar/subir imagen: ' + error.message);
        toast('Error al subir imagen');
    });
}

function handleBulkUpload(e) {
    var files = Array.from(e.target.files);
    if (files.length === 0) return;

    var project = getProject();
    if (!project) return;

    var courseId = appState.currentCourseId;
    var projectId = appState.currentProjectId;

    // If no scenes, create one first
    var scenes = project.scenes.slice();
    if (scenes.length === 0) {
        scenes.push({ id: genId(), name: 'Escena 1', description: '', expanded: true, frames: [] });
    }

    // Target: last expanded scene or first scene
    var targetSceneIdx = scenes.findIndex(function (s) { return s.expanded; });
    if (targetSceneIdx === -1) targetSceneIdx = 0;

    toast('Subiendo ' + files.length + ' imagen(es)...');

    var uploadPromises = files.map(function (file) {
        var frameId = genId();
        return uploadFrameImage(courseId, projectId, frameId, file).then(function (result) {
            return {
                id: frameId,
                label: file.name.replace(/\.[^.]+$/, ''),
                notes: '',
                image: result.url,
                imageStoragePath: result.storagePath,
                duration: 3,
                script: '',
                transition: 'fade'
            };
        });
    });

    Promise.all(uploadPromises).then(function (newFrames) {
        // Re-read project in case it changed
        var currentProject = getProject();
        if (!currentProject) return;
        var currentScenes = currentProject.scenes.slice();
        if (currentScenes.length === 0) {
            currentScenes.push({ id: genId(), name: 'Escena 1', description: '', expanded: true, frames: [] });
        }
        var tIdx = currentScenes.findIndex(function (s) { return s.expanded; });
        if (tIdx === -1) tIdx = 0;

        var targetScene = Object.assign({}, currentScenes[tIdx], {
            frames: currentScenes[tIdx].frames.concat(newFrames)
        });
        currentScenes[tIdx] = targetScene;

        return updateScenesInDb(courseId, projectId, currentScenes);
    }).then(function () {
        toast(files.length + ' imagen(es) cargada(s)');
    }).catch(function (error) {
        console.error('Error en subida masiva:', error);
        alert('Error al subir imágenes: ' + error.message);
        toast('Error al subir imágenes');
    });
}

// ====== ACTIONS: TRANSITIONS ======
function openTransitionModal(sceneId, frameId) {
    tempState.transitionFrameSceneId = sceneId;
    tempState.transitionFrameId = frameId;

    var project = getProject();
    if (!project) return;
    var scene = project.scenes.find(function (s) { return s.id === sceneId; });
    if (!scene) return;
    var frame = scene.frames.find(function (f) { return f.id === frameId; });
    if (!frame) return;

    document.querySelectorAll('.transition-opt').forEach(function (btn) {
        btn.classList.toggle('selected', btn.dataset.transition === (frame.transition || 'none'));
    });
    showModal('modal-transition');
}

function selectTransition(transition) {
    var project = getProject();
    if (!project) return;
    var scenes = project.scenes.map(function (s) {
        if (s.id === tempState.transitionFrameSceneId) {
            return Object.assign({}, s, {
                frames: s.frames.map(function (f) {
                    if (f.id === tempState.transitionFrameId) {
                        return Object.assign({}, f, { transition: transition });
                    }
                    return f;
                })
            });
        }
        return s;
    });
    hideModal('modal-transition');
    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes).then(function () {
        toast('Transición: ' + getTransitionLabel(transition));
    });
}

// ====== DRAG & DROP ======
function onDragStart(e, sceneId, frameId) {
    dragState.sceneId = sceneId;
    dragState.frameId = frameId;
    e.dataTransfer.effectAllowed = 'move';
    e.target.classList.add('dragging');
}

function onDragOver(e) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }

function onDragEnter(e) {
    e.preventDefault();
    var card = e.target.closest('.frame-card');
    if (card) card.classList.add('drag-over');
}

function onDragLeave(e) {
    var card = e.target.closest('.frame-card');
    if (card) card.classList.remove('drag-over');
}

function onDrop(e, targetSceneId, targetFrameId) {
    e.preventDefault();
    document.querySelectorAll('.frame-card').forEach(function (c) { c.classList.remove('dragging', 'drag-over'); });

    if (dragState.sceneId === targetSceneId && dragState.frameId === targetFrameId) return;

    var project = getProject();
    if (!project) return;

    // Deep clone scenes
    var scenes = JSON.parse(JSON.stringify(project.scenes));

    var srcScene = scenes.find(function (s) { return s.id === dragState.sceneId; });
    var dstScene = scenes.find(function (s) { return s.id === targetSceneId; });
    if (!srcScene || !dstScene) return;

    var srcIdx = srcScene.frames.findIndex(function (f) { return f.id === dragState.frameId; });
    if (srcIdx === -1) return;

    var movedFrame = srcScene.frames.splice(srcIdx, 1)[0];

    var dstIdx = dstScene.frames.findIndex(function (f) { return f.id === targetFrameId; });
    if (dstIdx === -1) {
        dstScene.frames.push(movedFrame);
    } else {
        dstScene.frames.splice(dstIdx, 0, movedFrame);
    }

    updateScenesInDb(appState.currentCourseId, appState.currentProjectId, scenes).then(function () {
        toast('Frame reordenado');
    });
}

// ====== LIGHTBOX ======
var lightboxFrames = [];
var lightboxIdx = 0;

function openLightbox(sceneId, frameId) {
    var project = getProject();
    if (!project) return;

    lightboxFrames = [];
    var startIdx = 0;
    project.scenes.forEach(function (scene) {
        scene.frames.forEach(function (frame) {
            if (frame.image) {
                if (frame.id === frameId && scene.id === sceneId) startIdx = lightboxFrames.length;
                lightboxFrames.push(Object.assign({}, frame, { sceneId: scene.id, sceneName: scene.name }));
            }
        });
    });

    if (lightboxFrames.length === 0) return;
    lightboxIdx = startIdx;
    showLightboxImage();
    document.getElementById('lightbox').classList.add('active');
}

function showLightboxImage() {
    var f = lightboxFrames[lightboxIdx];
    document.getElementById('lightbox-img').src = f.image;
    document.getElementById('lightbox-caption').innerHTML =
        '<strong>' + f.sceneName + '</strong> - ' + (f.label || 'Frame ' + (lightboxIdx + 1)) + 
        ' (' + (lightboxIdx + 1) + '/' + lightboxFrames.length + ')' +
        (f.script ? '<div class="lightbox-script">' + escapeHtml(f.script) + '</div>' : '');
}

function closeLightbox() {
    document.getElementById('lightbox').classList.remove('active');
}

// ====== SLIDESHOW ======
function startSlideshow() {
    var project = getProject();
    if (!project) return;

    slideshowState.frames = [];
    project.scenes.forEach(function (scene) {
        scene.frames.forEach(function (frame) {
            if (frame.image) {
                slideshowState.frames.push(Object.assign({}, frame, { sceneName: scene.name }));
            }
        });
    });

    if (slideshowState.frames.length === 0) {
        toast('No hay imágenes para la presentación');
        return;
    }

    slideshowState.currentIndex = 0;
    slideshowState.playing = true;
    document.getElementById('slideshow-overlay').classList.add('active');
    showSlide();
    
    // Iniciar con la duración del primer frame
    var firstFrame = slideshowState.frames[0];
    var duration = (firstFrame.duration || 3) * 1000;
    slideshowState.interval = setTimeout(nextSlide, duration);
    
    document.getElementById('slideshow-play-btn').innerHTML = '<i class="fas fa-pause"></i>';
}

function showSlide() {
    var f = slideshowState.frames[slideshowState.currentIndex];
    var img = document.getElementById('slideshow-img');

    img.className = 'slideshow-img';

    var tr = f.transition || 'none';
    setTimeout(function () {
        img.src = f.image;
        if (tr === 'fade') img.classList.add('slide-fade-in');
        else if (tr === 'slide-left') img.classList.add('slide-left-in');
        else if (tr === 'slide-right') img.classList.add('slide-right-in');
        else if (tr === 'zoom-in') img.classList.add('slide-zoom-in');
        else if (tr === 'zoom-out') img.classList.add('slide-zoom-out');
        else if (tr === 'flip') img.classList.add('slide-flip-in');
        else if (tr === 'dissolve') img.classList.add('slide-dissolve-in');
        else img.classList.add('slide-fade-in');
    }, 50);

    document.getElementById('slideshow-counter').textContent =
        (slideshowState.currentIndex + 1) + ' / ' + slideshowState.frames.length;
    document.getElementById('slideshow-transition-label').innerHTML =
        (tr !== 'none' ? '<span>' + getTransitionLabel(tr) + '</span>' : '') +
        (f.script ? '<div class="slideshow-script">' + escapeHtml(f.script) + '</div>' : '');
}

function nextSlide() {
    // Si ya hay un timeout pendiente (cambio manual), lo limpiamos
    if (slideshowState.playing) {
        clearTimeout(slideshowState.interval);
    }
    
    slideshowState.currentIndex = (slideshowState.currentIndex + 1) % slideshowState.frames.length;
    showSlide();
    
    if (slideshowState.playing) {
        var f = slideshowState.frames[slideshowState.currentIndex];
        var duration = (f.duration || 3) * 1000;
        slideshowState.interval = setTimeout(nextSlide, duration);
    }
}

function prevSlide() {
    if (slideshowState.playing) {
        clearTimeout(slideshowState.interval);
    }
    
    slideshowState.currentIndex = (slideshowState.currentIndex - 1 + slideshowState.frames.length) % slideshowState.frames.length;
    showSlide();

    if (slideshowState.playing) {
        var f = slideshowState.frames[slideshowState.currentIndex];
        var duration = (f.duration || 3) * 1000;
        slideshowState.interval = setTimeout(nextSlide, duration);
    }
}

function togglePlaySlideshow() {
    if (slideshowState.playing) {
        clearTimeout(slideshowState.interval);
        slideshowState.playing = false;
        document.getElementById('slideshow-play-btn').innerHTML = '<i class="fas fa-play"></i>';
    } else {
        slideshowState.playing = true;
        var f = slideshowState.frames[slideshowState.currentIndex];
        var duration = (f.duration || 3) * 1000;
        slideshowState.interval = setTimeout(nextSlide, duration);
        document.getElementById('slideshow-play-btn').innerHTML = '<i class="fas fa-pause"></i>';
    }
}

function closeSlideshow() {
    clearTimeout(slideshowState.interval);
    slideshowState.playing = false;
    document.getElementById('slideshow-overlay').classList.remove('active');
}

// ====== TABS ======
function switchTab(tabName) {
    document.getElementById('tab-descripcion').classList.toggle('active', tabName === 'descripcion');
    document.getElementById('tab-guion').classList.toggle('active', tabName === 'guion');
    document.getElementById('tab-content-descripcion').style.display = tabName === 'descripcion' ? 'block' : 'none';
    document.getElementById('tab-content-guion').style.display = tabName === 'guion' ? 'block' : 'none';
}

// ====== AUTO-SAVE TEXT FIELDS (Firestore) ======
function autoSaveDescription() {
    var project = getProject();
    if (!project) return;
    var value = document.getElementById('descripcion-text').value;
    updateProjectInDb(appState.currentCourseId, appState.currentProjectId, { description: value });
}

function autoSaveGuion() {
    var project = getProject();
    if (!project) return;
    var value = document.getElementById('guion-text').value;
    updateProjectInDb(appState.currentCourseId, appState.currentProjectId, { guion: value });
}

function autoSaveStatus() {
    var project = getProject();
    if (!project) return;
    var value = document.getElementById('video-status-select').value;
    updateProjectInDb(appState.currentCourseId, appState.currentProjectId, { status: value });
}

// ====== MODAL HELPERS ======
function showModal(id) { document.getElementById(id).classList.add('active'); }

function hideModal(id) {
    document.getElementById(id).classList.remove('active');
    document.getElementById(id).querySelectorAll('input, textarea').forEach(function (i) {
        if (i.type === 'text' || i.tagName === 'TEXTAREA') i.value = '';
    });
}

// ====== SEARCH ======
function handleSearch(query) {
    if (!query.trim()) {
        if (appState.currentView === 'dashboard') renderDashboard();
        return;
    }
    var q = query.toLowerCase();
    var results = [];
    appState.courses.forEach(function (c) {
        c.projects.forEach(function (p) {
            if (p.title.toLowerCase().indexOf(q) !== -1 || c.name.toLowerCase().indexOf(q) !== -1) {
                results.push(Object.assign({}, p, { courseName: c.name, courseId: c.id }));
            }
        });
    });

    var container = document.getElementById('recientes-grid');
    if (results.length === 0) {
        container.innerHTML = '<p style="color:#999;font-size:13px;">No se encontraron resultados.</p>';
    } else {
        container.innerHTML = results.map(function (p) {
            var firstImage = getFirstImage(p);
            return '<div class="project-card" onclick="openProject(\'' + p.courseId + '\', \'' + p.id + '\')">' +
                '<div class="project-card-thumb">' +
                (firstImage ? '<img src="' + firstImage + '" alt="">' : '<i class="fas fa-image"></i>') +
                '</div>' +
                '<div class="project-card-body">' +
                '<div class="project-card-title">' + escapeHtml(p.title) + '</div>' +
                '<div class="project-card-info">' +
                '<span class="project-card-course">Curso: ' + escapeHtml(p.courseName) + '</span>' +
                '<span class="badge badge-' + p.status + '">' + getStatusLabel(p.status) + '</span>' +
                '</div>' +
                '</div>' +
                '</div>';
        }).join('');
    }
}

// ====== INIT ======
document.addEventListener('DOMContentLoaded', function () {
    // Initialize Firebase Auth
    initAuth();

    // Google login button
    document.getElementById('btn-google-login').addEventListener('click', loginWithGoogle);

    // Logout button
    document.getElementById('btn-logout').addEventListener('click', logout);

    // Admin panel button
    document.getElementById('btn-admin-panel').addEventListener('click', openAdminPanel);

    // INICIO
    document.getElementById('btn-inicio').addEventListener('click', function () { navigateTo('dashboard'); });

    // Tabs
    document.getElementById('tab-descripcion').addEventListener('click', function () { switchTab('descripcion'); });
    document.getElementById('tab-guion').addEventListener('click', function () { switchTab('guion'); });

    // Add scene
    document.getElementById('btn-agregar-escena').addEventListener('click', addScene);

    // Course modal
    document.getElementById('btn-confirm-course').addEventListener('click', addCourse);
    document.getElementById('input-course-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') addCourse(); });

    // Project modal
    document.getElementById('btn-confirm-project').addEventListener('click', addProject);
    document.getElementById('input-project-title').addEventListener('keydown', function (e) { if (e.key === 'Enter') addProject(); });

    // Scene edit modal
    document.getElementById('btn-confirm-scene-edit').addEventListener('click', confirmEditScene);

    // Frame description modal
    document.getElementById('btn-confirm-frame-desc').addEventListener('click', confirmEditFrame);

    // Transition options
    document.querySelectorAll('.transition-opt').forEach(function (btn) {
        btn.addEventListener('click', function () { selectTransition(btn.dataset.transition); });
    });

    // File inputs
    document.getElementById('file-input-frame').addEventListener('change', handleFrameUpload);
    document.getElementById('file-input-bulk').addEventListener('change', handleBulkUpload);

    // Bulk upload button
    document.getElementById('btn-bulk-upload').addEventListener('click', function () {
        document.getElementById('file-input-bulk').value = '';
        document.getElementById('file-input-bulk').click();
    });

    // Slideshow
    document.getElementById('btn-slideshow').addEventListener('click', startSlideshow);
    document.getElementById('slideshow-close-btn').addEventListener('click', closeSlideshow);
    document.getElementById('slideshow-play-btn').addEventListener('click', togglePlaySlideshow);
    document.getElementById('slideshow-next-btn').addEventListener('click', function () { nextSlide(); });
    document.getElementById('slideshow-prev-btn').addEventListener('click', function () { prevSlide(); });

    // Lightbox
    document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
    document.getElementById('lightbox-prev').addEventListener('click', function () {
        lightboxIdx = (lightboxIdx - 1 + lightboxFrames.length) % lightboxFrames.length;
        showLightboxImage();
    });
    document.getElementById('lightbox-next').addEventListener('click', function () {
        lightboxIdx = (lightboxIdx + 1) % lightboxFrames.length;
        showLightboxImage();
    });

    // Close modals
    document.querySelectorAll('.modal-close, .btn-cancel').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var id = this.getAttribute('data-modal');
            if (id) hideModal(id);
        });
    });
    document.querySelectorAll('.modal-overlay').forEach(function (overlay) {
        overlay.addEventListener('click', function (e) {
            if (e.target === this) this.classList.remove('active');
        });
    });

    // Auto-save textareas with debounce
    var descTimer, guionTimer;
    document.getElementById('descripcion-text').addEventListener('input', function () {
        clearTimeout(descTimer);
        descTimer = setTimeout(autoSaveDescription, 800);
    });
    document.getElementById('guion-text').addEventListener('input', function () {
        clearTimeout(guionTimer);
        guionTimer = setTimeout(autoSaveGuion, 800);
    });

    // Status change
    document.getElementById('video-status-select').addEventListener('change', autoSaveStatus);

    // Search
    var searchTimer;
    document.getElementById('search-input').addEventListener('input', function (e) {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
            if (appState.currentView === 'dashboard') handleSearch(e.target.value);
        }, 300);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            closeLightbox();
            closeSlideshow();
            document.querySelectorAll('.modal-overlay.active').forEach(function (m) { m.classList.remove('active'); });
        }
        if (document.getElementById('slideshow-overlay').classList.contains('active')) {
            if (e.key === 'ArrowRight') nextSlide();
            if (e.key === 'ArrowLeft') prevSlide();
            if (e.key === ' ') { e.preventDefault(); togglePlaySlideshow(); }
        }
        if (document.getElementById('lightbox').classList.contains('active')) {
            if (e.key === 'ArrowRight') { lightboxIdx = (lightboxIdx + 1) % lightboxFrames.length; showLightboxImage(); }
            if (e.key === 'ArrowLeft') { lightboxIdx = (lightboxIdx - 1 + lightboxFrames.length) % lightboxFrames.length; showLightboxImage(); }
        }
    });
});
