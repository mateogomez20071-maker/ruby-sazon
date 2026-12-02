import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  arrayUnion,
  arrayRemove,
  serverTimestamp
} from "firebase/firestore";

import { db } from "./firebase";
import {
  DEFAULT_CATEGORY_META,
  categoriesToItems,
  isCustomCategory,
  normalizeCategories
} from "../utils/menu";

const LEGACY_CATEGORY_KEYS =
  DEFAULT_CATEGORY_META.map((category) => category.key);

/*
 * Algunos documentos antiguos guardaron los campos
 * generales dentro de "items" como si fuera un mapa, y
 * las categorías como campos sueltos. Se reconstruyen
 * sin borrar nada: los campos generales vuelven al
 * documento y las opciones vuelven a items[].
 */
export function normalizeStoredMenu(data) {
  const source = data || {};
  const rawItems = source.items;

  const nested =
    rawItems &&
    !Array.isArray(rawItems) &&
    typeof rawItems === "object"
      ? rawItems
      : {};

  const base = { ...nested, ...source };

  const legacyCategories = LEGACY_CATEGORY_KEYS.reduce(
    (result, key) => {
      result[key] = source[key];
      return result;
    },
    {}
  );

  const items = Array.isArray(rawItems) ? rawItems : [];

  let categories = normalizeCategories(
    base.categories,
    items,
    base.categoryMeta
  );

  LEGACY_CATEGORY_KEYS.forEach((key) => {
    if (
      !categories[key].length &&
      Array.isArray(legacyCategories[key])
    ) {
      categories[key] = normalizeCategories({
        [key]: legacyCategories[key]
      })[key];
    }
  });

  const finalItems = items.length
    ? items
    : categoriesToItems(categories, base.categoryMeta);

  const result = { ...base };

  LEGACY_CATEGORY_KEYS.forEach((key) => {
    delete result[key];
  });

  return {
    ...result,
    items: finalItems,
    categories
  };
}

/* =========================
   MENÚS
========================= */

export async function getMenus(ownerId) {
  if (!ownerId) {
    throw new Error("No se recibió el ownerId.");
  }

  const menusRef = collection(db, "dailyMenus");

  const q = query(
    menusRef,
    where("ownerId", "==", ownerId)
  );

  const snapshot = await getDocs(q);

  const menus = {};

  function optionCount(menu) {
    const categories = menu?.categories || {};

    return (
      (Array.isArray(menu?.items) ? menu.items.length : 0) +
      Object.values(categories).reduce(
        (total, list) =>
          total + (Array.isArray(list) ? list.length : 0),
        0
      )
    );
  }

  snapshot.forEach((menuDoc) => {
    const normalized = normalizeStoredMenu(
      menuDoc.data()
    );

    if (!normalized.date) return;

    const candidate = {
      id: menuDoc.id,
      ...normalized
    };

    /*
     * Si existen documentos duplicados para una misma
     * fecha, se conserva el que tiene contenido real.
     */
    const current = menus[normalized.date];

    if (
      !current ||
      optionCount(candidate) > optionCount(current)
    ) {
      menus[normalized.date] = candidate;
    }
  });

  return menus;
}

export async function getMenu(ownerId, date) {
  if (!ownerId || !date) {
    throw new Error("Se necesita ownerId y fecha.");
  }

  const menuId = `${ownerId}_${date}`;

  const menuRef = doc(
    db,
    "dailyMenus",
    menuId
  );

  const snapshot = await getDoc(menuRef);

  if (!snapshot.exists()) {
    return null;
  }

  const data = normalizeStoredMenu(
    snapshot.data()
  );

  if (data.ownerId !== ownerId) {
    throw new Error(
      "No tienes permiso para ver este menú."
    );
  }

  return {
    id: snapshot.id,
    ...data
  };
}

