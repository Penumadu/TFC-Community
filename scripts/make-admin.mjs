import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs, updateDoc, doc, getDoc } from 'firebase/firestore'

const args = process.argv.slice(2)
const makeAll = args.includes('--all')
const targetUid = args.find((a) => !a.startsWith('--'))

if (!makeAll && !targetUid) {
  console.error('Usage:')
  console.error('  node scripts/make-admin.mjs <USER_UID>')
  console.error('  node scripts/make-admin.mjs --all   (dev/prototype only)')
  process.exit(1)
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
}

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('Missing NEXT_PUBLIC_FIREBASE_API_KEY or NEXT_PUBLIC_FIREBASE_PROJECT_ID.')
  process.exit(1)
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

async function main() {
  if (makeAll) {
    const snap = await getDocs(collection(db, 'profiles'))
    for (const d of snap.docs) {
      await updateDoc(doc(db, 'profiles', d.id), { is_admin: true })
      console.log(`Promoted ${d.id} to admin.`)
    }
  } else if (targetUid) {
    const ref = doc(db, 'profiles', targetUid)
    const snap = await getDoc(ref)
    if (!snap.exists()) {
      console.error(`Profile ${targetUid} does not exist.`)
      process.exit(1)
    }
    await updateDoc(ref, { is_admin: true })
    console.log(`Promoted ${targetUid} to admin.`)
  }
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
