const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'campus.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('数据库连接失败:', err.message);
  } else {
    console.log('数据库连接成功');
    initializeDatabase();
  }
});

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function columnExists(tableName, columnName) {
  return new Promise((resolve, reject) => {
    db.all(`PRAGMA table_info(${tableName})`, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      const exists = rows.some(row => row.name.toLowerCase() === columnName.toLowerCase());
      resolve(exists);
    });
  });
}

async function addColumnIfNotExists(tableName, columnDef) {
  const columnName = columnDef.split(' ')[0];
  try {
    const exists = await columnExists(tableName, columnName);
    if (!exists) {
      return new Promise((resolve, reject) => {
        db.run(`ALTER TABLE ${tableName} ADD COLUMN ${columnDef}`, (err) => {
          if (err) {
            console.error(`添加 ${tableName}.${columnName} 字段失败:`, err.message);
            reject(err);
          } else {
            console.log(`已添加字段: ${tableName}.${columnName}`);
            resolve();
          }
        });
      });
    }
  } catch (err) {
    console.error(`检查字段 ${tableName}.${columnName} 失败:`, err.message);
  }
}

async function initializeDatabase() {
  try {
    await runQuery(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student',
        balance REAL NOT NULL DEFAULT 100
      )
    `);
    console.log('users 表已准备就绪');

    await addColumnIfNotExists('users', 'balance REAL NOT NULL DEFAULT 100');

    await runQuery(`
      CREATE TABLE IF NOT EXISTS lost_found (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        type TEXT NOT NULL,
        location TEXT NOT NULL,
        contact TEXT NOT NULL,
        author_id INTEGER NOT NULL,
        author_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (author_id) REFERENCES users(id)
      )
    `);
    console.log('lost_found 表已准备就绪');

    await runQuery(`
      CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        location TEXT NOT NULL,
        start_time DATETIME NOT NULL,
        end_time DATETIME NOT NULL,
        max_participants INTEGER NOT NULL DEFAULT 50,
        current_participants INTEGER NOT NULL DEFAULT 0,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id)
      )
    `);
    console.log('activities 表已准备就绪');

    await runQuery(`
      CREATE TABLE IF NOT EXISTS activity_registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_id INTEGER NOT NULL,
        student_id INTEGER NOT NULL,
        student_name TEXT NOT NULL,
        checkin_code TEXT UNIQUE,
        is_checked_in INTEGER DEFAULT 0,
        checked_in_at DATETIME,
        registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (activity_id) REFERENCES activities(id),
        FOREIGN KEY (student_id) REFERENCES users(id),
        UNIQUE(activity_id, student_id)
      )
    `);
    console.log('activity_registrations 表已准备就绪');

    await addColumnIfNotExists('activity_registrations', 'checkin_code TEXT UNIQUE');
    await addColumnIfNotExists('activity_registrations', 'is_checked_in INTEGER DEFAULT 0');
    await addColumnIfNotExists('activity_registrations', 'checked_in_at DATETIME');

    await runQuery(`
      CREATE TABLE IF NOT EXISTS repairs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        location TEXT NOT NULL,
        device_type TEXT NOT NULL,
        reporter_id INTEGER NOT NULL,
        reporter_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        admin_remark TEXT,
        rating INTEGER,
        comment TEXT,
        rated_at DATETIME,
        assigned_to INTEGER,
        assigned_to_name TEXT,
        current_progress TEXT DEFAULT 'pending',
        progress_updated_at DATETIME,
        FOREIGN KEY (reporter_id) REFERENCES users(id),
        FOREIGN KEY (assigned_to) REFERENCES users(id)
      )
    `);
    console.log('repairs 表已准备就绪');

    await addColumnIfNotExists('repairs', 'rating INTEGER');
    await addColumnIfNotExists('repairs', 'comment TEXT');
    await addColumnIfNotExists('repairs', 'rated_at DATETIME');
    await addColumnIfNotExists('repairs', 'assigned_to INTEGER');
    await addColumnIfNotExists('repairs', 'assigned_to_name TEXT');
    await addColumnIfNotExists('repairs', 'current_progress TEXT DEFAULT "pending"');
    await addColumnIfNotExists('repairs', 'progress_updated_at DATETIME');

    await runQuery(`
      CREATE TABLE IF NOT EXISTS repair_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        repair_id INTEGER NOT NULL,
        progress_status TEXT NOT NULL,
        progress_description TEXT,
        updated_by INTEGER NOT NULL,
        updated_by_name TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (repair_id) REFERENCES repairs(id),
        FOREIGN KEY (updated_by) REFERENCES users(id)
      )
    `);
    console.log('repair_progress 表已准备就绪');

    await runQuery(`
      CREATE TABLE IF NOT EXISTS errands (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'other',
        pick_up_location TEXT NOT NULL,
        delivery_location TEXT NOT NULL,
        reward REAL NOT NULL DEFAULT 0,
        contact TEXT NOT NULL,
        publisher_id INTEGER NOT NULL,
        publisher_name TEXT NOT NULL,
        accepter_id INTEGER,
        accepter_name TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        accepted_at DATETIME,
        completed_at DATETIME,
        timeout_hours INTEGER DEFAULT 24,
        publisher_remark TEXT,
        accepter_remark TEXT,
        FOREIGN KEY (publisher_id) REFERENCES users(id),
        FOREIGN KEY (accepter_id) REFERENCES users(id)
      )
    `);
    console.log('errands 表已准备就绪');

    const insertUser = async (username, password, name, role) => {
      return new Promise((resolve, reject) => {
        db.get('SELECT id FROM users WHERE username = ?', [username], (err, row) => {
          if (err) {
            console.error('检查用户失败:', err.message);
            reject(err);
            return;
          }
          if (!row) {
            db.run(
              'INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)',
              [username, password, name, role],
              (err) => {
                if (err) {
                  console.error(`插入用户 ${username} 失败:`, err.message);
                  reject(err);
                } else {
                  console.log(`用户 ${username} 已创建`);
                  resolve();
                }
              }
            );
          } else {
            resolve();
          }
        });
      });
    };

    await insertUser('admin', 'admin123', '管理员', 'admin');
    await insertUser('student1', '123456', '张三', 'student');
    await insertUser('student2', '123456', '李四', 'student');
    await insertUser('repair1', '123456', '王维修', 'maintainer');
    await insertUser('repair2', '123456', '李修理', 'maintainer');

    console.log('数据库表初始化完成');
    console.log('测试账号:');
    console.log('  管理员: admin / admin123');
    console.log('  学生: student1 / 123456');
    console.log('  学生: student2 / 123456');
    console.log('  维修人员: repair1 / 123456');
    console.log('  维修人员: repair2 / 123456');
  } catch (err) {
    console.error('数据库初始化失败:', err.message);
  }
}

module.exports = db;