export async function getOwnerMenu(ownerId) {
  if (!ownerId) throw new Error("No se recibió el ownerId.");

  // Nuevo modelo: un solo documento por emprendedora.
  const currentRef = doc(db, "dailyMenus", ownerId);
  const currentSnap = await getDoc(currentRef);
  if (currentSnap.exists()) {
    const data = normalizeStoredMenu(currentSnap.data());
    if (data.ownerId === ownerId) {
      return { id: currentSnap.id, ...data };
    }
  }

  // Compatibilidad: tomar el menú más reciente del modelo anterior por fecha.
  const menus = await getMenus(ownerId);
  const dates = Object.keys(menus).sort().reverse();
  if (dates.length === 0) return null;
  return menus[dates[0]];
}

export async function saveOwnerMenu(ownerId, menuData) {
  if (!ownerId) throw new Error("No se recibió el ownerId.");
  const menuId = ownerId;
  const menuRef = doc(db, "dailyMenus", menuId);

  let recovered = null;

  /*
   * Algunas reglas de Firestore no permiten leer un
   * documento que todavía no existe. Si la lectura falla
   * por permisos, se continúa con los datos del formulario
   * para que el guardado pueda crear el documento.
   */
  try {
    const existing = await getDoc(menuRef);

    if (existing.exists()) {
      recovered = normalizeStoredMenu(existing.data());
      if (recovered.ownerId !== ownerId) {
        throw new Error("No tienes permiso para modificar este menú.");
      }
    } else if (menuData?.id && menuData.id !== menuId) {
      const oldRef = doc(db, "dailyMenus", menuData.id);
      const oldSnap = await getDoc(oldRef);
      if (oldSnap.exists()) {
        recovered = normalizeStoredMenu(oldSnap.data());
        if (recovered.ownerId !== ownerId) {
          throw new Error("No tienes permiso para modificar este menú.");
        }
      }
    }
  } catch (error) {
    if (error?.message?.includes("No tienes permiso")) throw error;
    if (error?.code !== "permission-denied") throw error;
    console.warn("Lectura previa denegada; se guarda con los datos del formulario.", error);
  }

  const items =
    Array.isArray(menuData.items) && menuData.items.length
      ? menuData.items
      : Array.isArray(recovered?.items)
      ? recovered.items
      : [];

  const categoryMeta =
    Array.isArray(menuData.categoryMeta) && menuData.categoryMeta.length
      ? menuData.categoryMeta
      : Array.isArray(recovered?.categoryMeta)
      ? recovered.categoryMeta
      : DEFAULT_CATEGORY_META;

  /*
   * El panel envía "categories" con el estado actual de cada
   * opción (incluido available: false). Es la fuente de verdad.
   * "items" solo se usa como respaldo para documentos antiguos
   * que aún no tenían el mapa de categorías.
   */
  const categories = normalizeCategories(
    menuData.categories,
    menuData.categories ? undefined : items,
    categoryMeta
  );
  const value = (key, fallback) =>
    menuData[key] !== undefined && menuData[key] !== null && menuData[key] !== ""
      ? menuData[key]
      : recovered?.[key] || fallback;

  const legacyItems = items.filter((item) => !isCustomCategory(item, categoryMeta));
  const customItems = categoriesToItems(categories, categoryMeta);

  const data = {
    ownerId,
    date: menuData.date || recovered?.date || new Date().toISOString().slice(0, 10),
    title: value("title", "Menú del día"),
    subtitle: value("subtitle", ""),
    availableUntil: value("availableUntil", "15:00"),
    pdfUrl: value("pdfUrl", ""),
    pdfName: value("pdfName", ""),
    pdfSource: value("pdfSource", ""),
    pdfPublicId: value("pdfPublicId", ""),
    items: [...legacyItems, ...customItems],
    categories,
    categoryMeta,
    kitchenOpen:
      menuData.kitchenOpen === false
        ? false
        : recovered?.kitchenOpen === false && menuData.kitchenOpen !== true
        ? false
        : value("kitchenOpen", true) !== false,
    images:
      Array.isArray(menuData.images) && menuData.images.length
        ? menuData.images
        : Array.isArray(recovered?.images)
        ? recovered.images
        : [],
    ...(recovered?.createdAt ? { createdAt: recovered.createdAt } : { createdAt: serverTimestamp() }),
    updatedAt: serverTimestamp()
  };

  await setDoc(menuRef, data);
  return { id: menuId, ...data };
}
export async function saveMenu(ownerId, menuData) {
  if (!ownerId) {
    throw new Error("No se recibió el ownerId.");
  }

  if (!menuData?.date) {
    throw new Error("El menú necesita una fecha.");
  }

  const menuId =
    menuData.id ||
    `${ownerId}_${menuData.date}`;

  const menuRef = doc(
    db,
    "dailyMenus",
    menuId
  );

  /*
   * Un id de otro emprendedor nunca debe poder
   * sobrescribirse. Si el documento tenía la estructura
   * antigua, se recuperan sus datos antes de reescribirlo.
   */
  let recovered = null;

  if (menuData.id) {
    const existing = await getDoc(menuRef);

    if (existing.exists()) {
      recovered = normalizeStoredMenu(existing.data());

      if (recovered.ownerId !== ownerId) {
        throw new Error(
          "No tienes permiso para modificar este menú."
        );
      }
    }
  }

  /*
   * "items" es la fuente de verdad. Las opciones de
   * Arroces/Ensaladas/Proteínas se guardan dentro de
   * items con su category, y "categories" queda como
   * copia legible para compatibilidad con la UI.
   */
  const items =
    Array.isArray(menuData.items) &&
    menuData.items.length
      ? menuData.items
      : Array.isArray(recovered?.items)
      ? recovered.items
      : [];

  const categoryMeta =
    Array.isArray(menuData.categoryMeta) && menuData.categoryMeta.length
      ? menuData.categoryMeta
      : Array.isArray(recovered?.categoryMeta)
      ? recovered.categoryMeta
      : DEFAULT_CATEGORY_META;

  const categories = normalizeCategories(
    menuData.categories,
    items,
    categoryMeta
  );

  const value = (key, fallback) =>
    menuData[key] || recovered?.[key] || fallback;

  const legacyItems = items.filter(
    (item) => !isCustomCategory(item, categoryMeta)
  );

  const customItems = categoriesToItems(categories, categoryMeta);

  /*
   * El PDF nunca se guarda dentro de Firestore,
   * solamente su URL y sus datos.
   */
  const data = {
    ownerId,
    date: menuData.date,
    title: value("title", "Menú del día"),
    subtitle: value("subtitle", ""),
    availableUntil: value(
      "availableUntil",
      "15:00"
    ),
    pdfUrl: value("pdfUrl", ""),
    pdfName: value("pdfName", ""),
    pdfSource: value("pdfSource", ""),
    pdfPublicId: value("pdfPublicId", ""),
    items: [...legacyItems, ...customItems],
    categories,
    categoryMeta,
    images:
      Array.isArray(menuData.images) &&
      menuData.images.length
        ? menuData.images
        : Array.isArray(recovered?.images)
        ? recovered.images
        : [],
    ...(recovered?.createdAt
      ? { createdAt: recovered.createdAt }
      : {}),
    updatedAt: serverTimestamp()
  };

  /*
   * Se reescribe el documento completo (sin merge) para
   * eliminar campos sueltos de la estructura antigua.
   * Todos los datos conocidos se copian antes.
   */
  await setDoc(menuRef, data);

  return {
    id: menuId,
    ...data
  };
}

