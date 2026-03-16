# Scenias - Sistema de Planificación Creativa

Sistema web colaborativo para la planificación y organización de contenido visual educativo. Permite que múltiples personas trabajen en tiempo real sobre cursos, proyectos y storyboards con escenas y frames.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=flat&logo=firebase&logoColor=black)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=flat&logo=cloudinary&logoColor=white)

🌐 **App en producción:** [https://proyecto-scenias.web.app](https://proyecto-scenias.web.app)

---

## Descripción

**Scenias** es una aplicación web colaborativa diseñada para equipos de creadores de contenido educativo. Ofrece un flujo de trabajo completo desde la organización de cursos hasta la planificación visual frame por frame, con sincronización en tiempo real entre todos los usuarios autenticados.

---

## Características

### Colaboración en Tiempo Real
- Autenticación con **Google Sign-In**
- Datos sincronizados en tiempo real con **Firebase Firestore**
- Lo que un usuario sube o edita, todos lo ven inmediatamente
- Imágenes almacenadas en **Cloudinary** (gratuito, sin límite de usuarios)

### Gestión de Cursos
- Crear, visualizar y eliminar cursos
- Vista de dashboard con imágenes recientes y estadísticas
- Tarjetas visuales con estilos diferenciados
- Búsqueda de proyectos en tiempo real

### Gestión de Proyectos
- Crear proyectos dentro de cada curso
- Estados de seguimiento: **Pendiente**, **En Progreso**, **Grabado**
- Editor de **Descripción** y **Guión** con auto-guardado automático
- Tiempo estimado por proyecto y total por curso

### Storyboard Interactivo
- Múltiples **escenas** por proyecto
- **Frames** con subida de imágenes (individual o en lote)
- Descripción y notas por frame
- **Transiciones** configurables entre frames:
  - Ninguna, Fundido, Deslizar Izq., Deslizar Der., Zoom In, Zoom Out, Voltear, Disolver
- **Drag & Drop** para reordenar frames dentro y entre escenas
- **Lightbox** para vista previa de imágenes con navegación
- **Modo Presentación** con animaciones y reproducción automática

---

## Tecnologías

| Tecnología | Uso |
|---|---|
| **HTML5** | Estructura y semántica |
| **CSS3** | Estilos, animaciones, variables CSS, responsive design |
| **JavaScript (Vanilla)** | Lógica de la aplicación |
| **Firebase Auth** | Autenticación con Google |
| **Firebase Firestore** | Base de datos en tiempo real (cursos, proyectos, escenas, frames) |
| **Firebase Hosting** | Despliegue y hosting gratuito |
| **Cloudinary** | Almacenamiento gratuito de imágenes |
| **Google Fonts (Poppins)** | Tipografía |
| **Font Awesome 6.5** | Iconografía |

---

## Estructura del Proyecto

```
proyecto Scenias/
├── index.html          # Estructura HTML (vistas, modales, login, SDK Firebase)
├── app.js              # Lógica de la aplicación con Firebase y Cloudinary
├── firebase-config.js  # Configuración e inicialización de Firebase
├── firebase.json       # Configuración de Firebase Hosting
├── .firebaserc         # Proyecto Firebase vinculado
├── styles.css          # Estilos completos
└── README.md           # Documentación
```

---

## Configuración del Proyecto

### 1. Firebase Console

#### a) Crear proyecto en Firebase

1. Ve a [Firebase Console](https://console.firebase.google.com/)
2. Clic en **Agregar proyecto** → nombra tu proyecto → **Crear proyecto**

#### b) Habilitar Authentication (Google)

1. Ve a **Authentication** > **Sign-in method**
2. Habilita el proveedor **Google** y guarda

#### c) Crear base de datos Firestore

1. Ve a **Firestore Database** > **Crear base de datos**
2. Selecciona **Edición Standard** → **Siguiente**
3. Elige la región (ej: `nam5` o `southamerica-east1`)
4. Selecciona **Modo de producción** → **Crear**
5. Ve a la pestaña **Reglas** y pega lo siguiente, luego **Publicar**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /courses/{courseId} {
      allow read, write: if request.auth != null;
      match /projects/{projectId} {
        allow read, write: if request.auth != null;
      }
    }
  }
}
```

#### d) Copiar configuración al proyecto

1. Ve a **Configuración del proyecto** (⚙️) > **Tus apps** > icono web (`</>`)
2. Registra la app con un nombre
3. Copia el objeto `firebaseConfig` y pégalo en `firebase-config.js`

#### e) Agregar dominios autorizados

1. Ve a **Authentication** > **Configuración** > **Dominios autorizados**
2. Agrega el dominio de tu hosting (ej: `mi-proyecto.web.app`)

---

### 2. Cloudinary (Almacenamiento de imágenes)

1. Crea una cuenta gratuita en [cloudinary.com](https://cloudinary.com)
2. Copia tu **Cloud Name** del Dashboard
3. Ve a **Configuración (⚙️)** > **Subida** > **Preajustes de subida**
4. Crea un nuevo preset:
   - **Nombre:** `scenias_uploads`
   - **Modo de firma:** `Sin signar` (Unsigned)
   - Guarda
5. En `app.js`, actualiza estas dos líneas con tus datos:

```javascript
var CLOUDINARY_CLOUD_NAME = 'tu-cloud-name';
var CLOUDINARY_UPLOAD_PRESET = 'scenias_uploads';
```

---

## Instalación y Uso Local

> **Nota:** Firebase Auth requiere un servidor HTTP. No funciona abriendo `index.html` directamente como archivo.

```bash
# Con Python (recomendado)
cd "proyecto Scenias"
python -m http.server 8000

