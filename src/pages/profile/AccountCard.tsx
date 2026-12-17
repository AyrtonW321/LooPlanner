import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { deleteUser, signOut, updatePassword, updateProfile, verifyBeforeUpdateEmail, type User } from "firebase/auth"
import { deleteDoc, doc, setDoc } from "firebase/firestore"
import { deleteObject, getDownloadURL, listAll, ref, uploadBytes } from "firebase/storage"
import { auth, db, storage } from "../../lib/firebase"
import { authErrorMessage, errorCode } from "../../lib/errors"
import { clearLocalAdvisorSession, emailMatchesConfirmation } from "../../lib/data/accountDelete"
import { cardSurface, inputSurface, primaryButton, subtleButton } from "../../lib/ui"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog"
import { EditableField } from "./ProfileFields"
import type { RunAction } from "./types"
import { useUnsavedWarning } from "./useUnsavedWarning"

const DEFAULT_AVATAR = "/default.jpg"

async function uploadAvatar(uid: string, file: File) {
  const storageRef = ref(storage, `avatars/${uid}/${Date.now()}_${file.name}`)
  await uploadBytes(storageRef, file)
  return getDownloadURL(storageRef)
}

const recentLoginOr = (err: unknown, what: string, fallback: string) =>
  errorCode(err) === "auth/requires-recent-login"
    ? `For security, log out and back in, then change your ${what} again.`
    : authErrorMessage(err, fallback) ?? fallback