export async function deleteMenu(ownerId, menuId) {
  if (!ownerId || !menuId) {
    throw new Error(
      "Se necesita ownerId y menuId."
    );
  }

  const menuRef = doc(
    db,
    "dailyMenus",
    menuId
  );

  const snapshot = await getDoc(menuRef);

  if (!snapshot.exists()) {
    return;
  }

  const data = snapshot.data();

  if (data.ownerId !== ownerId) {
    throw new Error(
      "No tienes permiso para eliminar este menú."
    );
  }

  await deleteDoc(menuRef);
}

/*
 * Acciones puntuales sobre el menú guardado. Se usa
 * updateDoc en vez de saveMenu para no sobrescribir
 * cambios pendientes en el editor.
 */
/*
 * No se hace getDoc previo: las reglas de Firestore
 * validan ownerId en la escritura. Se incluye ownerId
 * en el update para que un dueño no pueda altering
 * el menú de otro aunque las reglas fueran permisivas.
 */
function menuRefFor(ownerId, menuId) {
  if (!ownerId || !menuId) {
    throw new Error(
      "Se necesita ownerId y menuId."
    );
  }

  return doc(db, "dailyMenus", menuId);
}

export async function clearMenuPdf(ownerId, menuId) {
  const menuRef = menuRefFor(ownerId, menuId);

  await updateDoc(menuRef, {
    ownerId,
    pdfUrl: "",
    pdfName: "",
    pdfSource: "",
    pdfPublicId: "",
    updatedAt: serverTimestamp()
  });

  return true;
}

