import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '../firebase'
import {
  buildInitialStudentRecord,
  deleteStudentRecord,
  ensureDemoStudentRecord,
  fetchRemoteSchoolConfig,
} from './studentService'

export const ALLOWED_SECTIONS = ['12SHS2510', '12SHS2509']

const DEMO_USERS_KEY = 'dashprototype_demo_users_v4'
const DEMO_SESSION_KEY = 'dashprototype_demo_session_v4'
const pendingSignupEmails = new Set()

export const ADMIN_EMAILS = [
  'johannpaulreblando@gmail.com',
  'paulvincentlaguardia@gmail.com',
  'danielvn2012@gmail.com',
  'carloslouieconde@gmail.com',
  'raevenvega965@gmail.com',
  'nathanleodl@gmail.com',
  'jmlyninsong10@gmail.com',
  'jjgoboy@nu-moa.edu.ph',
]

export function isAdminAccount(account) {
  if (!account) return false
  const cleanEmail = String(account.email || '').trim().toLowerCase()
  return account.role === 'admin' || ADMIN_EMAILS.includes(cleanEmail)
}

const DEFAULT_DEMO_USERS = [
  {
    uid: 'admin-johann',
    name: 'Johann Paul Reblando',
    email: 'johannpaulreblando@gmail.com',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
  {
    uid: 'admin-paul',
    name: 'Paul Vincent Laguardia',
    email: 'paulvincentlaguardia@gmail.com',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
  {
    uid: 'admin-daniel',
    name: 'Daniel',
    email: 'danielvn2012@gmail.com',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
  {
    uid: 'admin-carlos',
    name: 'Carlos Louie Conde',
    email: 'carloslouieconde@gmail.com',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
  {
    uid: 'admin-raeven',
    name: 'Raeven Vega',
    email: 'raevenvega965@gmail.com',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
  {
    uid: 'admin-nathan',
    name: 'Nathan Leo',
    email: 'nathanleodl@gmail.com',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
  {
    uid: 'admin-jmlyn',
    name: 'Jmlyn Insong',
    email: 'jmlyninsong10@gmail.com',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
  {
    uid: 'admin-jjgoboy',
    name: 'JJ Goboy',
    email: 'jjgoboy@nu-moa.edu.ph',
    password: 'Fortnite2025.12.20-17.39.08.06.DVR',
    role: 'admin',
    section: 'Admin',
  },
]

function readDemoUsers() {
  try {
    const raw = localStorage.getItem(DEMO_USERS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        let changed = false
        const merged = parsed.map((u) => {
          const emailLower = (u.email || '').toLowerCase()
          if (ADMIN_EMAILS.includes(emailLower) && u.role !== 'admin') {
            changed = true
            return { ...u, role: 'admin', section: 'Admin' }
          }
          return u
        })
        for (const admin of DEFAULT_DEMO_USERS) {
          const exists = merged.some(
            (u) => u.email?.toLowerCase() === admin.email.toLowerCase()
          )
          if (!exists) {
            merged.push(admin)
            changed = true
          }
        }
        if (changed) writeDemoUsers(merged)
        return merged
      }
    }
  } catch {
    // Ignore storage read errors.
  }
  writeDemoUsers(DEFAULT_DEMO_USERS)
  return DEFAULT_DEMO_USERS
}

function writeDemoUsers(users) {
  try {
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(users))
    window.dispatchEvent(new CustomEvent('dashprototype-users-updated'))
  } catch {
    // Ignore storage write errors.
  }
}

function readDemoSession() {
  try {
    const raw =
      sessionStorage.getItem(DEMO_SESSION_KEY) ?? localStorage.getItem(DEMO_SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeDemoSession(sessionUser, staySignedIn = true) {
  try {
    localStorage.removeItem(DEMO_SESSION_KEY)
    sessionStorage.removeItem(DEMO_SESSION_KEY)
    if (sessionUser) {
      const storage = staySignedIn ? localStorage : sessionStorage
      storage.setItem(DEMO_SESSION_KEY, JSON.stringify(sessionUser))
    }
    window.dispatchEvent(new CustomEvent('dashprototype-auth-changed'))
  } catch {
    // Ignore storage write errors.
  }
}

async function resolveFirebaseUserProfile(firebaseUser) {
  const cleanEmail = (firebaseUser.email || '').toLowerCase()
  const isAllowlistedAdmin = ADMIN_EMAILS.includes(cleanEmail)
  let role = isAllowlistedAdmin ? 'admin' : 'student'
  let name = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Student'
  let section = isAllowlistedAdmin ? 'Admin' : '12SHS2510'
  let tutorialCompleted = false

  if (db) {
    try {
      const userRef = doc(db, 'users', firebaseUser.uid)
      const userSnap = await getDoc(userRef)
      if (userSnap.exists()) {
        const userData = userSnap.data()
        role = userData.role === 'admin' || isAllowlistedAdmin ? 'admin' : 'student'
        name = userData.name || name
        section = userData.section || section
        tutorialCompleted = Boolean(userData.tutorialCompleted)
        if (isAllowlistedAdmin && userData.role !== 'admin') {
          await setDoc(userRef, { role: 'admin', section: 'Admin', email: cleanEmail }, { merge: true })
        }
      } else if (isAllowlistedAdmin) {
        await setDoc(
          userRef,
          {
            uid: firebaseUser.uid,
            name,
            email: cleanEmail,
            role: 'admin',
            section: 'Admin',
          },
          { merge: true }
        )
      } else {
        const createdAtMs = firebaseUser.metadata?.creationTime
          ? new Date(firebaseUser.metadata.creationTime).getTime()
          : 0
        const isFreshSignup =
          pendingSignupEmails.has(cleanEmail) ||
          (createdAtMs > 0 && Date.now() - createdAtMs < 15000)

        if (!isFreshSignup) {
          await signOut(auth)
          return null
        }
      }
    } catch {
      // Default to allowlisted admin or least-privilege 'student' if lookup fails.
    }
  }

  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    name,
    role,
    section,
    tutorialCompleted,
  }
}

export function subscribeToAuthState(callback) {
  if (!isFirebaseConfigured || !auth) {
    const emitDemo = () => callback(readDemoSession())
    emitDemo()
    window.addEventListener('dashprototype-auth-changed', emitDemo)
    return () => window.removeEventListener('dashprototype-auth-changed', emitDemo)
  }

  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      callback(null)
      return
    }
    const profile = await resolveFirebaseUserProfile(firebaseUser)
    callback(profile)
  })
}

export function subscribeToAllUserAccounts(callback) {
  if (!isFirebaseConfigured || !db) {
    const load = () => callback(readDemoUsers())
    load()
    window.addEventListener('dashprototype-users-updated', load)
    return () => window.removeEventListener('dashprototype-users-updated', load)
  }

  const colRef = collection(db, 'users')
  return onSnapshot(
    colRef,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        uid: d.id,
        ...d.data(),
      }))
      callback(list)
    },
    () => {
      callback([])
    }
  )
}

