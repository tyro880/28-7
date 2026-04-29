const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const db = require('./database');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(bodyParser.json());

const sseClients = new Map();
const sseClientIdCounter = { value: 0 };

function generateSseClientId() {
  sseClientIdCounter.value += 1;
  return sseClientIdCounter.value;
}

function addSseClient(userId, res) {
  if (!sseClients.has(userId)) {
    sseClients.set(userId, new Map());
  }
  const clientId = generateSseClientId();
  sseClients.get(userId).set(clientId, res);
  return clientId;
}

function removeSseClient(userId, clientId) {
  if (sseClients.has(userId)) {
    sseClients.get(userId).delete(clientId);
    if (sseClients.get(userId).size === 0) {
      sseClients.delete(userId);
    }
  }
}

function broadcastToUser(userId, data) {
  if (sseClients.has(userId)) {
    const clients = sseClients.get(userId);
    clients.forEach((res) => {
      try {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      } catch (err) {
        console.error('SSE推送失败:', err);
      }
    });
  }
}

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await getQuery('SELECT * FROM users WHERE username = ? AND password = ?', [username, password]);
    if (user) {
      res.json({ success: true, user: { id: user.id, username: user.username, name: user.name, role: user.role } });
    } else {
      res.json({ success: false, message: '用户名或密码错误' });
    }
  } catch (err) {
    res.json({ success: false, message: '登录失败' });
  }
});

app.get('/api/lost-found', async (req, res) => {
  try {
    const items = await allQuery('SELECT * FROM lost_found WHERE status != "rejected" ORDER BY created_at DESC');
    res.json(items);
  } catch (err) {
    res.json([]);
  }
});

app.get('/api/admin/lost-found', async (req, res) => {
  try {
    const items = await allQuery('SELECT * FROM lost_found ORDER BY created_at DESC');
    res.json(items);
  } catch (err) {
    res.json([]);
  }
});