export default function AccountCard({
  user,
  saving,
  run,
  setError,
}: {
  user: User
  saving: boolean
  run: RunAction
  setError: (msg: string | null) => void
}) {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [editName, setEditName] = useState(false)
  const [editEmail, setEditEmail] = useState(false)
  const [editPassword, setEditPassword] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState("")
  useUnsavedWarning(editName || editEmail || editPassword)

  // Revoke the previous object URL whenever the preview changes or unmounts, so the
  // chosen file isn't pinned in memory for the rest of the page's life.
  useEffect(() => {
    if (!photoPreview) return
    return () => URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  const avatarSrc = photoPreview || user.photoURL || DEFAULT_AVATAR

  const onPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file.")
      return
    }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const fail = (msg: string) => {
    setError(msg)
    return null
  }

  const saveProfile = () =>
    run(async () => {
      const updates: { displayName?: string; photoURL?: string } = {}
      if (editName && displayName !== (user.displayName || "")) updates.displayName = displayName
      if (photoFile) {
        try {
          updates.photoURL = await uploadAvatar(user.uid, photoFile)
        } catch {
          return fail("Avatar upload failed (check Storage rules / blockers).")
        }
      }
      if (Object.keys(updates).length > 0) {
        await updateProfile(user, updates)
        await setDoc(
          doc(db, "users", user.uid),
          {
            displayName: updates.displayName ?? user.displayName,
            photoURL: updates.photoURL ?? user.photoURL,
          },
          { merge: true }
        )
        if (updates.photoURL) setPhotoPreview(updates.photoURL)
      }
      setPhotoFile(null)
      setEditName(false)
      return "Profile updated."
    }, (err) => authErrorMessage(err, "Failed to update profile.") ?? "Failed to update profile.")

  const saveEmail = () =>
    run(async () => {
      const nextEmail = email.trim()
      if (!nextEmail) return fail("Email cannot be empty.")
      if (nextEmail === (user.email || "")) {
        setEditEmail(false)
        return "Email unchanged."
      }
      await verifyBeforeUpdateEmail(user, nextEmail)
      setEditEmail(false)
      return "Verification email sent. Click the link to finish changing your email."
    }, (err) => recentLoginOr(err, "email", "Failed to update email."))

  const savePassword = () =>
    run(async () => {
      if (newPassword.length < 8) return fail("Password must be at least 8 characters.")
      await updatePassword(user, newPassword)
      setNewPassword("")
      setEditPassword(false)
      return "Password updated."
    }, (err) => recentLoginOr(err, "password", "Failed to update password."))

  const canDelete = emailMatchesConfirmation(confirmEmail, user.email)

  const handleDeleteAccount = () =>
    run(async () => {
      if (!canDelete) return null
      // Delete user-owned Storage files and Firestore doc while still signed in (rules require auth.uid == uid).
      const avatarFolder = ref(storage, `avatars/${user.uid}`)
      try {
        const listed = await listAll(avatarFolder)
        await Promise.all(listed.items.map((item) => deleteObject(item)))
      } catch (err) {
        if (errorCode(err) !== "storage/object-not-found") throw err
      }
      await deleteDoc(doc(db, "users", user.uid))
      await deleteUser(user)
      clearLocalAdvisorSession()
      try {
        await signOut(auth)
      } catch {
        // User is already deleted; ignore signOut errors.
      }
      setDeleteOpen(false)
      setConfirmEmail("")
      navigate("/login", { replace: true })
      return null
    }, (err) => {
      setDeleteOpen(false)
      setConfirmEmail("")
      return recentLoginOr(err, "account", "Couldn't delete your account. Try again.")
    })

  return (
    <div className={`${cardSurface} p-6`}>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[240px_1fr]">
        <div className="flex flex-col items-center">
          <div className="group relative h-36 w-36 overflow-hidden rounded-full border border-border">
            <img
              src={avatarSrc}
              alt="Profile"
              className="h-full w-full object-cover"
              onError={(e) => {
                ;(e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center opacity-0 backdrop-blur-sm transition group-hover:bg-black/50 group-hover:opacity-100 focus:bg-black/50 focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              title="Change profile picture"
            >
              <span className="text-xs font-medium text-bone">📷 Change</span>
            </button>
          </div>
          <label htmlFor="profile-picture-upload" className="sr-only">Profile picture upload</label>
          <input id="profile-picture-upload" ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onPhotoChange} aria-label="Profile picture upload" />
          <p className="mt-3 text-center text-xs text-ash">{user.email}</p>
        </div>

        <div className="space-y-4">
          <EditableField
            label="Display name"
            id="display-name"
            editing={editName}
            onEdit={() => {
              setDisplayName(user.displayName || "")
              setEditName(true)
            }}
          >
            <input
              id="display-name"
              className={inputSurface}
              value={editName ? displayName : user.displayName || ""}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={!editName || saving}
              autoComplete="off"
            />
          </EditableField>

          <button
            onClick={saveProfile}
            disabled={saving || (!editName && !photoFile)}
            className={`${primaryButton} w-full py-2.5 text-sm`}
          >
            {saving ? "Saving…" : "Save profile"}
          </button>

          <div className="h-px bg-muted" />

          <EditableField
            label="Email"
            id="account-email"
            editing={editEmail}
            onEdit={() => {
              setEmail(user.email || "")
              setEditEmail(true)
            }}
          >
            <input
              id="account-email"
              className={inputSurface}
              value={editEmail ? email : user.email || ""}
              onChange={(e) => setEmail(e.target.value)}
              disabled={!editEmail || saving}
              autoComplete="off"
            />
          </EditableField>
          {editEmail && (
            <button onClick={saveEmail} disabled={saving} className={`${subtleButton} w-full py-2.5 text-sm font-medium`}>
              Send verification to update email
            </button>
          )}

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              savePassword()
            }}
          >
            {/* Hidden username lets password managers pair the new password with this account. */}
            <input type="email" autoComplete="username" value={user.email ?? ""} readOnly hidden />
            <EditableField label="New password" id="new-password" editing={editPassword} onEdit={() => setEditPassword(true)}>
              <input
                id="new-password"
                type="password"
                className={inputSurface}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a new password"
                disabled={!editPassword || saving}
                autoComplete="new-password"
              />
            </EditableField>
            {editPassword && (
              <button type="submit" disabled={saving} className={`${subtleButton} w-full py-2.5 text-sm font-medium`}>
                Update password
              </button>
            )}
          </form>

          <div className="h-px bg-muted" />

          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium uppercase tracking-wide text-red-400">Danger zone</p>
            <p className="text-xs text-fog">
              Permanently delete your account, saved plan, grades, timetable, and uploaded avatar.
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setConfirmEmail("")
                setDeleteOpen(true)
              }}
              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Delete account and data
            </button>
          </div>
        </div>
      </div>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (saving) return
          setDeleteOpen(open)
          if (!open) setConfirmEmail("")
        }}
      >
        <DialogContent className="border border-border bg-popover text-bone sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-bone">Delete account and data</DialogTitle>
            <DialogDescription className="text-fog">
              This permanently removes your account, degree plan, grades, timetable, saved
              schedules, and uploaded profile pictures. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (canDelete && !saving) handleDeleteAccount()
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="delete-confirm-email" className="block text-xs font-medium text-fog">
                Type <span className="font-mono text-bone">{user.email}</span> to confirm
              </label>
              <input
                id="delete-confirm-email"
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={user.email ?? ""}
                disabled={saving}
                autoComplete="off"
                className={inputSurface}
              />
            </div>

            <DialogFooter>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setDeleteOpen(false)
                  setConfirmEmail("")
                }}
                className={`${subtleButton} min-h-9 px-4 py-2 text-sm font-medium`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canDelete || saving}
                className="min-h-9 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Deleting…" : "Delete permanently"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
