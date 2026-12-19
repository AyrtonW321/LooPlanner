import { doc, type DocumentData, type DocumentReference } from "firebase/firestore"
import { db } from "../firebase"

/** Shared reference to a user's single Firestore document (`users/{uid}`). */
export function userDocRef(uid: string): DocumentReference<DocumentData> {
  return doc(db, "users", uid)
}