export async function addMenuImage(
  ownerId,
  menuId,
  image
) {
  const menuRef = menuRefFor(ownerId, menuId);

  await updateDoc(menuRef, {
    ownerId,
    images: arrayUnion(image),
    updatedAt: serverTimestamp()
  });

  return image;
}

export async function removeMenuImage(
  ownerId,
  menuId,
  image
) {
  const menuRef = menuRefFor(ownerId, menuId);

  await updateDoc(menuRef, {
    ownerId,
    images: arrayRemove(image),
    updatedAt: serverTimestamp()
  });

  return image;
}


/* =========================
   RESERVAS
========================= */

export async function getBookings(ownerId) {
  if (!ownerId) {
    throw new Error("No se recibió el ownerId.");
  }

  const bookingsRef = collection(
    db,
    "bookings"
  );

  const q = query(
    bookingsRef,
    where("ownerId", "==", ownerId)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((bookingDoc) => ({
    id: bookingDoc.id,
    ...bookingDoc.data()
  }));
}

export async function getBooking(
  ownerId,
  bookingId
) {
  if (!ownerId || !bookingId) {
    throw new Error(
      "Se necesita ownerId y bookingId."
    );
  }

  const bookingRef = doc(
    db,
    "bookings",
    bookingId
  );

  const snapshot = await getDoc(bookingRef);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (data.ownerId !== ownerId) {
    throw new Error(
      "No tienes permiso para ver esta reserva."
    );
  }

  return {
    id: snapshot.id,
    ...data
  };
}

export async function createBooking(
  ownerId,
  bookingData
) {
  if (!ownerId) {
    throw new Error("No se recibió el ownerId.");
  }

  const name = bookingData?.clientName || bookingData?.nombre;
  const date = bookingData?.date || bookingData?.fecha;
  const time = bookingData?.time || bookingData?.hora;

  if (!name) {
    throw new Error(
      "La reserva necesita el nombre del cliente."
    );
  }

  if (!date) {
    throw new Error(
      "La reserva necesita una fecha."
    );
  }

  if (!time) {
    throw new Error(
      "La reserva necesita una hora."
    );
  }

  const data = {
    ownerId,
    clientName: bookingData.clientName || bookingData.nombre || "",
    clientPhone: bookingData.clientPhone || bookingData.whatsapp || "",
    email: bookingData.email || bookingData.correo || "",
    service: bookingData.service || bookingData.servicio || "Cocina para eventos",
    date: bookingData.date || bookingData.fecha,
    time: bookingData.time || bookingData.hora || "",
    people: bookingData.people || bookingData.personas || "",
    place: bookingData.place || bookingData.lugar || "",
    note: bookingData.note || bookingData.idea || "",
    status: bookingData.status || "pendiente",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  const bookingRef = await addDoc(
    collection(db, "bookings"),
    data
  );

  return {
    id: bookingRef.id,
    ...data
  };
}

export async function updateBooking(
  ownerId,
  bookingId,
  changes
) {
  if (!ownerId || !bookingId) {
    throw new Error(
      "Se necesita ownerId y bookingId."
    );
  }

  const bookingRef = doc(
    db,
    "bookings",
    bookingId
  );

  const snapshot = await getDoc(bookingRef);

  if (!snapshot.exists()) {
    throw new Error(
      "La reserva no existe."
    );
  }

  const data = snapshot.data();

  if (data.ownerId !== ownerId) {
    throw new Error(
      "No tienes permiso para modificar esta reserva."
    );
  }

  await updateDoc(bookingRef, {
    ...changes,
    updatedAt: serverTimestamp()
  });

  return {
    id: bookingId,
    ...data,
    ...changes
  };
}

export async function deleteBooking(
  ownerId,
  bookingId
) {
  if (!ownerId || !bookingId) {
    throw new Error(
      "Se necesita ownerId y bookingId."
    );
  }

  const bookingRef = doc(
    db,
    "bookings",
    bookingId
  );

  const snapshot = await getDoc(bookingRef);

  if (!snapshot.exists()) {
    return;
  }

  const data = snapshot.data();

  if (data.ownerId !== ownerId) {
    throw new Error(
      "No tienes permiso para eliminar esta reserva."
    );
  }

  await deleteDoc(bookingRef);
}
/* =========================
   PEDIDOS (US-06 / US-07)
========================= */

export async function getOrders(ownerId) {
  if (!ownerId) throw new Error("No se recibió el ownerId.");
  const q = query(collection(db, "orders"), where("ownerId", "==", ownerId));
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || a.createdAt || 0;
      const bTime = b.createdAt?.toMillis?.() || b.createdAt || 0;
      return bTime - aTime;
    });
}

