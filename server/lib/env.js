import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Load server/.env no matter which folder the server was started from.
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
dotenv.config({ path: path.join(serverDir, '.env') })

export const SERVER_DIR = serverDir
