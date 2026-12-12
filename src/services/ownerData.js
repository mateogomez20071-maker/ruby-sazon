/*
 * CRUD genérico para colecciones privadas del emprendimiento
 * (eventos e inventario). Cada documento lleva ownerId y las reglas
 * de Firestore solo dejan leer y escribir a su dueño.
 */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where
} from "firebase/firestore";

import { db } from "./firebase";

/*
 * Traduce los errores de Firebase a un mensaje entendible.
 * permission-denied casi siempre significa que las reglas nuevas
 * de firestore.rules aún no se publicaron en Firebase.
 */
export function saveErrorMessage(error, action = "guardar") {
  if (error?.code === "permission-denied") {
    return `Firebase no dejó ${action}: falta publicar las reglas de Firestore (firestore.rules) o la sesión no es la del dueño.`;
  }
  if (error?.code === "unavailable") {
    return `No hay conexión con Firebase. Revisa tu internet e inténtalo de nuevo.`;
  }
  return `No se pudo ${action}. Inténtalo de nuevo.`;
}

export const EVENTS = "events";
export const INVENTORY = "inventory";

/* Quita campos que no se guardan (el id es el del documento). */
function clean(data) {
  const { id, ownerId, createdAt, updatedAt, ...rest } = data || {};
  return rest;
}

export async function listOwned(collectionName, ownerId) {
  if (!ownerId) throw new Error("No se recibió el ownerId.");
  const q = query(collection(db, collectionName), where("ownerId", "==", ownerId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createOwned(collectionName, ownerId, data) {
  if (!ownerId) throw new Error("No se recibió el ownerId.");
  const payload = {
    ...clean(data),
    ownerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  const ref = await addDoc(collection(db, collectionName), payload);
  return { id: ref.id, ...clean(data), ownerId, createdAt: new Date() };
}

export async function updateOwned(collectionName, id, changes) {
  if (!id) throw new Error("No se recibió el id.");
  await updateDoc(doc(db, collectionName, id), {
    ...clean(changes),
    updatedAt: serverTimestamp()
  });
}

export async function deleteOwned(collectionName, id) {
  if (!id) throw new Error("No se recibió el id.");
  await deleteDoc(doc(db, collectionName, id));
}