export async function refreshAllUserAccounts() {
  if (!isFirebaseConfigured || !db) {
    return readDemoUsers()
  }
  const snapshot = await getDocs(collection(db, 'users'))
  return snapshot.docs.map((d) => ({
    uid: d.id,
    ...d.data(),
  }))
}

export async function signUpStudent({ name, email, password, section, staySignedIn = true }) {
  const cleanEmail = email.trim().toLowerCase()
  const cleanName = name.trim()
  const safeSection = ALLOWED_SECTIONS.includes(section) ? section : '12SHS2510'

  if (!cleanName) throw new Error('Please enter your full name.')
  if (!cleanEmail) throw new Error('Please enter a valid email address.')
  if (password.length < 6) throw new Error('Password must be at least 6 characters.')

  const isAllowlistedAdmin = ADMIN_EMAILS.includes(cleanEmail)

  if (!isFirebaseConfigured || !auth || !db) {
    const users = readDemoUsers()
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('An account with this email already exists.')
    }
    const uid = `${isAllowlistedAdmin ? 'admin' : 'student'}-${Date.now()}`
    const newUser = {
      uid,
      name: cleanName,
      email: cleanEmail,
      password,
      role: isAllowlistedAdmin ? 'admin' : 'student',
      section: isAllowlistedAdmin ? 'Admin' : safeSection,
    }
    writeDemoUsers([...users, newUser])
    if (!isAllowlistedAdmin) {
      ensureDemoStudentRecord(uid, newUser)
    }
    const sessionUser = {
      uid: newUser.uid,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      section: newUser.section,
    }
    writeDemoSession(sessionUser, staySignedIn)
    return sessionUser
  }

  await setPersistence(
    auth,
    staySignedIn ? browserLocalPersistence : browserSessionPersistence
  )
  pendingSignupEmails.add(cleanEmail)
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password)
    await updateProfile(cred.user, { displayName: cleanName })

    // Never store plaintext passwords in Firestore.
    const userProfile = {
      uid: cred.user.uid,
      name: cleanName,
      email: cleanEmail,
      role: isAllowlistedAdmin ? 'admin' : 'student',
      school: 'NU MOA • CT Senior High',
      section: isAllowlistedAdmin ? 'Admin' : safeSection,
      createdAt: new Date().toISOString(),
    }

    await setDoc(doc(db, 'users', cred.user.uid), userProfile)
    if (!isAllowlistedAdmin) {
      const school = await fetchRemoteSchoolConfig()
      await setDoc(
        doc(db, 'students', cred.user.uid),
        buildInitialStudentRecord(cred.user.uid, userProfile, school)
      )
    }

    return userProfile
  } finally {
    pendingSignupEmails.delete(cleanEmail)
  }
}

