import initSqlJs from 'sql.js'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dbPath = path.join(__dirname, 'database.sqlite')

let db = null
let SQL = null

export const initDB = async () => {
  if (db) return db
  SQL = await initSqlJs()

  if (fs.existsSync(dbPath)) {
    const data = fs.readFileSync(dbPath)
    db = new SQL.Database(data)
    console.log('✅ 数据库已加载')
  } else {
    db = new SQL.Database()
    console.log('✅ 新数据库已创建')
    saveDB()
  }
  return db
}

export const saveDB = () => {
  if (!db) return
  const data = db.export()
  const buffer = Buffer.from(data)
  fs.writeFileSync(dbPath, buffer)
}

export const getDb = () => db

export const runQuery = (sql, params = []) => {
  try {
    const stmt = db.prepare(sql)
    stmt.bind(params)
    stmt.step()
    stmt.free()
    const lastId = db.exec('SELECT last_insert_rowid() as id')[0]?.values[0]?.[0] || 0
    const changes = db.getRowsModified?.() || 0
    saveDB()
    return { lastInsertRowid: lastId, changes }
  } catch (err) {
    console.error('SQL执行错误:', sql, err.message)
    throw err
  }
}

export const queryOne = (sql, params = []) => {
  try {
    const results = db.exec(sql, params)
    if (!results || results.length === 0 || results[0].values.length === 0) return null
    const columns = results[0].columns
    const values = results[0].values[0]
    const row = {}
    columns.forEach((col, i) => { row[col] = values[i] })
    return row
  } catch (err) {
    console.error('SQL查询错误:', sql, err.message)
    throw err
  }
}

export const queryAll = (sql, params = []) => {
  try {
    const results = db.exec(sql, params)
    if (!results || results.length === 0) return []
    const columns = results[0].columns
    return results[0].values.map(values => {
      const row = {}
      columns.forEach((col, i) => { row[col] = values[i] })
      return row
    })
  } catch (err) {
    console.error('SQL查询错误:', sql, err.message)
    throw err
  }
}

export default { initDB, saveDB, runQuery, queryOne, queryAll, getDb }
