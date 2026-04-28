import React, { useState, useEffect } from 'react'

function Admin({ user }) {
  const [activeSection, setActiveSection] = useState('lostFound')
  const [lostFoundItems, setLostFoundItems] = useState([])
  const [activities, setActivities] = useState([])
  const [repairs, setRepairs] = useState([])
  const [repairStats, setRepairStats] = useState({ byStatus: [], total: 0 })
  const [showActivityModal, setShowActivityModal] = useState(false)
  const [showRepairModal, setShowRepairModal] = useState(false)
  const [selectedRepair, setSelectedRepair] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const [activityForm, setActivityForm] = useState({
    title: '',
    description: '',
    location: '',
    startTime: '',
    endTime: '',
    maxParticipants: 50
  })

  const [repairUpdate, setRepairUpdate] = useState({
    status: 'processing',
    adminRemark: ''
  })

  useEffect(() => {
    fetchLostFound()
    fetchActivities()
    fetchRepairs()
    fetchRepairStats()
  }, [])

  const fetchLostFound = async () => {
    try {
      const response = await fetch('/api/admin/lost-found')
      const data = await response.json()
      setLostFoundItems(data)
    } catch (err) {
      console.error('获取数据失败:', err)
    }
  }

  const fetchActivities = async () => {
    try {
      const response = await fetch('/api/activities')
      const data = await response.json()
      setActivities(data)
    } catch (err) {
      console.error('获取活动失败:', err)
    }
  }

  const fetchRepairs = async () => {
    try {
      const response = await fetch('/api/repairs')
      const data = await response.json()
      setRepairs(data)
    } catch (err) {
      console.error('获取报修失败:', err)
    }
  }

  const fetchRepairStats = async () => {
    try {
      const response = await fetch('/api/admin/repairs/stats')
      const data = await response.json()
      setRepairStats(data)
    } catch (err) {
      console.error('获取统计失败:', err)
    }
  }

  const handleApprove = async (id, status) => {
    try {
      await fetch(`/api/admin/lost-found/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      fetchLostFound()
      setMessage(status === 'approved' ? '已通过审核' : '已拒绝')
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      console.error('操作失败:', err)
    }
  }

  const handleCreateActivity = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...activityForm,
          createdBy: user.id
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage('活动发布成功！')
        setShowActivityModal(false)
        setActivityForm({
          title: '',
          description: '',
          location: '',
          startTime: '',
          endTime: '',
          maxParticipants: 50
        })
        fetchActivities()
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('发布失败')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateRepair = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      await fetch(`/api/admin/repairs/${selectedRepair.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(repairUpdate)
      })
      setMessage('状态更新成功！')
      setShowRepairModal(false)
      fetchRepairs()
      fetchRepairStats()
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage('更新失败')
    } finally {
      setLoading(false)
    }
  }

  const openRepairModal = (repair) => {
    setSelectedRepair(repair)
    setRepairUpdate({
      status: repair.status === 'pending' ? 'processing' : repair.status,
      adminRemark: repair.admin_remark || ''
    })
    setShowRepairModal(true)
  }

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { text: '待审核', class: 'status-pending' },
      approved: { text: '已通过', class: 'status-approved' },
      rejected: { text: '已拒绝', class: 'status-rejected' },
      claimed: { text: '已认领', class: 'status-claimed' },
      processing: { text: '处理中', class: 'status-processing' },
      completed: { text: '已完成', class: 'status-completed' }
    }
    const s = statusMap[status] || { text: status, class: '' }
    return <span className={`status-badge ${s.class}`}>{s.text}</span>
  }

  const getStatsByStatus = (status) => {
    const stat = repairStats.byStatus.find(s => s.status === status)
    return stat ? stat.count : 0
  }

  const pendingCount = lostFoundItems.filter(i => i.status === 'pending').length

  return (
    <div>
      {message && <div className="message message-success">{message}</div>}

      <div className="tabs" style={{ marginBottom: '1.5rem' }}>
        <div 
          className={`tab ${activeSection === 'lostFound' ? 'active' : ''}`}
          onClick={() => setActiveSection('lostFound')}
        >
          失物招领审核 {pendingCount > 0 && <span style={{ color: '#dc3545' }}>({pendingCount})</span>}
        </div>
        <div 
          className={`tab ${activeSection === 'activities' ? 'active' : ''}`}
          onClick={() => setActiveSection('activities')}
        >
          活动管理
        </div>
        <div 
          className={`tab ${activeSection === 'repairs' ? 'active' : ''}`}
          onClick={() => setActiveSection('repairs')}
        >
          报修管理
        </div>
      </div>

      {activeSection === 'lostFound' && (
        <div className="card">
          <div className="card-header">
            <h3>失物招领审核</h3>
          </div>
          <div className="card-body">
            {lostFoundItems.length === 0 ? (
              <div className="empty-state">
                <p>暂无失物招领信息</p>
              </div>
            ) : (
              <div>
                {lostFoundItems.map(item => (
                  <div key={item.id} className="list-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div className="list-item-title">
                          {item.type === 'lost' ? '【寻物】' : '【招领】'}
                          {item.title}
                          {' '}{getStatusBadge(item.status)}
                        </div>
                        <p style={{ margin: '0.5rem 0', color: '#666' }}>{item.description}</p>
                        <div className="list-item-meta">
                          <span>📍 {item.location}</span>
                          <span>📞 {item.contact}</span>
                          <span>👤 {item.author_name}</span>
                          <span>📅 {new Date(item.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                      {item.status === 'pending' && (
                        <div className="btn-group">
                          <button 
                            className="btn btn-success btn-sm"
                            onClick={() => handleApprove(item.id, 'approved')}
                          >
                            通过
                          </button>
                          <button 
                            className="btn btn-danger btn-sm"
                            onClick={() => handleApprove(item.id, 'rejected')}
                          >
                            拒绝
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'activities' && (
        <div>
          <div className="card">
            <div className="card-header">
              <h3>活动管理</h3>
              <button className="btn btn-primary btn-sm" onClick={() => setShowActivityModal(true)}>
                发布活动
              </button>
            </div>
            <div className="card-body">
              {activities.length === 0 ? (
                <div className="empty-state">
                  <p>暂无活动</p>
                </div>
              ) : (
                <div className="grid grid-2">
                  {activities.map(activity => (
                    <div key={activity.id} className="card">
                      <div className="card-header">
                        <h4 style={{ margin: 0 }}>{activity.title}</h4>
                      </div>
                      <div className="card-body">
                        <p style={{ marginBottom: '1rem', color: '#666' }}>
                          {activity.description}
                        </p>
                        <div className="list-item-meta">
                          <span>📍 {activity.location}</span>
                          <span>📅 {new Date(activity.start_time).toLocaleString()}</span>
                          <span>👥 报名：{activity.current_participants}/{activity.max_participants}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSection === 'repairs' && (
        <div>
          <div className="grid grid-3" style={{ marginBottom: '1.5rem' }}>
            <div className="stats-card">
              <div className="number">{repairStats.total}</div>
              <div className="label">总报修数</div>
            </div>
            <div className="stats-card">
              <div className="number" style={{ color: '#ffc107' }}>
                {getStatsByStatus('pending') + getStatsByStatus('processing')}
              </div>
              <div className="label">待处理/处理中</div>
            </div>
            <div className="stats-card">
              <div className="number" style={{ color: '#28a745' }}>
                {getStatsByStatus('completed')}
              </div>
              <div className="label">已完成</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3>报修列表</h3>
            </div>
            <div className="card-body">
              {repairs.length === 0 ? (
                <div className="empty-state">
                  <p>暂无报修</p>
                </div>
              ) : (
                <div>
                  {repairs.map(repair => (
                    <div key={repair.id} className="list-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div className="list-item-title">
                            {repair.title}
                            {' '}{getStatusBadge(repair.status)}
                          </div>
                          <p style={{ margin: '0.5rem 0', color: '#666' }}>{repair.description}</p>
                          <div className="list-item-meta">
                            <span>🖥️ {repair.device_type}</span>
                            <span>📍 {repair.location}</span>
                            <span>👤 {repair.reporter_name}</span>
                            <span>📅 {new Date(repair.created_at).toLocaleString()}</span>
                          </div>
                          {repair.admin_remark && (
                            <div style={{ 
                              marginTop: '0.5rem', 
                              padding: '0.5rem', 
                              background: '#f8f9fa', 
                              borderRadius: '4px',
                              fontSize: '0.875rem'
                            }}>
                              <strong>回复：</strong>{repair.admin_remark}
                            </div>
                          )}
                        </div>
                        <button 
                          className="btn btn-info btn-sm"
                          onClick={() => openRepairModal(repair)}
                        >
                          处理
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showActivityModal && (
        <div className="modal-overlay" onClick={() => setShowActivityModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>发布活动</h3>
              <button className="modal-close" onClick={() => setShowActivityModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleCreateActivity}>
                <div className="form-group">
                  <label>活动标题</label>
                  <input
                    type="text"
                    value={activityForm.title}
                    onChange={(e) => setActivityForm({...activityForm, title: e.target.value})}
                    placeholder="活动标题"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>活动描述</label>
                  <textarea
                    value={activityForm.description}
                    onChange={(e) => setActivityForm({...activityForm, description: e.target.value})}
                    placeholder="活动详情"
                    rows="3"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>活动地点</label>
                  <input
                    type="text"
                    value={activityForm.location}
                    onChange={(e) => setActivityForm({...activityForm, location: e.target.value})}
                    placeholder="活动地点"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>开始时间</label>
                  <input
                    type="datetime-local"
                    value={activityForm.startTime}
                    onChange={(e) => setActivityForm({...activityForm, startTime: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>结束时间</label>
                  <input
                    type="datetime-local"
                    value={activityForm.endTime}
                    onChange={(e) => setActivityForm({...activityForm, endTime: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>最大报名人数</label>
                  <input
                    type="number"
                    value={activityForm.maxParticipants}
                    onChange={(e) => setActivityForm({...activityForm, maxParticipants: parseInt(e.target.value)})}
                    min="1"
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '发布中...' : '发布活动'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {showRepairModal && selectedRepair && (
        <div className="modal-overlay" onClick={() => setShowRepairModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>处理报修</h3>
              <button className="modal-close" onClick={() => setShowRepairModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
                <p><strong>标题：</strong>{selectedRepair.title}</p>
                <p><strong>描述：</strong>{selectedRepair.description}</p>
                <p><strong>当前状态：</strong>{getStatusBadge(selectedRepair.status)}</p>
              </div>
              <form onSubmit={handleUpdateRepair}>
                <div className="form-group">
                  <label>更新状态</label>
                  <select 
                    value={repairUpdate.status}
                    onChange={(e) => setRepairUpdate({...repairUpdate, status: e.target.value})}
                  >
                    <option value="processing">处理中</option>
                    <option value="completed">已完成</option>
                    <option value="rejected">已拒绝</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>管理员回复（可选）</label>
                  <textarea
                    value={repairUpdate.adminRemark}
                    onChange={(e) => setRepairUpdate({...repairUpdate, adminRemark: e.target.value})}
                    placeholder="输入回复内容..."
                    rows="3"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '更新中...' : '确认更新'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Admin