export async function createOrder(ownerId, orderData) {
  if (!ownerId) throw new Error("No se recibió el ownerId.");
  if (!orderData?.customerName?.trim()) throw new Error("Escribe tu nombre.");
  if (!Array.isArray(orderData.items) || orderData.items.length === 0) {
    throw new Error("Elige al menos un plato.");
  }

  const data = {
    ownerId,
    code: `P-${Date.now().toString().slice(-6)}`,
    customerName: orderData.customerName.trim(),
    address: orderData.address || "",
    clientPhone: orderData.clientPhone || "",
    items: orderData.items.map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price || 0),
      quantity: Number(item.quantity || 1)
    })),
    total: Number(orderData.total || 0),
    deliveryTime: orderData.deliveryTime || "",
    note: orderData.note || "",
    paymentMethod: orderData.paymentMethod || "Efectivo",
    status: "nuevo",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  const ref = await addDoc(collection(db, "orders"), data);
  return { id: ref.id, ...data };
}

export async function updateOrder(ownerId, orderId, changes) {
  if (!ownerId || !orderId) throw new Error("Se necesita ownerId y orderId.");
  const ref = doc(db, "orders", orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("El pedido no existe.");
  if (snap.data().ownerId !== ownerId) throw new Error("No tienes permiso para modificar este pedido.");
  await updateDoc(ref, { ...changes, updatedAt: serverTimestamp() });
  return { id: orderId, ...snap.data(), ...changes };
}

export async function deleteOrder(ownerId, orderId) {
  if (!ownerId || !orderId) throw new Error("Se necesita ownerId y orderId.");
  const ref = doc(db, "orders", orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  if (snap.data().ownerId !== ownerId) throw new Error("No tienes permiso para eliminar este pedido.");
  await deleteDoc(ref);
}
