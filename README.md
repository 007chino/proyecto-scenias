# Scenias - Sistema de Planificación Creativa

Sistema web colaborativo para la planificación y organización de contenido visual educativo. Permite que múltiples personas trabajen en tiempo real sobre cursos, proyectos y storyboards con escenas y frames.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=flat&logo=firebase&logoColor=black)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=flat&logo=cloudinary&logoColor=white)

🌐 **App en producción:** [https://proyecto-scenias.web.app](https://proyecto-scenias.web.app)

---

## 🔥 Novedades (Versión 2.0)

*   **⏱️ Tiempos Individuales:** Cada frame puede tener su propia duración en segundos.
*   **🎙️ Guiones por Frame:** Campo dedicado para el guion de voz en cada imagen del storyboard.
*   **🧮 Cálculo Automático:** El tiempo total del proyecto se sincroniza automáticamente sumando todos los frames.
*   **🛡️ Control de Acceso (RBAC):** Sistema de roles (Admin, Editor, Visualizador) con panel de gestión de usuarios.
*   **✨ Estética Premium:** Interfaz modernizada con Glassmorphism y cabecera de usuario mejorada.
*   **🔍 Búsqueda Visual:** El buscador ahora muestra las portadas reales de los proyectos.

---

## Características Principales

### 🔒 Seguridad y Colaboración
- Autenticación con **Google Sign-In**.
- **RBAC (Role Based Access Control):** Solo usuarios autorizados pueden editar o crear contenido.
- Los administradores pueden aprobar nuevos usuarios y asignarles roles desde el **Panel de Admin**.
- Datos sincronizados en tiempo real con **Firebase Firestore**.
- Imágenes almacenadas en **Cloudinary**.

### 📚 Gestión de Contenido
- **Dashboard:** Visualización de cursos, proyectos recientes y estadísticas globales.
- **Cursos:** Organización por áreas temáticas con cálculo automático de tiempo total.
- **Proyectos:** Diferenciación por estados (**Pendiente**, **Progreso**, **Grabado**).
- **Editor:** Campos de Descripción y Guion general con **auto-guardado debounced**.

### 🎬 Storyboard Avanzado
- **Escenas Colapsables:** Organización jerárquica de la narrativa.
- **Frames:** Control total sobre etiqueta, notas, guion y duración.
- **Modo Presentación:** Slideshow que respeta los tiempos de cada frame con transiciones configurables.
- **Drag & Drop:** Reordenamiento fluido de escenas y frames.

---

## Tecnologías

| Tecnología | Uso |
|---|---|
| **HTML5 / CSS3** | Estructura y diseño premium (Custom Properties, Flex/Grid) |
| **JavaScript (Vanilla)** | Lógica de la aplicación y SPA |
| **Firebase Auth** | Manejo de sesiones |
| **Firebase Firestore** | Base de Datos en tiempo real NoSQL |
| **Firebase Hosting** | Despliegue global |
| **Cloudinary** | CDN y almacenamiento optimizado de imágenes |

---

## Configuración Técnica

### 1. Variables Globales en `app.js`
Es necesario configurar el correo del Administrador Principal:
```javascript
const ADMIN_EMAIL = '141002@unsaac.edu.pe'; // Administrador inicial
```

### 2. Reglas de Firestore Sugeridas
Para que el sistema de roles funcione correctamente, utiliza estas reglas:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Regla para usuarios
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && (request.auth.uid == userId || get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
    }
    // Regla para cursos y proyectos
    match /courses/{courseId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'editor'];
      match /projects/{projectId} {
        allow read: if request.auth != null;
        allow write: if request.auth != null && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'editor'];
      }
    }
  }
}
```

---

## Instalación

1.  Clona el repositorio.
2.  Configura tus credenciales en `firebase-config.js`.
3.  Configura tu `CLOUDINARY_CLOUD_NAME` en `app.js`.
4.  Para ejecutar localmente: `npx firebase serve`.

---

Desarrollado para la planificación de contenido educativo visual. | **Scenias** v2.0
