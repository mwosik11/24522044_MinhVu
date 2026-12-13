import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { FirebaseError } from 'firebase/app'
import { auth } from './firebase'
import type { LoginInput, RegisterInput } from '../schemas/auth'

export async function login({ email, password }: LoginInput): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password)
}

export async function register({ email, password, username }: RegisterInput): Promise<void> {
  const credential = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(credential.user, { displayName: username })
}

export function logout(): Promise<void> {
  return signOut(auth)
}

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password',
  'auth/email-already-in-use': 'This email is already registered',
  'auth/too-many-requests': 'Too many attempts, please wait a moment',
  'auth/network-request-failed': 'Network connection lost',
}

export function toAuthMessage(error: unknown): string {
  if (error instanceof FirebaseError) return MESSAGES[error.code] ?? `Authentication error (${error.code})`
  return 'An unknown error occurred'
}