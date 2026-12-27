import {useEffect, useState} from "react";
import {getAuth, onAuthStateChanged, signInAnonymously} from "firebase/auth";
import {app} from "@/lib/firebase";

export const auth = getAuth(app);

// The admin opens straight away, with no PIN. Saving still needs a Firebase
// session, so one is started quietly in the background.
export function useAdminAuth() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      if (user) {
        setReady(true);
        return;
      }
      signInAnonymously(auth).catch(() => setFailed(true));
    });
  }, []);

  return {ready, failed};
}