# Con Node.js
npx serve .
```

Accede a `http://localhost:8000`

---

## Despliegue en Firebase Hosting (Gratuito)

```bash
# 1. Instalar Firebase CLI (solo la primera vez)
npm install -g firebase-tools

# 2. Iniciar sesión
firebase login

# 3. Desplegar
firebase deploy --only hosting
```

Tu app estará en `https://tu-proyecto.web.app`

---

## Estructura de Datos en Firestore

```
courses/{courseId}
├── name, style, createdBy, createdAt
└── projects/{projectId}
      ├── title, status, time, lastEdit
      ├── description, guion
      ├── createdBy, updatedBy, createdAt
      └── scenes: [
            {
              id, name, description, expanded,
              frames: [
                {
                  id, label, notes,
                  image (URL de Cloudinary),
                  imageStoragePath (public_id de Cloudinary),
                  transition
                }
              ]
            }
          ]
```

---

## Atajos de Teclado

| Tecla | Acción |
|---|---|
| `Esc` | Cerrar modales, lightbox o presentación |
| `←` `→` | Navegar entre imágenes (lightbox/presentación) |
| `Espacio` | Pausar/reanudar presentación |

---

## Variables de Configuración

Todas las credenciales están en estos dos archivos:

**`firebase-config.js`** — Credenciales de Firebase:
```javascript
const firebaseConfig = {
    apiKey: "...",
    authDomain: "...",
    projectId: "...",
    messagingSenderId: "...",
    appId: "..."
};
```

**`app.js`** (líneas 260-261) — Credenciales de Cloudinary:
```javascript
var CLOUDINARY_CLOUD_NAME = 'tu-cloud-name';
var CLOUDINARY_UPLOAD_PRESET = 'scenias_uploads';
```

---

## Contribuir

1. Haz fork del repositorio
2. Crea una rama para tu feature (`git checkout -b feature/nueva-funcionalidad`)
3. Haz commit de tus cambios (`git commit -m "Agrega nueva funcionalidad"`)
4. Haz push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Abre un Pull Request

---

## Licencia

Este proyecto está bajo la Licencia MIT.

---

Desarrollado con fines educativos | **Scenias** - Sistema de Planificación Creativa Colaborativa