app.post('/api/lost-found', async (req, res) => {
  const { title, description, type, location, contact, authorId, authorName } = req.body;
  try {
    const result = await runQuery(`
      INSERT INTO lost_found (title, description, type, location, contact, author_id, author_name)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [title, description, type, location, contact, authorId, authorName]);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    res.json({ success: false, message: '发布失败' });
  }
});

app.put('/api/admin/lost-found/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    await runQuery('UPDATE lost_found SET status = ? WHERE id = ?', [status, id]);
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false });
  }
});

app.put('/api/lost-found/:id/claim', async (req, res) => {
  const { id } = req.params;
  try {
    await runQuery('UPDATE lost_found SET status = "claimed" WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false });
  }
});

app.get('/api/activities', async (req, res) => {
  try {
    const activities = await allQuery('SELECT * FROM activities ORDER BY start_time DESC');
    res.json(activities);
  } catch (err) {
    res.json([]);
  }
});

app.post('/api/activities', async (req, res) => {
  const { title, description, location, startTime, endTime, maxParticipants, createdBy } = req.body;
  try {
    const now = new Date();
    const startDate = new Date(startTime);
    const endDate = new Date(endTime);
    
    if (startDate <= now) {
      return res.json({ success: false, message: '活动开始时间必须大于当前时间' });
    }
    
    if (endDate <= startDate) {
      return res.json({ success: false, message: '活动结束时间必须大于开始时间' });
    }
    
    const result = await runQuery(`
      INSERT INTO activities (title, description, location, start_time, end_time, max_participants, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [title, description, location, startTime, endTime, maxParticipants, createdBy]);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('发布活动失败:', err);
    res.json({ success: false, message: '发布失败' });
  }
});

function generateCheckinCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

app.post('/api/activities/:id/register', async (req, res) => {
  const { id } = req.params;
  const { studentId, studentName } = req.body;
  
  try {
    const activity = await getQuery('SELECT * FROM activities WHERE id = ?', [id]);
    if (!activity) {
      return res.json({ success: false, message: '活动不存在' });
    }
    
    const now = new Date();
    const endDate = new Date(activity.end_time);
    if (now > endDate) {
      return res.json({ success: false, message: '活动已结束，无法报名' });
    }
    
    if (activity.current_participants >= activity.max_participants) {
      return res.json({ success: false, message: '活动名额已满' });
    }
    
    const existing = await getQuery('SELECT * FROM activity_registrations WHERE activity_id = ? AND student_id = ?', [id, studentId]);
    if (existing) {
      return res.json({ success: false, message: '您已报名过此活动' });
    }
    
    let checkinCode;
    let codeUnique = false;
    let attempts = 0;
    
    while (!codeUnique && attempts < 10) {
      checkinCode = generateCheckinCode();
      const existingCode = await getQuery('SELECT id FROM activity_registrations WHERE checkin_code = ?', [checkinCode]);
      if (!existingCode) {
        codeUnique = true;
      }
      attempts++;
    }
    
    if (!codeUnique) {
      return res.json({ success: false, message: '生成签到码失败，请稍后重试' });
    }
    
    await runQuery(`
      INSERT INTO activity_registrations (activity_id, student_id, student_name, checkin_code)
      VALUES (?, ?, ?, ?)
    `, [id, studentId, studentName, checkinCode]);
    
    await runQuery('UPDATE activities SET current_participants = current_participants + 1 WHERE id = ?', [id]);
    res.json({ success: true, checkinCode });
  } catch (err) {
    console.error('报名失败:', err);
    res.json({ success: false, message: '报名失败' });
  }
});

app.delete('/api/activities/:id/register', async (req, res) => {
  const { id } = req.params;
  const { studentId } = req.body;
  
  try {
    const registration = await getQuery('SELECT * FROM activity_registrations WHERE activity_id = ? AND student_id = ?', [id, studentId]);
    if (!registration) {
      return res.json({ success: false, message: '您未报名此活动' });
    }
    
    await runQuery('DELETE FROM activity_registrations WHERE activity_id = ? AND student_id = ?', [id, studentId]);
    await runQuery('UPDATE activities SET current_participants = current_participants - 1 WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false, message: '取消失败' });
  }
});

app.get('/api/students/:id/registrations', async (req, res) => {
  const { id } = req.params;
  try {
    const registrations = await allQuery(`
      SELECT ar.*, a.title as activity_title, a.location, a.start_time, a.end_time, a.max_participants, a.current_participants
      FROM activity_registrations ar
      JOIN activities a ON ar.activity_id = a.id
      WHERE ar.student_id = ?
    `, [id]);
    res.json(registrations);
  } catch (err) {
    console.error('获取报名记录失败:', err);
    res.json([]);
  }
});

app.post('/api/activities/:id/checkin', async (req, res) => {
  const { id } = req.params;
  const { studentId, checkinCode } = req.body;
  
  try {
    const registration = await getQuery(`
      SELECT ar.*, a.start_time, a.end_time
      FROM activity_registrations ar
      JOIN activities a ON ar.activity_id = a.id
      WHERE ar.activity_id = ? AND ar.student_id = ?
    `, [id, studentId]);
    
    if (!registration) {
      return res.json({ success: false, message: '您未报名此活动' });
    }
    
    if (registration.is_checked_in) {
      return res.json({ success: false, message: '您已完成签到' });
    }
    
    if (registration.checkin_code !== checkinCode) {
      return res.json({ success: false, message: '签到码不正确' });
    }
    
    const now = new Date();
    const startTime = new Date(registration.start_time);
    const endTime = new Date(registration.end_time);
    
    if (now < startTime) {
      return res.json({ success: false, message: '活动尚未开始，暂无法签到' });
    }
    
    if (now > endTime) {
      return res.json({ success: false, message: '活动已结束，无法签到' });
    }
    
    await runQuery(`
      UPDATE activity_registrations 
      SET is_checked_in = 1, checked_in_at = datetime('now')
      WHERE activity_id = ? AND student_id = ?
    `, [id, studentId]);
    
    res.json({ success: true, message: '签到成功！' });
  } catch (err) {
    console.error('签到失败:', err);
    res.json({ success: false, message: '签到失败' });
  }
});

app.get('/api/admin/activities/:id/registrations', async (req, res) => {
  const { id } = req.params;
  try {
    const registrations = await allQuery(`
      SELECT ar.*, a.title as activity_title
      FROM activity_registrations ar
      JOIN activities a ON ar.activity_id = a.id
      WHERE ar.activity_id = ?
      ORDER BY ar.registered_at ASC
    `, [id]);
    res.json(registrations);
  } catch (err) {
    console.error('获取活动报名列表失败:', err);
    res.json([]);
  }
});

app.get('/api/admin/activities/stats', async (req, res) => {
  try {
    const activities = await allQuery(`
      SELECT 
        a.*,
        COUNT(ar.id) as total_registrations,
        SUM(CASE WHEN ar.is_checked_in = 1 THEN 1 ELSE 0 END) as checked_in_count
      FROM activities a
      LEFT JOIN activity_registrations ar ON a.id = ar.activity_id
      GROUP BY a.id
      ORDER BY a.start_time DESC
    `);
    
    const result = activities.map(a => ({
      ...a,
      checkin_rate: a.total_registrations > 0 
        ? Math.round((a.checked_in_count / a.total_registrations) * 100) 
        : 0
    }));
    
    res.json(result);
  } catch (err) {
    console.error('获取活动统计失败:', err);
    res.json([]);
  }
});

app.get('/api/repairs', async (req, res) => {
  try {
    const repairs = await allQuery('SELECT * FROM repairs ORDER BY created_at DESC');
    res.json(repairs);
  } catch (err) {
    res.json([]);
  }
});

app.post('/api/repairs', async (req, res) => {
  const { title, description, location, deviceType, reporterId, reporterName } = req.body;
  try {
    const result = await runQuery(`
      INSERT INTO repairs (title, description, location, device_type, reporter_id, reporter_name)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [title, description, location, deviceType, reporterId, reporterName]);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    res.json({ success: false, message: '提交失败' });
  }
});

app.put('/api/admin/repairs/:id', async (req, res) => {
  const { id } = req.params;
  const { status, adminRemark } = req.body;
  try {
    await runQuery(`
      UPDATE repairs 
      SET status = ?, admin_remark = ?, updated_at = datetime('now')
      WHERE id = ?
    `, [status, adminRemark || null, id]);
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false });
  }
});

app.post('/api/repairs/:id/rate', async (req, res) => {
  const { id } = req.params;
  const { rating, comment, studentId } = req.body;
  
  try {
    if (!rating || rating < 1 || rating > 5) {
      return res.json({ success: false, message: '评分必须在1-5星之间' });
    }
    
    const repair = await getQuery('SELECT * FROM repairs WHERE id = ? AND reporter_id = ?', [id, studentId]);
    
    if (!repair) {
      return res.json({ success: false, message: '工单不存在或不属于您' });
    }
    
    if (repair.status !== 'completed') {
      return res.json({ success: false, message: '只有已完成的工单才能评价' });
    }
    
    if (repair.rating) {
      return res.json({ success: false, message: '您已评价过此工单' });
    }
    
    await runQuery(`
      UPDATE repairs 
      SET rating = ?, comment = ?, rated_at = datetime('now')
      WHERE id = ?
    `, [rating, comment || null, id]);
    
    res.json({ success: true, message: '评价提交成功！' });
  } catch (err) {
    console.error('评价失败:', err);
    res.json({ success: false, message: '评价失败' });
  }
});

app.get('/api/admin/repairs/stats', async (req, res) => {
  try {
    const stats = await allQuery(`
      SELECT 
        status,
        COUNT(*) as count
      FROM repairs
      GROUP BY status
    `);
    
    const total = await getQuery('SELECT COUNT(*) as count FROM repairs');
    
    const avgRatingResult = await getQuery(`
      SELECT AVG(rating) as avg_rating 
      FROM repairs 
      WHERE rating IS NOT NULL
    `);
    
    const ratedCount = await getQuery(`
      SELECT COUNT(*) as count 
      FROM repairs 
      WHERE rating IS NOT NULL
    `);
    
    res.json({
      byStatus: stats,
      total: total ? total.count : 0,
      avgRating: avgRatingResult && avgRatingResult.avg_rating 
        ? Math.round(avgRatingResult.avg_rating * 10) / 10 
        : 0,
      ratedCount: ratedCount ? ratedCount.count : 0
    });
  } catch (err) {
    console.error('获取报修统计失败:', err);
    res.json({ byStatus: [], total: 0, avgRating: 0, ratedCount: 0 });
  }
});

app.get('/api/admin/repairs/recent-ratings', async (req, res) => {
  try {
    const ratings = await allQuery(`
      SELECT 
        r.id,
        r.title,
        r.rating,
        r.comment,
        r.rated_at,
        r.reporter_name
      FROM repairs r
      WHERE r.rating IS NOT NULL
      ORDER BY r.rated_at DESC
      LIMIT 10
    `);
    
    res.json(ratings);
  } catch (err) {
    console.error('获取最近评价失败:', err);
    res.json([]);
  }
});

app.get('/api/maintainers', async (req, res) => {
  try {
    const maintainers = await allQuery(`
      SELECT id, username, name, role 
      FROM users 
      WHERE role = 'maintainer'
      ORDER BY name
    `);
    res.json(maintainers);
  } catch (err) {
    console.error('获取维修人员列表失败:', err);
    res.json([]);
  }
});

app.put('/api/admin/repairs/:id/assign', async (req, res) => {
  const { id } = req.params;
  const { maintainerId, maintainerName } = req.body;
  
  try {
    const repair = await getQuery('SELECT * FROM repairs WHERE id = ?', [id]);
    if (!repair) {
      return res.json({ success: false, message: '工单不存在' });
    }
    
    await runQuery(`
      UPDATE repairs 
      SET assigned_to = ?, assigned_to_name = ?, status = 'assigned', updated_at = datetime('now')
      WHERE id = ?
    `, [maintainerId, maintainerName, id]);
    
    const progressDescription = `已指派维修人员：${maintainerName}`;
    await runQuery(`
      INSERT INTO repair_progress (repair_id, progress_status, progress_description, updated_by, updated_by_name)
      VALUES (?, 'assigned', ?, ?, '管理员')
    `, [id, progressDescription, maintainerId]);
    
    const updatedRepair = await getQuery('SELECT * FROM repairs WHERE id = ?', [id]);
    
    broadcastToUser(repair.reporter_id, {
      type: 'repair_status_updated',
      repairId: id,
      repair: updatedRepair,
      message: `您的报修工单已指派维修人员：${maintainerName}`
    });
    
    broadcastToUser(maintainerId, {
      type: 'new_repair_assigned',
      repairId: id,
      repair: updatedRepair,
      message: `您有新的报修工单需要处理：${updatedRepair.title}`
    });
    
    res.json({ success: true, repair: updatedRepair });
  } catch (err) {
    console.error('派单失败:', err);
    res.json({ success: false, message: '派单失败' });
  }
});

app.get('/api/maintainer/repairs/:maintainerId', async (req, res) => {
  const { maintainerId } = req.params;
  
  try {
    if (!maintainerId) {
      return res.json({ success: false, message: '缺少维修人员ID' });
    }
    
    const repairs = await allQuery(`
      SELECT * FROM repairs 
      WHERE assigned_to = ?
      ORDER BY created_at DESC
    `, [maintainerId]);
    
    res.json(repairs);
  } catch (err) {
    console.error('获取维修人员工单失败:', err);
    res.json([]);
  }
});

app.put('/api/maintainer/repairs/:id/progress', async (req, res) => {
  const { id } = req.params;
  const { progress, progressDescription, maintainerId, maintainerName } = req.body;
  
  try {
    const repair = await getQuery('SELECT * FROM repairs WHERE id = ?', [id]);
    if (!repair) {
      return res.json({ success: false, message: '工单不存在' });
    }
    
    if (repair.assigned_to !== parseInt(maintainerId)) {
      return res.json({ success: false, message: '您没有权限处理此工单' });
    }
    
    const statusMap = {
      'pending': 'pending',
      'assigned': 'assigned',
      'arrived': 'processing',
      'repairing': 'processing',
      'completed': 'completed'
    };
    
    const newStatus = statusMap[progress] || progress;
    
    await runQuery(`
      UPDATE repairs 
      SET current_progress = ?, progress_updated_at = datetime('now'), status = ?, updated_at = datetime('now')
      WHERE id = ?
    `, [progress, newStatus, id]);
    
    const description = progressDescription || getProgressDefaultDescription(progress);
    await runQuery(`
      INSERT INTO repair_progress (repair_id, progress_status, progress_description, updated_by, updated_by_name)
      VALUES (?, ?, ?, ?, ?)
    `, [id, progress, description, maintainerId, maintainerName]);
    
    const updatedRepair = await getQuery('SELECT * FROM repairs WHERE id = ?', [id]);
    const progressHistory = await allQuery(`
      SELECT * FROM repair_progress 
      WHERE repair_id = ? 
      ORDER BY created_at DESC
    `, [id]);
    
    broadcastToUser(repair.reporter_id, {
      type: 'repair_progress_updated',
      repairId: id,
      repair: updatedRepair,
      progress: progress,
      progressDescription: description,
      message: description
    });
    
    broadcastToUser(maintainerId, {
      type: 'repair_progress_updated_self',
      repairId: id,
      repair: updatedRepair,
      progress: progress,
      progressDescription: description
    });
    
    res.json({ 
      success: true, 
      repair: updatedRepair,
      progressHistory: progressHistory
    });
  } catch (err) {
    console.error('更新进度失败:', err);
    res.json({ success: false, message: '更新进度失败' });
  }
});

function getProgressDefaultDescription(progress) {
  const descriptions = {
    'pending': '工单已创建，等待处理',
    'assigned': '工单已指派维修人员',
    'arrived': '维修人员已到达现场',
    'repairing': '正在维修中',
    'completed': '维修已完成'
  };
  return descriptions[progress] || '进度已更新';
}

app.get('/api/repairs/:id/progress', async (req, res) => {
  const { id } = req.params;
  
  try {
    const progressHistory = await allQuery(`
      SELECT * FROM repair_progress 
      WHERE repair_id = ? 
      ORDER BY created_at ASC
    `, [id]);
    
    res.json(progressHistory);
  } catch (err) {
    console.error('获取进度历史失败:', err);
    res.json([]);
  }
});

app.get('/api/errands', async (req, res) => {
  try {
    const errands = await allQuery(`
      SELECT * FROM errands 
      WHERE status = 'pending' 
      ORDER BY created_at DESC
    `);
    res.json(errands);
  } catch (err) {
    console.error('获取跑腿列表失败:', err);
    res.json([]);
  }
});

app.get('/api/errands/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const errand = await getQuery('SELECT * FROM errands WHERE id = ?', [id]);
    if (!errand) {
      return res.json({ success: false, message: '任务不存在' });
    }
    res.json(errand);
  } catch (err) {
    console.error('获取任务详情失败:', err);
    res.json({ success: false, message: '获取失败' });
  }
});

app.post('/api/errands', async (req, res) => {
  const {
    title, description, type, pickUpLocation, deliveryLocation,
    reward, contact, publisherId, publisherName, timeoutHours
  } = req.body;

  try {
    if (reward < 0) {
      return res.json({ success: false, message: '赏金不能为负数' });
    }

    const result = await runQuery(`
      INSERT INTO errands (
        title, description, type, pick_up_location, delivery_location,
        reward, contact, publisher_id, publisher_name, timeout_hours
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      title, description, type || 'other', pickUpLocation, deliveryLocation,
      reward, contact, publisherId, publisherName, timeoutHours || 24
    ]);

    const newErrand = await getQuery('SELECT * FROM errands WHERE id = ?', [result.lastID]);

    sseClients.forEach((clients, userId) => {
      clients.forEach((res) => {
        try {
          res.write(`data: ${JSON.stringify({
            type: 'new_errand',
            errand: newErrand,
            message: `新跑腿任务：${title}`
          })}\n\n`);
        } catch (err) {
          console.error('SSE推送新任务失败:', err);
        }
      });
    });

    res.json({ success: true, id: result.lastID, errand: newErrand });
  } catch (err) {
    console.error('发布跑腿失败:', err);
    res.json({ success: false, message: '发布失败' });
  }
});

app.put('/api/errands/:id/accept', async (req, res) => {
  const { id } = req.params;
  const { accepterId, accepterName } = req.body;

  try {
    const errand = await getQuery('SELECT * FROM errands WHERE id = ?', [id]);
    
    if (!errand) {
      return res.json({ success: false, message: '任务不存在' });
    }

    if (errand.status !== 'pending') {
      return res.json({ success: false, message: '该任务已被接单或已完成' });
    }

    if (errand.publisher_id === parseInt(accepterId)) {
      return res.json({ success: false, message: '不能接自己发布的任务' });
    }

    await runQuery(`
      UPDATE errands 
      SET status = 'accepted', accepter_id = ?, accepter_name = ?, accepted_at = datetime('now')
      WHERE id = ?
    `, [accepterId, accepterName, id]);

    const updatedErrand = await getQuery('SELECT * FROM errands WHERE id = ?', [id]);

    broadcastToUser(errand.publisher_id, {
      type: 'errand_accepted',
      errandId: id,
      errand: updatedErrand,
      message: `您的跑腿任务「${errand.title}」已被 ${accepterName} 接单`
    });

    broadcastToUser(accepterId, {
      type: 'errand_accepted_self',
      errandId: id,
      errand: updatedErrand,
      message: `您已成功接单：${errand.title}`
    });

    sseClients.forEach((clients, userId) => {
      if (userId !== errand.publisher_id && userId !== parseInt(accepterId)) {
        clients.forEach((res) => {
          try {
            res.write(`data: ${JSON.stringify({
              type: 'errand_taken',
              errandId: id,
              message: `任务「${errand.title}」已被接单`
            })}\n\n`);
          } catch (err) {
            console.error('SSE推送任务已接单失败:', err);
          }
        });
      }
    });

    res.json({ success: true, errand: updatedErrand });
  } catch (err) {
    console.error('接单失败:', err);
    res.json({ success: false, message: '接单失败' });
  }
});

app.put('/api/errands/:id/cancel', async (req, res) => {
  const { id } = req.params;
  const { userId, reason } = req.body;

  try {
    const errand = await getQuery('SELECT * FROM errands WHERE id = ?', [id]);
    
    if (!errand) {
      return res.json({ success: false, message: '任务不存在' });
    }

    if (errand.status === 'completed' || errand.status === 'cancelled') {
      return res.json({ success: false, message: '该任务已完成或已取消' });
    }

    if (errand.publisher_id !== parseInt(userId) && errand.accepter_id !== parseInt(userId)) {
      return res.json({ success: false, message: '您没有权限取消此任务' });
    }

    const isPublisher = errand.publisher_id === parseInt(userId);

    await runQuery(`
      UPDATE errands 
      SET status = 'cancelled', publisher_remark = ?
      WHERE id = ?
    `, [reason || (isPublisher ? '发布者取消任务' : '接单者取消任务'), id]);

    const updatedErrand = await getQuery('SELECT * FROM errands WHERE id = ?', [id]);

    if (isPublisher && errand.accepter_id) {
      broadcastToUser(errand.accepter_id, {
        type: 'errand_cancelled',
        errandId: id,
        errand: updatedErrand,
        message: `您接的任务「${errand.title}」已被发布者取消`
      });
    } else if (!isPublisher) {
      broadcastToUser(errand.publisher_id, {
        type: 'errand_cancelled',
        errandId: id,
        errand: updatedErrand,
        message: `您发布的任务「${errand.title}」已被接单者取消`
      });
    }

    res.json({ success: true, errand: updatedErrand });
  } catch (err) {
    console.error('取消任务失败:', err);
    res.json({ success: false, message: '取消失败' });
  }
});

app.put('/api/errands/:id/complete', async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const errand = await getQuery('SELECT * FROM errands WHERE id = ?', [id]);
    
    if (!errand) {
      return res.json({ success: false, message: '任务不存在' });
    }

    if (errand.status !== 'accepted') {
      return res.json({ success: false, message: '只有已接单的任务才能确认完成' });
    }

    if (errand.publisher_id !== parseInt(userId)) {
      return res.json({ success: false, message: '只有发布者才能确认完成' });
    }

    await runQuery(`
      UPDATE errands 
      SET status = 'completed', completed_at = datetime('now')
      WHERE id = ?
    `, [id]);

    const updatedErrand = await getQuery('SELECT * FROM errands WHERE id = ?', [id]);

    if (errand.accepter_id) {
      broadcastToUser(errand.accepter_id, {
        type: 'errand_completed',
        errandId: id,
        errand: updatedErrand,
        message: `您接的任务「${errand.title}」已确认完成，赏金 ${errand.reward} 元已结算`
      });
    }

    broadcastToUser(errand.publisher_id, {
      type: 'errand_completed_self',
      errandId: id,
      errand: updatedErrand,
      message: `任务「${errand.title}」已确认完成`
    });

    res.json({ success: true, errand: updatedErrand, message: '赏金已自动结算' });
  } catch (err) {
    console.error('确认完成失败:', err);
    res.json({ success: false, message: '确认完成失败' });
  }
});

