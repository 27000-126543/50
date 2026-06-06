import initSqlJs from 'sql.js'
import bcrypt from 'bcryptjs'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dbPath = path.join(__dirname, 'database.sqlite')

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath)
  console.log('旧数据库已删除')
}

const SQL = await initSqlJs()
const db = new SQL.Database()

const saveDB = () => {
  const data = db.export()
  fs.writeFileSync(dbPath, Buffer.from(data))
}

const exec = (sql) => db.run(sql)

console.log('开始创建数据库表...')

exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    phone TEXT,
    area TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS elderly (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    gender TEXT,
    age INTEGER,
    id_card TEXT,
    phone TEXT,
    building TEXT,
    room TEXT,
    address TEXT,
    latitude REAL,
    longitude REAL,
    medical_history TEXT,
    allergies TEXT,
    emergency_contact_name TEXT,
    emergency_contact_phone TEXT,
    emergency_contact_relation TEXT,
    health_score INTEGER,
    care_level TEXT,
    activity_level TEXT,
    service_packages TEXT,
    interests TEXT,
    points INTEGER DEFAULT 0,
    family_user_id INTEGER,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS caregivers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE,
    name TEXT NOT NULL,
    gender TEXT,
    age INTEGER,
    phone TEXT,
    skills TEXT,
    status TEXT DEFAULT 'idle',
    rating REAL DEFAULT 5.0,
    rating_count INTEGER DEFAULT 0,
    latitude REAL,
    longitude REAL,
    area TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS health_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    elderly_id INTEGER NOT NULL,
    heart_rate INTEGER,
    systolic INTEGER,
    diastolic INTEGER,
    blood_oxygen INTEGER,
    temperature REAL,
    is_abnormal INTEGER DEFAULT 0,
    abnormal_types TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS health_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    elderly_id INTEGER NOT NULL,
    alert_type TEXT NOT NULL,
    message TEXT,
    metric TEXT,
    value REAL,
    threshold TEXT,
    status TEXT DEFAULT 'pending',
    handled_by INTEGER,
    handled_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS service_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    elderly_id INTEGER NOT NULL,
    service_type TEXT NOT NULL,
    description TEXT,
    scheduled_time DATETIME,
    caregiver_id INTEGER,
    status TEXT DEFAULT 'pending',
    assigned_at DATETIME,
    started_at DATETIME,
    completed_at DATETIME,
    rating INTEGER,
    feedback TEXT,
    cost REAL DEFAULT 0,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS emergency_calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    elderly_id INTEGER NOT NULL,
    latitude REAL,
    longitude REAL,
    status TEXT DEFAULT 'pending',
    caregiver_id INTEGER,
    escalated INTEGER DEFAULT 0,
    escalated_at DATETIME,
    handled_at DATETIME,
    handled_by INTEGER,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    location TEXT,
    start_time DATETIME,
    end_time DATETIME,
    max_participants INTEGER,
    points_reward INTEGER DEFAULT 10,
    interest_tags TEXT,
    created_by INTEGER,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS activity_signups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity_id INTEGER NOT NULL,
    elderly_id INTEGER NOT NULL,
    status TEXT DEFAULT 'signed_up',
    checked_in INTEGER DEFAULT 0,
    checked_in_at DATETIME,
    signed_up_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(activity_id, elderly_id)
  );

  CREATE TABLE IF NOT EXISTS gifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    image TEXT,
    points_cost INTEGER NOT NULL,
    stock INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS gift_redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    gift_id INTEGER NOT NULL,
    elderly_id INTEGER NOT NULL,
    points_used INTEGER,
    status TEXT DEFAULT 'pending',
    redeemed_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    elderly_id INTEGER NOT NULL,
    order_id INTEGER,
    amount REAL NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'unpaid',
    paid_at DATETIME,
    due_date DATETIME,
    suspended INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS system_configs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT,
    target_id INTEGER,
    read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`)

console.log('✅ 数据库表创建完成')

const hashPassword = (password) => bcrypt.hashSync(password, 10)
const now = new Date().toISOString().slice(0, 19)

const insertUser = db.prepare(
  'INSERT INTO users (username, password, name, role, phone, area, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
)

const users = [
  ['admin', hashPassword('123456'), '系统管理员', 'admin', '13800000001', '全部', now],
  ['supervisor', hashPassword('123456'), '张主管', 'supervisor', '13800000002', 'A区', now],
  ['social', hashPassword('123456'), '李社工', 'social_worker', '13800000003', 'A区', now],
  ['caregiver', hashPassword('123456'), '王护工', 'caregiver', '13800000004', 'A区', now],
  ['caregiver2', hashPassword('123456'), '赵护工', 'caregiver', '13800000005', 'A区', now],
  ['family', hashPassword('123456'), '陈家属', 'family', '13800000006', 'A区', now]
]

users.forEach(u => { insertUser.run(u); insertUser.reset() })
console.log('✅ 用户数据插入完成 (6个用户, 密码均为 123456)')

const insertElderly = db.prepare(`
  INSERT INTO elderly (name, gender, age, id_card, phone, building, room, address, latitude, longitude,
    medical_history, allergies, emergency_contact_name, emergency_contact_phone, emergency_contact_relation,
    health_score, care_level, activity_level, service_packages, interests, points, family_user_id, status, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`)

const elderlyList = [
  ['王奶奶', '女', 78, '110101194601010001', '13900000001', '1号楼', '101室', '北京市朝阳区幸福小区1号楼101', 39.908823, 116.397470,
    JSON.stringify(['高血压', '糖尿病']), JSON.stringify(['青霉素']), '陈先生', '13800000006', '儿子',
    65, 'semi_care', 'medium', JSON.stringify(['助餐', '助医']), JSON.stringify(['手工', '讲座']), 320, 6, 'active', now],
  ['李爷爷', '男', 82, '110101194201010002', '13900000002', '1号楼', '202室', '北京市朝阳区幸福小区1号楼202', 39.908900, 116.397600,
    JSON.stringify(['心脏病']), JSON.stringify([]), '李女士', '13900000111', '女儿',
    40, 'full_care', 'low', JSON.stringify(['助餐', '助浴', '助医', '助洁']), JSON.stringify(['讲座']), 150, 6, 'active', now],
  ['张奶奶', '女', 68, '110101195601010003', '13900000003', '2号楼', '305室', '北京市朝阳区幸福小区2号楼305', 39.909000, 116.397800,
    JSON.stringify([]), JSON.stringify([]), '张先生', '13900000222', '儿子',
    90, 'independent', 'high', JSON.stringify(['助餐']), JSON.stringify(['健身', '手工', '娱乐']), 580, null, 'active', now],
  ['刘爷爷', '男', 75, '110101194901010004', '13900000004', '2号楼', '108室', '北京市朝阳区幸福小区2号楼108', 39.909100, 116.397900,
    JSON.stringify(['高血压']), JSON.stringify([]), '刘先生', '13900000333', '儿子',
    75, 'semi_care', 'medium', JSON.stringify(['助餐', '助医']), JSON.stringify(['健身', '讲座']), 210, null, 'active', now],
  ['孙奶奶', '女', 85, '110101193901010005', '13900000005', '3号楼', '501室', '北京市朝阳区幸福小区3号楼501', 39.909200, 116.398000,
    JSON.stringify(['高血压', '糖尿病', '关节炎']), JSON.stringify(['磺胺类']), '孙女士', '13900000444', '女儿',
    25, 'special_care', 'low', JSON.stringify(['助餐', '助浴', '助医', '助洁', '康复']), JSON.stringify([]), 80, null, 'active', now]
]

elderlyList.forEach(e => { insertElderly.run(e); insertElderly.reset() })
console.log('✅ 老人数据插入完成 (5位)')

const insertCaregiver = db.prepare(`
  INSERT INTO caregivers (user_id, name, gender, age, phone, skills, status, rating, rating_count, latitude, longitude, area, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`)

const caregivers = [
  [4, '王护工', '女', 42, '13800000004', JSON.stringify(['助餐', '助浴', '助医', '助洁']), 'idle', 4.8, 25, 39.908700, 116.397300, 'A区', now],
  [5, '赵护工', '男', 38, '13800000005', JSON.stringify(['助餐', '助医', '康复']), 'on_duty', 4.6, 18, 39.908950, 116.397650, 'A区', now],
  [null, '钱护工', '女', 45, '13800000007', JSON.stringify(['助浴', '助洁', '康复']), 'idle', 4.9, 32, 39.909050, 116.397750, 'A区', now],
  [null, '周护工', '女', 35, '13800000008', JSON.stringify(['助餐', '助浴', '助医']), 'busy', 4.5, 12, 39.909150, 116.397950, 'A区', now]
]

caregivers.forEach(c => { insertCaregiver.run(c); insertCaregiver.reset() })
console.log('✅ 护工数据插入完成 (4位)')

const insertActivity = db.prepare(`
  INSERT INTO activities (title, type, description, location, start_time, end_time, max_participants, points_reward, interest_tags, created_by, status, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`)

const activities = [
  ['健康养生讲座', 'lecture', '邀请三甲医院专家讲解春季养生保健知识', '活动中心1号厅', now, now, 50, 20, JSON.stringify(['讲座', '健康']), 3, 'active', now],
  ['手工编织课', 'craft', '学习编织毛线围巾、手套等手工艺品', '手工活动室', now, now, 20, 15, JSON.stringify(['手工']), 3, 'active', now],
  ['太极健身班', 'fitness', '专业教练教授简化24式太极拳', '健身广场', now, now, 30, 10, JSON.stringify(['健身']), 3, 'active', now],
  ['棋牌娱乐活动', 'entertainment', '象棋、围棋、扑克等棋牌娱乐活动', '娱乐室', now, now, 40, 5, JSON.stringify(['娱乐']), 3, 'active', now]
]

activities.forEach(a => { insertActivity.run(a); insertActivity.reset() })
console.log('✅ 活动数据插入完成 (4个)')

const insertGift = db.prepare('INSERT INTO gifts (name, description, points_cost, stock, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
const gifts = [
  ['保温杯', '500ml不锈钢保温杯，保暖12小时', 100, 50, 'active', now],
  ['毛巾礼盒', '纯棉毛巾套装礼盒（3条装）', 80, 100, 'active', now],
  ['电动按摩器', '颈部电动按摩器，缓解颈椎疲劳', 300, 20, 'active', now],
  ['养生茶具', '紫砂养生茶具套装（一壶四杯）', 250, 30, 'active', now],
  ['杂粮礼盒', '精选有机杂粮礼盒（8种）', 150, 40, 'active', now],
  ['护膝套装', '自发热保暖护膝，保护膝关节', 180, 60, 'active', now]
]
gifts.forEach(g => { insertGift.run(g); insertGift.reset() })
console.log('✅ 礼品数据插入完成 (6个)')

const insertOrder = db.prepare(`
  INSERT INTO service_orders (elderly_id, service_type, description, scheduled_time, caregiver_id, status, assigned_at, started_at, completed_at, rating, feedback, cost, created_by, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`)
const orders = [
  [1, 'meal', '每日三餐配送', now, 1, 'in_progress', now, now, null, null, null, 350, 6, now],
  [2, 'bathing', '每周助浴服务2次', now, 3, 'pending', null, null, null, null, null, 200, 6, now],
  [1, 'medical', '陪同就医取药', now, null, 'pending', null, null, null, null, null, 150, 6, now]
]
orders.forEach(o => { insertOrder.run(o); insertOrder.reset() })
console.log('✅ 工单数据插入完成 (3条)')

const insertPayment = db.prepare(`
  INSERT INTO payments (elderly_id, order_id, amount, type, description, status, due_date, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`)
const payments = [
  [1, 1, 350, 'service', '6月份助餐服务费', 'paid', now, now],
  [2, 2, 200, 'service', '6月份助浴服务费', 'unpaid', now, now],
  [1, null, 100, 'monthly', '5月份基础服务费', 'paid', now, now]
]
payments.forEach(p => { insertPayment.run(p); insertPayment.reset() })
console.log('✅ 支付数据插入完成 (3条)')

saveDB()

console.log('\n🎉 数据库初始化完成！')
console.log(`📁 数据库文件: ${dbPath}`)
console.log(`🔑 默认账号密码: admin/123456, supervisor/123456, social/123456, caregiver/123456, caregiver2/123456, family/123456`)

db.close()
