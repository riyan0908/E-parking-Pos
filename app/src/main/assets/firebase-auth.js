import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyANLaEyps9YAAIy5XpUelkTGvoWs7obH4Q",
  authDomain: "e-parkir-pos.firebaseapp.com",
  projectId: "e-parkir-pos",
  storageBucket: "e-parkir-pos.firebasestorage.app",
  messagingSenderId: "149629317600",
  appId: "1:149629317600:web:98c16c9bc64e08396fbb85"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let unsubscribeMembers = null;

export async function registerMember({ email, password, name, plateNumber = "", phone = "" }) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const user = cred.user;

  const profile = {
    uid: user.uid,
    email: email.trim().toLowerCase(),
    name: name.trim(),
    plateNumber: plateNumber.trim().toUpperCase(),
    phone: phone.trim(),
    role: "member",
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(doc(db, "users", user.uid), profile);
  return profile;
}

export async function loginUser(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const snap = await getDoc(doc(db, "users", cred.user.uid));
  if (!snap.exists()) {
    return {
      uid: cred.user.uid,
      email: cred.user.email,
      name: cred.user.email,
      role: "member",
      status: "pending"
    };
  }
  return { uid: cred.user.uid, ...snap.data() };
}

export async function logoutUser() {
  if (unsubscribeMembers) {
    unsubscribeMembers();
    unsubscribeMembers = null;
  }
  await signOut(auth);
}

export function watchAuthState(callback) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      if (unsubscribeMembers) {
        unsubscribeMembers();
        unsubscribeMembers = null;
      }
      callback(null);
      return;
    }

    const snap = await getDoc(doc(db, "users", user.uid));
    const profile = snap.exists()
      ? { uid: user.uid, ...snap.data() }
      : {
          uid: user.uid,
          email: user.email,
          name: user.email,
          role: "member",
          status: "pending"
        };

    callback(profile);
  });
}

export function watchAllMembersForAdmin(onUpdate, onNewPendingAlert) {
  if (unsubscribeMembers) {
    unsubscribeMembers();
  }

  const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
  let isFirstSnapshot = true;

  unsubscribeMembers = onSnapshot(q, (snapshot) => {
    const members = [];
    snapshot.forEach((d) => {
      members.push({ id: d.id, ...d.data() });
    });

    if (!isFirstSnapshot && typeof onNewPendingAlert === "function") {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added") {
          const data = change.doc.data();
          if (data.role !== "admin" && data.status === "pending") {
            onNewPendingAlert(data);
          }
        }
      });
    }

    isFirstSnapshot = false;
    onUpdate(members);
  });

  return unsubscribeMembers;
}

export async function setMemberStatus(uid, status) {
  await updateDoc(doc(db, "users", uid), {
    status,
    updatedAt: serverTimestamp()
  });
}

export { auth, db };