app.get('/api/students/:id/errands/published', async (req, res) => {
  const { id } = req.params;
  try {
    const errands = await allQuery(`
      SELECT * FROM errands 
      WHERE publisher_id = ?
      ORDER BY created_at DESC
    `, [id]);
    res.json(errands);
  } catch (err) {
    console.error('获取发布的任务失败:', err);
    res.json([]);
  }
});

app.get('/api/students/:id/errands/accepted', async (req, res) => {
  const { id } = req.params;
  try {
    const errands = await allQuery(`
      SELECT * FROM errands 
      WHERE accepter_id = ?
      ORDER BY accepted_at DESC
    `, [id]);
    res.json(errands);
  } catch (err) {
    console.error('获取接的任务失败:', err);
    res.json([]);
  }
});

app.get('/api/admin/errands', async (req, res) => {
  try {
    const errands = await allQuery(`
      SELECT * FROM errands 
      ORDER BY created_at DESC
    `);
    res.json(errands);
  } catch (err) {
    console.error('获取跑腿列表失败:', err);
    res.json([]);
  }
});

app.get('/api/admin/errands/stats', async (req, res) => {
  try {
    const byStatus = await allQuery(`
      SELECT status, COUNT(*) as count
      FROM errands
      GROUP BY status
    `);

    const total = await getQuery('SELECT COUNT(*) as count FROM errands');
    
    const totalReward = await getQuery(`
      SELECT SUM(reward) as total 
      FROM errands 
      WHERE status = 'completed'
    `);

    const todayCount = await getQuery(`
      SELECT COUNT(*) as count 
      FROM errands 
      WHERE date(created_at) = date('now')
    `);

    const todayCompleted = await getQuery(`
      SELECT COUNT(*) as count 
      FROM errands 
      WHERE status = 'completed' AND date(completed_at) = date('now')
    `);

    const timeoutErrands = await allQuery(`
      SELECT * FROM errands
      WHERE status IN ('pending', 'accepted')
      AND (
        (status = 'pending' AND datetime(created_at, '+' || timeout_hours || ' hours') < datetime('now'))
        OR
        (status = 'accepted' AND datetime(accepted_at, '+' || timeout_hours || ' hours') < datetime('now'))
      )
      ORDER BY created_at DESC
    `);

    const statusMap = {};
    byStatus.forEach(s => {
      statusMap[s.status] = s.count;
    });

    res.json({
      byStatus,
      statusMap,
      total: total ? total.count : 0,
      totalReward: totalReward && totalReward.total ? totalReward.total : 0,
      todayCount: todayCount ? todayCount.count : 0,
      todayCompleted: todayCompleted ? todayCompleted.count : 0,
      timeoutCount: timeoutErrands.length,
      timeoutErrands
    });
  } catch (err) {
    console.error('获取跑腿统计失败:', err);
    res.json({
      byStatus: [],
      statusMap: {},
      total: 0,
      totalReward: 0,
      todayCount: 0,
      todayCompleted: 0,
      timeoutCount: 0,
      timeoutErrands: []
    });
  }
});

app.get('/api/admin/errands/timeout', async (req, res) => {
  try {
    const timeoutErrands = await allQuery(`
      SELECT * FROM errands
      WHERE status IN ('pending', 'accepted')
      AND (
        (status = 'pending' AND datetime(created_at, '+' || timeout_hours || ' hours') < datetime('now'))
        OR
        (status = 'accepted' AND datetime(accepted_at, '+' || timeout_hours || ' hours') < datetime('now'))
      )
      ORDER BY created_at DESC
    `);

    res.json(timeoutErrands);
  } catch (err) {
    console.error('获取超时任务失败:', err);
    res.json([]);
  }
});

app.get('/api/sse/:userId', (req, res) => {
  const { userId } = req.params;
  
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  
  const clientId = addSseClient(parseInt(userId), res);
  
  res.write(`data: ${JSON.stringify({ type: 'connected', message: 'SSE连接已建立' })}\n\n`);
  
  req.on('close', () => {
    console.log(`SSE客户端断开连接: userId=${userId}, clientId=${clientId}`);
    removeSseClient(parseInt(userId), clientId);
  });
  
  req.on('error', (err) => {
    console.error('SSE连接错误:', err);
    removeSseClient(parseInt(userId), clientId);
  });
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
