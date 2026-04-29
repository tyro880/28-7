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

function initializeDatabase() {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student'
      )
    `, (err) => {
      if (err) console.error('创建 users 表失败:', err.message);
    });

    db.run(`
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
    `, (err) => {
      if (err) console.error('创建 lost_found 表失败:', err.message);
    });

    db.run(`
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
    `, (err) => {
      if (err) console.error('创建 activities 表失败:', err.message);
    });

    db.run(`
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
    `, (err) => {
      if (err) console.error('创建 activity_registrations 表失败:', err.message);
    });
    
    db.run('ALTER TABLE activity_registrations ADD COLUMN checkin_code TEXT UNIQUE', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 checkin_code 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE activity_registrations ADD COLUMN is_checked_in INTEGER DEFAULT 0', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 is_checked_in 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE activity_registrations ADD COLUMN checked_in_at DATETIME', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 checked_in_at 字段失败:', err.message);
      }
    });

    db.run(`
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
    `, (err) => {
      if (err) console.error('创建 repairs 表失败:', err.message);
    });
    
    db.run('ALTER TABLE repairs ADD COLUMN rating INTEGER', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 rating 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE repairs ADD COLUMN comment TEXT', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 comment 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE repairs ADD COLUMN rated_at DATETIME', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 rated_at 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE repairs ADD COLUMN assigned_to INTEGER', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 assigned_to 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE repairs ADD COLUMN assigned_to_name TEXT', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 assigned_to_name 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE repairs ADD COLUMN current_progress TEXT DEFAULT "pending"', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 current_progress 字段失败:', err.message);
      }
    });
    db.run('ALTER TABLE repairs ADD COLUMN progress_updated_at DATETIME', (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加 progress_updated_at 字段失败:', err.message);
      }
    });

    db.run(`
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
    `, (err) => {
      if (err) console.error('创建 repair_progress 表失败:', err.message);
    });

    const insertUser = (username, password, name, role) => {
      db.get('SELECT id FROM users WHERE username = ?', [username], (err, row) => {
        if (err) {
          console.error('检查用户失败:', err.message);
          return;
        }
        if (!row) {
          db.run(
            'INSERT INTO users (username, password, name, role) VALUES (?, ?, ?, ?)',
            [username, password, name, role],
            (err) => {
              if (err) {
                console.error(`插入用户 ${username} 失败:`, err.message);
              } else {
                console.log(`用户 ${username} 已创建`);
              }
            }
          );
        }
      });
    };

    insertUser('admin', 'admin123', '管理员', 'admin');
    insertUser('student1', '123456', '张三', 'student');
    insertUser('student2', '123456', '李四', 'student');
    insertUser('repair1', '123456', '王维修', 'maintainer');
    insertUser('repair2', '123456', '李修理', 'maintainer');

    console.log('数据库表初始化完成');
    console.log('测试账号:');
    console.log('  管理员: admin / admin123');
    console.log('  学生: student1 / 123456');
    console.log('  学生: student2 / 123456');
  });
}

module.exports = db;
