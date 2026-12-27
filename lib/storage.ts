import {
  getStorage,
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import {app} from "@/lib/firebase";

const storage = getStorage(app);

export async function uploadCarImage(carId: string, file: File): Promise<string> {
  const path = `cars/${carId}/${Date.now()}-${file.name}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

// Videos are big, so this one reports how far along it is (0–100).
export function uploadCarVideo(
  carId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const path = `cars/${carId}/videos/${Date.now()}-${file.name}`;
  const storageRef = ref(storage, path);
  const task = uploadBytesResumable(storageRef, file);
  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      (snap) => onProgress?.(Math.round((snap.bytesTransferred / Math.max(1, snap.totalBytes)) * 100)),
      reject,
      () => getDownloadURL(storageRef).then(resolve, reject),
    );
  });
}

export async function deleteCarFile(url: string): Promise<void> {
  try {
    await deleteObject(ref(storage, url));
  } catch {
    // File may already be gone or not a storage URL — safe to ignore.
  }
}