export async function signInWithRole({
  email,
  password,
  section,
  expectedRole = 'student',
  staySignedIn = true,
}) {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail || !password) {
    throw new Error('Please enter both your email and password.')
  }

  if (!isFirebaseConfigured || !auth) {
    const users = readDemoUsers()
    const match = users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.password === password
    )
    if (!match) {
      throw new Error('Invalid email or password.')
    }
    if (expectedRole === 'admin' && match.role !== 'admin') {
      throw new Error('This account does not have administrator privileges.')
    }
    if (expectedRole === 'student' && match.role === 'admin') {
      throw new Error('Please use the Admin Login tab for administrator accounts.')
    }
    if (expectedRole === 'student' && match.role === 'student' && section && match.section !== section) {
      throw new Error(`This account belongs to section ${match.section}, not ${section}.`)
    }
    const sessionUser = {
      uid: match.uid,
      name: match.name,
      email: match.email,
      role: match.role,
      section: match.section,
      tutorialCompleted: Boolean(match.tutorialCompleted),
    }
    writeDemoSession(sessionUser, staySignedIn)
    return sessionUser
  }

  await setPersistence(
    auth,
    staySignedIn ? browserLocalPersistence : browserSessionPersistence
  )
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password)
  const isAllowlistedAdmin = ADMIN_EMAILS.includes(cleanEmail)
  if (expectedRole === 'student' && !isAllowlistedAdmin && db) {
    const existingProfile = await getDoc(doc(db, 'users', cred.user.uid))
    if (!existingProfile.exists()) {
      await signOut(auth)
      throw new Error('This account has been removed by an administrator.')
    }
  }
  const profile = await resolveFirebaseUserProfile(cred.user)

  if (expectedRole === 'admin' && profile.role !== 'admin') {
    await signOut(auth)
    throw new Error('This account does not have administrator privileges.')
  }

  if (
    expectedRole === 'student' &&
    profile.role === 'student' &&
    section &&
    profile.section &&
    profile.section !== section
  ) {
    await signOut(auth)
    throw new Error(`This account belongs to section ${profile.section}, not ${section}.`)
  }

  return profile
}

export async function signOutUser() {
  if (!isFirebaseConfigured || !auth) {
    writeDemoSession(null)
    return
  }
  await signOut(auth)
}

export async function updateUserMetadata(uid, updates) {
  if (!isFirebaseConfigured || !db) {
    const users = readDemoUsers()
    const nextUsers = users.map((u) => (u.uid === uid ? { ...u, ...updates } : u))
    writeDemoUsers(nextUsers)
    const session = readDemoSession()
    if (session && session.uid === uid) {
      const persistedInLocal = Boolean(localStorage.getItem(DEMO_SESSION_KEY))
      writeDemoSession({ ...session, ...updates }, persistedInLocal)
    }
    return
  }
  await setDoc(doc(db, 'users', uid), updates, { merge: true })
}

export async function sendPasswordResetForEmail(email) {
  const cleanEmail = String(email || '').trim().toLowerCase()
  if (!cleanEmail) {
    throw new Error('Account email is missing.')
  }
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Password reset emails require Firebase Auth mode.')
  }
  await sendPasswordResetEmail(auth, cleanEmail)
}

export async function deleteUserAccount(uid) {
  if (!uid) throw new Error('Account ID is missing.')

  if (!isFirebaseConfigured || !db) {
    const users = readDemoUsers()
    const target = users.find((u) => u.uid === uid)
    if (isAdminAccount(target)) {
      throw new Error('Administrator accounts cannot be deleted.')
    }
    const nextUsers = users.filter((u) => u.uid !== uid)
    writeDemoUsers(nextUsers)
    await deleteStudentRecord(uid)
    return
  }

  const userRef = doc(db, 'users', uid)
  const userSnap = await getDoc(userRef)
  if (userSnap.exists() && isAdminAccount(userSnap.data())) {
    throw new Error('Administrator accounts cannot be deleted.')
  }

  await Promise.all([
    deleteDoc(userRef),
    deleteStudentRecord(uid),
  ])
}
