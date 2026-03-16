/* ============================================
   SCENIAS - Configuración de Firebase
   ============================================ */

// ⚠️ IMPORTANTE: Reemplaza estos valores con los de tu proyecto Firebase
// Ve a Firebase Console > Configuración del proyecto > Apps web > Config
const firebaseConfig = {
    apiKey: "AIzaSyDCU-1MrEyTcJf6T1jn4XERTR_2K4TP76o",
    authDomain: "proyecto-scenias.firebaseapp.com",
    projectId: "proyecto-scenias",
    storageBucket: "proyecto-scenias.firebasestorage.app",
    messagingSenderId: "854684136986",
    appId: "1:854684136986:web:02bb41971a124aff6c43a3",
    measurementId: "G-PJCREQL9QZ"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);

// Referencias globales
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// Proveedor de Google
const googleProvider = new firebase.auth.GoogleAuthProvider();
