import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Invoice, WorkSession } from './types'
import type { Settings } from './settings'

interface TimeTrackerDB extends DBSchema {
  sessions: {
    key: string
    value: WorkSession
    indexes: { 'by-date': string }
  }
  /** Single record under the key 'main'. */
  settings: {
    key: string
    value: Settings
  }
  invoices: {
    key: string
    value: Invoice
  }
}

export type Db = IDBPDatabase<TimeTrackerDB>

let dbPromise: Promise<Db> | null = null

/** Opens (and creates or upgrades) the local database. Versions only ever add stores. */
export function getDb(): Promise<Db> {
  dbPromise ??= openDB<TimeTrackerDB>('time-tracker', 3, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        const sessions = db.createObjectStore('sessions', { keyPath: 'id' })
        sessions.createIndex('by-date', 'date')
      }
      if (oldVersion < 2) {
        db.createObjectStore('settings')
      }
      if (oldVersion < 3) {
        db.createObjectStore('invoices', { keyPath: 'id' })
      }
    },
  }).catch((err) => {
    dbPromise = null // let the next call retry instead of caching the failure
    throw err
  })
  return dbPromise
}
