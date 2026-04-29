import React, { useState, useEffect, useCallback } from 'react'

function Repairs({ user }) {
  const [repairs, setRepairs] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [showRatingModal, setShowRatingModal] = useState(false)
  const [selectedRepair, setSelectedRepair] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [notification, setNotification] = useState(null)

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    location: '',
    deviceType: 'computer'
  })

  const [ratingForm, setRatingForm] = useState({
    rating: 5,
    comment: ''
  })

  useEffect(() => {
    fetchRepairs()
    setupSSE()
    return () => {
      if (window.sseSourceStudent) {
        window.sseSourceStudent.close()
      }
    }
  }, [])

  const setupSSE = useCallback(() => {
    if (window.sseSourceStudent) {
      window.sseSourceStudent.close()
    }

    const sseUrl = `http://localhost:3001/api/sse/${user.id}`
    const eventSource = new EventSource(sseUrl)
    window.sseSourceStudent = eventSource

    eventSource.onopen = () => {
      console.log('学生SSE连接已建立')
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        console.log('学生收到SSE消息:', data)
        handleSSEMessage(data)
      } catch (err) {
        console.error('解析SSE消息失败:', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('学生SSE连接错误:', err)
      eventSource.close()
      setTimeout(() => setupSSE(), 3000)
    }
  }, [user.id])

  const handleSSEMessage = (data) => {
    switch (data.type) {
      case 'repair_status_updated':
      case 'repair_progress_updated':
        setNotification({
          type: data.type === 'repair_progress_updated' ? 'info' : 'success',
          message: data.message,
          repairId: data.repairId
        })
        fetchRepairs()
        setTimeout(() => setNotification(null), 5000)
        break
      default:
        break
    }
  }

  const fetchRepairs = async () => {
    try {
      const response = await fetch('/api/repairs')
      const data = await response.json()
      setRepairs(data.filter(r => r.reporter_id === user.id))
    } catch (err) {
      console.error('获取报修列表失败:', err)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch('/api/repairs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          reporterId: user.id,
          reporterName: user.name
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage('报修提交成功！')
        setShowModal(false)
        setFormData({
          title: '',
          description: '',
          location: '',
          deviceType: 'computer'
        })
        fetchRepairs()
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('提交失败')
    } finally {
      setLoading(false)
    }
  }

  const handleRating = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch(`/api/repairs/${selectedRepair.id}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: ratingForm.rating,
          comment: ratingForm.comment || null,
          studentId: user.id
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage(data.message)
        setShowRatingModal(false)
        setRatingForm({
          rating: 5,
          comment: ''
        })
        fetchRepairs()
        setTimeout(() => setMessage(''), 3000)
      } else {
        setMessage(data.message)
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('评价失败')
    } finally {
      setLoading(false)
    }
  }

  const openRatingModal = (repair) => {
    setSelectedRepair(repair)
    setRatingForm({
      rating: 5,
      comment: ''
    })
    setShowRatingModal(true)
  }

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { text: '待处理', class: 'status-pending' },
      assigned: { text: '已指派', class: 'status-assigned' },
      processing: { text: '处理中', class: 'status-processing' },
      completed: { text: '已完成', class: 'status-completed' },
      rejected: { text: '已拒绝', class: 'status-rejected' }
    }
    const s = statusMap[status] || { text: status, class: '' }
    return <span className={`status-badge ${s.class}`}>{s.text}</span>
  }

  const getProgressBadge = (progress) => {
    const progressMap = {
      pending: { text: '待处理', class: 'status-pending' },
      assigned: { text: '已指派', class: 'status-assigned' },
      arrived: { text: '已到达', class: 'status-arrived' },
      repairing: { text: '维修中', class: 'status-repairing' },
      completed: { text: '已完成', class: 'status-completed' }
    }
    const p = progressMap[progress] || { text: progress, class: '' }
    return <span className={`status-badge ${p.class}`}>{p.text}</span>
  }

  const getDeviceTypeText = (type) => {
    const types = {
      computer: '电脑',
      printer: '打印机',
      projector: '投影仪',
      network: '网络设备',
      other: '其他设备'
    }
    return types[type] || type
  }

  const renderStars = (count, max = 5, interactive = false, onChange = null) => {
    if (interactive && onChange) {
      return (
        <div style={{ display: 'inline-flex', gap: '0.25rem' }}>
          {Array.from({ length: max }, (_, i) => (
            <span
              key={i}
              onClick={() => onChange(i + 1)}
              style={{
                fontSize: '1.5rem',
                cursor: 'pointer',
                color: i < count ? '#ffc107' : '#ddd',
                transition: 'color 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#ffc107'
              }}
              onMouseLeave={(e) => {
                if (i >= count) {
                  e.currentTarget.style.color = '#ddd'
                }
              }}
            >
              ★
            </span>
          ))}
        </div>
      )
    }
    return (
      <span style={{ color: '#ffc107' }}>
        {'★'.repeat(count)}{'☆'.repeat(max - count)}
      </span>
    )
  }

  return (
    <div>
      {message && <div className="message message-success">{message}</div>}
      
      {notification && (
        <div className={`message ${notification.type === 'success' ? 'message-success' : 'message-info'}`} 
             style={{ position: 'fixed', top: '20px', right: '20px', zIndex: '9999', maxWidth: '400px' }}>
          {notification.message}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>设备报修</h3>
          <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
            提交报修
          </button>
        </div>
        <div className="card-body">
          {repairs.length === 0 ? (
            <div className="empty-state">
              <p>暂无报修记录</p>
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
                        {repair.current_progress && repair.current_progress !== 'pending' && (
                          <span style={{ marginLeft: '0.5rem' }}>
                            {getProgressBadge(repair.current_progress)}
                          </span>
                        )}
                        {repair.rating && (
                          <span style={{ marginLeft: '0.5rem' }}>
                            {renderStars(repair.rating)}
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '0.5rem 0', color: '#666' }}>{repair.description}</p>
                      <div className="list-item-meta">
                        <span>🖥️ {getDeviceTypeText(repair.device_type)}</span>
                        <span>📍 {repair.location}</span>
                        {repair.assigned_to_name && (
                          <span>🔧 维修人员：{repair.assigned_to_name}</span>
                        )}
                        <span>📅 提交时间：{new Date(repair.created_at).toLocaleString()}</span>
                      </div>
                      {repair.admin_remark && (
                        <div style={{ 
                          marginTop: '0.5rem', 
                          padding: '0.5rem', 
                          background: '#f8f9fa', 
                          borderRadius: '4px',
                          fontSize: '0.875rem'
                        }}>
                          <strong>管理员回复：</strong>{repair.admin_remark}
                        </div>
                      )}
                      {repair.rating && (
                        <div style={{ 
                          marginTop: '0.5rem', 
                          padding: '0.5rem', 
                          background: '#fff3cd', 
                          borderRadius: '4px',
                          fontSize: '0.875rem'
                        }}>
                          <strong>您的评价：</strong>{renderStars(repair.rating)}
                          {repair.comment && <span style={{ marginLeft: '0.5rem' }}>- {repair.comment}</span>}
                        </div>
                      )}
                    </div>
                    {repair.status === 'completed' && !repair.rating && (
                      <button 
                        className="btn btn-warning btn-sm"
                        onClick={() => openRatingModal(repair)}
                      >
                        评价
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>提交报修</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>设备类型</label>
                  <select 
                    value={formData.deviceType}
                    onChange={(e) => setFormData({...formData, deviceType: e.target.value})}
                  >
                    <option value="computer">电脑</option>
                    <option value="printer">打印机</option>
                    <option value="projector">投影仪</option>
                    <option value="network">网络设备</option>
                    <option value="other">其他设备</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>故障标题</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                    placeholder="简要描述故障"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>故障描述</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    placeholder="详细描述故障情况"
                    rows="4"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>设备位置</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({...formData, location: e.target.value})}
                    placeholder="如：教学楼A301室"
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '提交中...' : '提交报修'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {showRatingModal && selectedRepair && (
        <div className="modal-overlay" onClick={() => setShowRatingModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>评价维修服务</h3>
              <button className="modal-close" onClick={() => setShowRatingModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
                <p style={{ margin: 0 }}><strong>报修标题：</strong>{selectedRepair.title}</p>
                <p style={{ margin: '0.5rem 0 0 0' }}><strong>故障描述：</strong>{selectedRepair.description}</p>
              </div>
              <form onSubmit={handleRating}>
                <div className="form-group">
                  <label>评分（点击星星进行评分）</label>
                  <div style={{ marginTop: '0.5rem' }}>
                    {renderStars(ratingForm.rating, 5, true, (newRating) => {
                      setRatingForm({...ratingForm, rating: newRating})
                    })}
                    <span style={{ marginLeft: '1rem', color: '#666' }}>
                      {ratingForm.rating} 星
                    </span>
                  </div>
                </div>
                <div className="form-group">
                  <label>评价内容（可选）</label>
                  <textarea
                    value={ratingForm.comment}
                    onChange={(e) => setRatingForm({...ratingForm, comment: e.target.value})}
                    placeholder="请输入您的评价，帮助我们改进服务..."
                    rows="4"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '提交中...' : '提交评价'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Repairs